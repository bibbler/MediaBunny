
import cv2
import os

test_file = "/Users/bibbler/Downloads/_Projects_/Antigravity/Mediabunny/test_assets/dummy2.mp4"

print(f"Testing file: {test_file}")
if not os.path.exists(test_file):
    print("File does not exist")
    exit(1)

cap = cv2.VideoCapture(test_file)
if not cap.isOpened():
    print("FAILED: cv2.VideoCapture could not open file.")
else:
    print("SUCCESS: cv2.VideoCapture opened file.")
    width = cap.get(cv2.CAP_PROP_FRAME_WIDTH)
    height = cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    print(f"Dimensions: {width}x{height}")
    cap.release()
