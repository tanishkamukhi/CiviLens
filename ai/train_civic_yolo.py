import os
from pathlib import Path

print('Civic YOLO training scaffold ready.')
print('Next steps:')
print('1. Prepare a dataset of labeled civic issue images.')
print('2. Create a YAML config with your class names and paths.')
print('3. Run: yolo detect train data=your_config.yaml model=yolov8n.pt epochs=50 imgsz=640')
