import os
import sys
# Add current directory to path so we can import services
sys.path.append(os.getcwd())

from services.video_processor import generate_thumbnail

UPLOAD_DIR = "uploads"

def regenerate():
    if not os.path.exists(UPLOAD_DIR):
        print(f"Directory {UPLOAD_DIR} not found.")
        return

    print("Scanning for missing thumbnails...")
    count = 0
    errors = 0
    
    for filename in os.listdir(UPLOAD_DIR):
        if filename.lower().endswith(('.mp4', '.mov', '.avi', '.mkv', '.webm')):
            filepath = os.path.join(UPLOAD_DIR, filename)
            base_name = os.path.splitext(filename)[0]
            thumb_filename = f"{base_name}_thumb.jpg"
            thumb_path = os.path.join(UPLOAD_DIR, thumb_filename)
            
            if not os.path.exists(thumb_path):
                print(f"Generating thumbnail for {filename}...")
                try:
                    generate_thumbnail(filepath, thumb_path)
                    print(f"  -> Created {thumb_filename}")
                    count += 1
                except Exception as e:
                    print(f"  -> Failed to generate thumbnail: {e}")
                    errors += 1
            else:
                # print(f"Thumbnail exists for {filename}")
                pass

    print(f"Finished. Regenerated {count} thumbnails. {errors} errors.")

if __name__ == "__main__":
    regenerate()
