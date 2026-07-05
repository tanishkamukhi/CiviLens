# Civic YOLO Dataset Structure

This folder contains the expected structure for a YOLO training dataset for civic issue detection.

Structure:
- datasets/train/images/  -> training images
- datasets/train/labels/  -> training label files in YOLO format
- datasets/val/images/    -> validation images
- datasets/val/labels/    -> validation labels in YOLO format

Label format:
- one `.txt` file per image
- each line: `<class_id> <x_center> <y_center> <width> <height>`
- coordinates are normalized between 0 and 1

Class IDs:
0 = Pothole
1 = Garbage
2 = Water Leakage
3 = Sewage Overflow
4 = Broken Street Light
5 = Road Damage
6 = Illegal Dumping

Example label file:
```text
0 0.512 0.512 0.25 0.25
5 0.712 0.312 0.18 0.14
```
