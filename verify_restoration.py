import requests
import time
import os

API_URL = "http://localhost:8000"
TEST_VIDEO_PATH = "/Users/bibbler/Downloads/test_video.mp4" # Assume this exists or use a dummy
# For testing artifacts, we'll use a filename we know (or just test the endpoint structure)
TEST_FILENAME = "test.mp4"

def test_metadata():
    print(f"Testing /metadata for {TEST_VIDEO_PATH}...")
    try:
        start = time.time()
        # Note: metadata is a POST with query param
        response = requests.post(f"{API_URL}/metadata?video_path={TEST_VIDEO_PATH}", timeout=5)
        duration = time.time() - start
        print(f"Status: {response.status_code}, Time: {duration:.2f}s")
        if response.status_code == 200:
            print("Metadata:", response.json())
        else:
            print("Error:", response.text)
    except Exception as e:
        print(f"Metadata test failed: {e}")

def test_artifacts():
    print(f"\nTesting /artifacts for {TEST_FILENAME}...")
    try:
        start = time.time()
        response = requests.get(f"{API_URL}/artifacts/{TEST_FILENAME}", timeout=5)
        duration = time.time() - start
        print(f"Status: {response.status_code}, Time: {duration:.2f}s")
        if response.status_code == 200:
            print("Artifacts:", response.json())
        else:
            print("Error:", response.text)
    except Exception as e:
        print(f"Artifacts test failed: {e}")

if __name__ == "__main__":
    test_metadata()
    test_artifacts()
