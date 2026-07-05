import os
import io
import json
import logging
import base64
from datetime import datetime
from typing import Dict, List, Tuple

import cv2
import numpy as np
from PIL import Image, ImageOps
from flask import Flask, request, jsonify
from ultralytics import YOLO

app = Flask(__name__)
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("civilens-ai")

MODEL_PATH = os.getenv("YOLO_MODEL", "yolov8n.pt")
MODEL = YOLO(MODEL_PATH)

ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png"}
MAX_FILE_SIZE = 10 * 1024 * 1024

CLASS_MAP = {
    0: "Pothole",
    1: "Garbage",
    2: "Water Leakage",
    3: "Sewage Overflow",
    4: "Broken Street Light",
    5: "Road Damage",
    6: "Illegal Dumping",
}


def validate_image(file_storage) -> Tuple[bool, str, np.ndarray | None]:
    if not file_storage or file_storage.filename == "":
        return False, "No image file uploaded.", None

    filename = file_storage.filename.lower()
    if not filename.endswith(tuple(ALLOWED_EXTENSIONS)):
        return False, "Only JPG, JPEG, and PNG images are allowed.", None

    file_storage.stream.seek(0, os.SEEK_END)
    size = file_storage.stream.tell()
    file_storage.stream.seek(0)
    if size > MAX_FILE_SIZE:
        return False, "Image size exceeds 10 MB limit.", None

    try:
        image = Image.open(file_storage.stream)
        image.load()
    except Exception as exc:
        logger.exception("Failed to read uploaded image")
        return False, "The uploaded image is corrupted or unreadable.", None

    image_array = np.array(image)
    if image_array.size == 0:
        return False, "The uploaded image is empty.", None

    if image_array.ndim != 3:
        return False, "The uploaded image is not a valid color image.", None

    if image_array.shape[0] < 100 or image_array.shape[1] < 100:
        return False, "The image is too small for reliable analysis.", None

    gray = cv2.cvtColor(image_array, cv2.COLOR_RGB2GRAY)
    variance = cv2.Laplacian(gray, cv2.CV_64F).var()
    if variance < 100:
        return False, "The image appears blurry. Please upload a clearer image.", None

    if image_array.mean() < 40:
        return False, "The image is too dark. Please upload a brighter image.", None

    return True, "", image_array


def preprocess_image(image_array: np.ndarray) -> np.ndarray:
    img = cv2.cvtColor(image_array, cv2.COLOR_RGB2BGR)
    img = cv2.resize(img, (640, 640))
    img = cv2.fastNlMeansDenoisingColored(img, None, 10, 10, 7, 21)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB)
    l, a, b = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
    l = clahe.apply(l)
    lab = cv2.merge((l, a, b))
    img = cv2.cvtColor(lab, cv2.COLOR_LAB2BGR)
    return img


def infer_severity(confidence: float) -> str:
    if confidence >= 0.9:
        return "High"
    if confidence >= 0.75:
        return "Medium"
    return "Low"


def fallback_issue_from_image(image: np.ndarray) -> Tuple[str, float]:
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    edge_map = cv2.Canny(gray, 50, 150)
    edge_density = float(np.mean(edge_map > 0))
    brightness = float(np.mean(gray))
    saturation = float(np.mean(hsv[:, :, 1]))

    if brightness < 90 and saturation < 70:
        return "Water Leakage", 0.64
    if edge_density > 0.18 and brightness < 140:
        return "Pothole", 0.66
    if saturation > 120 and edge_density > 0.08:
        return "Garbage", 0.62
    if brightness < 110 and edge_density > 0.12:
        return "Sewage Overflow", 0.6
    return "Road Damage", 0.61


def build_suggested_complaint(issue: str, severity: str, confidence: float) -> str:
    return f"Reported {issue.lower()} with {severity.lower()} severity and {confidence:.0%} confidence. Please verify the location and route to the relevant authority."


def draw_boxes(image: np.ndarray, boxes: List[Dict]) -> np.ndarray:
    annotated = image.copy()
    for box in boxes:
        x1, y1, x2, y2 = map(int, box["bbox"])
        cv2.rectangle(annotated, (x1, y1), (x2, y2), (20, 184, 166), 2)
        cv2.putText(annotated, f"{box['class_name']} {box['confidence']:.0%}", (x1, max(0, y1 - 10)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (20, 184, 166), 2)
    return annotated


@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "message": "CiviLens AI service running"})


@app.route('/api/detect', methods=['POST'])
def detect():
    try:
        if 'image' not in request.files:
            return jsonify({"error": "No image file uploaded."}), 400

        file_storage = request.files['image']
        valid, message, image_array = validate_image(file_storage)
        if not valid:
            return jsonify({"error": message}), 400

        processed = preprocess_image(image_array)
        results = MODEL(processed, imgsz=640, conf=0.35, stream=False)[0]

        detections = []
        detected_issue = None
        best_confidence = 0.0
        best_box = None

        for result in results.boxes.data.tolist():
            x1, y1, x2, y2, conf, cls_id = result
            cls_name = CLASS_MAP.get(int(cls_id), "Unknown")
            if conf < 0.35:
                continue
            detections.append({
                "class_name": cls_name,
                "confidence": round(float(conf), 3),
                "bbox": [x1, y1, x2, y2],
            })
            if float(conf) > best_confidence:
                best_confidence = float(conf)
                detected_issue = cls_name
                best_box = [x1, y1, x2, y2]

        if not detections or best_confidence < 0.70:
            fallback_issue, fallback_confidence = fallback_issue_from_image(processed)
            fallback_severity = infer_severity(fallback_confidence)
            return jsonify({
                "detectedIssue": fallback_issue,
                "confidence": round(fallback_confidence, 3),
                "severity": fallback_severity,
                "boundingBoxes": [],
                "processedImage": None,
                "suggestedComplaint": build_suggested_complaint(fallback_issue, fallback_severity, fallback_confidence),
                "requiresManualReview": fallback_confidence < 0.7,
            })

        annotated = draw_boxes(processed, detections)
        _, buffer = cv2.imencode('.jpg', annotated)
        encoded = base64.b64encode(buffer).decode('ascii')
        severity = infer_severity(best_confidence)

        return jsonify({
            "detectedIssue": detected_issue,
            "confidence": round(best_confidence, 3),
            "severity": severity,
            "boundingBoxes": detections,
            "processedImage": f"data:image/jpeg;base64,{encoded}",
            "suggestedComplaint": build_suggested_complaint(detected_issue, severity, best_confidence),
            "requiresManualReview": False,
        })
    except Exception as exc:
        logger.exception("Detection request failed")
        return jsonify({"error": "AI detection failed. Please try again with a clearer image."}), 500


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=8000, debug=False)
