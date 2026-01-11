import cv2
import numpy as np
import os
import sys

# Add current directory to path to import services
sys.path.append(os.getcwd())

from services.video_processor import generate_sizzle_reel, generate_vertical_video

def create_dummy_video(filename, duration=5, fps=30):
    height, width = 720, 1280
    fourcc = cv2.VideoWriter_fourcc(*'mp4v')
    video = cv2.VideoWriter(filename, fourcc, fps, (width, height))
    
    for i in range(duration * fps):
        # Create a frame with changing color
        frame = np.zeros((height, width, 3), dtype=np.uint8)
        color = (i * 5) % 255
        frame[:] = (color, 255 - color, 128)
        
        # Add text
        cv2.putText(frame, f"Frame {i}", (50, 50), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)
        video.write(frame)
        
    video.release()
    print(f"Created {filename}")

if __name__ == "__main__":
    dummy_video = "test_video.mp4"
    if not os.path.exists(dummy_video):
        create_dummy_video(dummy_video)
        
    print("Testing Sizzle Reel Generation...")
    try:
        output = generate_sizzle_reel(dummy_video, "output_sizzle.mp4")
        print(f"Sizzle Reel Result: {output}")
    except Exception as e:
        print(f"Sizzle Reel Failed:")
        import traceback
        traceback.print_exc()

    print("\nTesting Vertical Generation...")
    try:
        output = generate_vertical_video(dummy_video, "output_vertical.mp4")
        print(f"Vertical Result: {output}")
    except Exception as e:
        print(f"Vertical Failed:")
        import traceback
        traceback.print_exc()
