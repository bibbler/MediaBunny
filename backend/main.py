from fastapi import FastAPI, UploadFile, File, HTTPException, Query, Body
from urllib.parse import quote
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from services.video_processor import extract_frames_from_video, detect_scenes_from_video, get_video_metadata, create_zip_archive, generate_sizzle_reel, generate_vertical_video, change_video_speed, process_video_pipeline, generate_thumbnail
import os
import shutil
import uuid

import multiprocessing
import asyncio
import time

app = FastAPI()

# Global process tracker
current_process = None

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = "uploads"
OUTPUT_DIR = "generated_frames"

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(OUTPUT_DIR, exist_ok=True)

app.mount("/static", StaticFiles(directory=OUTPUT_DIR), name="static")
app.mount("/static-uploads", StaticFiles(directory=UPLOAD_DIR), name="static-uploads")

def run_task(target, *args):
    """Wrapper to run a function in a separate process."""
    try:
        # We can't easily return values from process without queues, 
        # but our functions write to disk, so we just need to know if it finished.
        target(*args)
    except Exception as e:
        print(f"Process error: {e}")
        # We could write to a status file here if we wanted complex progress tracking
        # For now, exit code != 0 is enough

async def manage_process(target, *args):
    global current_process
    
    # Cancel existing if running
    if current_process and current_process.is_alive():
        current_process.terminate()
        current_process.join()
        
    p = multiprocessing.Process(target=run_task, args=(target, *args))
    current_process = p
    p.start()
    
    # Wait loop
    while p.is_alive():
        await asyncio.sleep(0.5)
        
    p.join()
    if p.exitcode != 0:
        # Check if it was purely terminated (negative exit code) or error
        if p.exitcode < 0:
            raise HTTPException(status_code=499, detail="Task cancelled") # 499 Client Closed Request (custom)
        raise HTTPException(status_code=500, detail="Processing failed")

@app.get("/")
def read_root():
    return {"message": "MediaBunny API is running"}

@app.post("/cancel")
async def cancel_processing():
    global current_process
    if current_process and current_process.is_alive():
        current_process.terminate()
        current_process.join()
        return {"message": "Processing cancelled"}
    return {"message": "No active process to cancel"}

@app.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    file_id = str(uuid.uuid4())
    filename_on_disk = f"{file_id}_{file.filename}"
    file_path = os.path.join(UPLOAD_DIR, filename_on_disk)
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    # Generate thumbnail
    thumb_filename = f"{os.path.splitext(filename_on_disk)[0]}_thumb.jpg"
    thumb_path = os.path.join(UPLOAD_DIR, thumb_filename)
    try:
        generate_thumbnail(file_path, thumb_path)
        thumbnail_url = f"/static-uploads/{quote(thumb_filename)}"
    except Exception as e:
        print(f"Thumbnail generation failed: {e}")
        thumbnail_url = None
        
    return {
        "id": file_id, 
        "filename": file.filename, 
        "path": file_path,
        "url": f"/static-uploads/{quote(filename_on_disk)}",
        "thumbnail_url": thumbnail_url
    }

@app.post("/metadata")
async def video_metadata(video_path: str):
    print(f"DEBUG: Fetching metadata for {video_path}")
    if not os.path.exists(video_path):
        print(f"DEBUG: Video Not Found: {video_path}")
        raise HTTPException(status_code=404, detail="Video not found")
    metadata = get_video_metadata(video_path)
    if not metadata:
        print(f"DEBUG: Metadata extraction failed for {video_path}")
        raise HTTPException(status_code=400, detail="Could not read video metadata")
    print(f"DEBUG: Metadata: {metadata}")
    return metadata

@app.post("/extract")
async def extract_frames(video_path: str, width: int = Query(None), height: int = Query(None)):
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")

    output_sub_dir = os.path.join(OUTPUT_DIR, os.path.basename(video_path) + "_frames")
    
    if os.path.exists(output_sub_dir):
        shutil.rmtree(output_sub_dir)

    target_size = (width, height) if width and height else None
    
    # Offload to thread to keep FastAPI non-blocking
    frames = await asyncio.to_thread(extract_frames_from_video, video_path, output_sub_dir, target_size=target_size)
    
    # Convert absolute paths to URLs
    frame_urls = [f"/static/{os.path.relpath(p, OUTPUT_DIR)}" for p in frames]
    return {"message": "Frames extracted", "count": len(frames), "frames": frame_urls, "output_dir": output_sub_dir}

@app.post("/scenes")
async def detect_scenes(video_path: str, threshold: float = 30.0, width: int = Query(None), height: int = Query(None)):
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")
    
    output_sub_dir = os.path.join(OUTPUT_DIR, os.path.basename(video_path) + "_scenes")
    
    if os.path.exists(output_sub_dir):
        shutil.rmtree(output_sub_dir)
    
    target_size = (width, height) if width and height else None
    
    # Offload heavy detection
    scenes = await asyncio.to_thread(detect_scenes_from_video, video_path, output_sub_dir, threshold=threshold, target_size=target_size)
    
    scene_urls = [f"/static/{os.path.relpath(p, OUTPUT_DIR)}" for p in scenes]
    return {"message": "Scenes detected", "count": len(scenes), "scenes": scene_urls, "output_dir": output_sub_dir}

@app.post("/sizzle")
async def create_sizzle(video_path: str):
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")
        
    output_filename = f"sizzle_{os.path.basename(video_path)}"
    output_path = os.path.join(OUTPUT_DIR, output_filename)
    
    # Run in process
    await manage_process(generate_sizzle_reel, video_path, output_path)
    
    # Check if file exists (success)
    if not os.path.exists(output_path):
        # Maybe it returned None (internal error caught inside)
        raise HTTPException(status_code=500, detail="Failed to generate sizzle reel")
        
    return {"message": "Sizzle reel created", "path": output_filename, "url": f"/static/{output_filename}"}

@app.post("/vertical")
async def create_vertical(video_path: str):
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")

    # Smart Check: aspect ratio
    meta = get_video_metadata(video_path)
    if meta and meta['height'] > meta['width']:
         # Already vertical
         raise HTTPException(status_code=400, detail="Video is already vertical!")

    output_filename = f"vertical_{os.path.basename(video_path)}"
    output_path = os.path.join(OUTPUT_DIR, output_filename)
    
    # Run in process
    await manage_process(generate_vertical_video, video_path, output_path)
    
    if not os.path.exists(output_path):
        raise HTTPException(status_code=500, detail="Failed to generate vertical video")
        
    return {"message": "Vertical video created", "path": output_filename, "url": f"/static/{output_filename}"}

@app.post("/speed")
async def change_speed(video_path: str, speed: float):
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video not found")
        
    if speed <= 0 or speed > 10:
        raise HTTPException(status_code=400, detail="Invalid speed factor (0.1 - 10.0)")

    output_filename = f"speed_{speed}x_{os.path.basename(video_path)}"
    output_path = os.path.join(OUTPUT_DIR, output_filename)
    
    # Run in process
    await manage_process(change_video_speed, video_path, output_path, speed)
    
    if not os.path.exists(output_path):
        raise HTTPException(status_code=500, detail="Failed to change video speed")
        
    return {"message": f"Video speed changed to {speed}x", "path": output_filename, "url": f"/static/{output_filename}"}

@app.get("/history")
async def get_history():
    """
    Returns list of generated files in OUTPUT_DIR.
    """
    files = []
    # We only care about top-level files like sizzle_*, vertical_*, speed_*, or zips
    # and maybe process folders if we want deeply nested history?
    # Let's start with just the generated videos and zips in root of output dir
    
    try:
        if os.path.exists(OUTPUT_DIR):
            for filename in os.listdir(OUTPUT_DIR):
                filepath = os.path.join(OUTPUT_DIR, filename)
                if os.path.isfile(filepath):
                    # Filter for interesting extensions
                    if filename.endswith(('.mp4', '.zip')):
                        timestamp = os.path.getmtime(filepath)
                        files.append({
                            "filename": filename,
                            "url": f"http://localhost:8000/static/{quote(filename)}",
                            "timestamp": timestamp,
                            "type": "video" if filename.endswith('.mp4') else "zip"
                        })
    except Exception as e:
         print(f"Error scanning history: {e}")
         return []

    # Sort by newest first
    files.sort(key=lambda x: x['timestamp'], reverse=True)
    return files

@app.get("/uploads")
async def get_uploads():
    """
    Returns list of uploaded raw videos, sorted by last modified (including artifacts).
    """
    files = []
    try:
        if os.path.exists(UPLOAD_DIR):
            for filename in os.listdir(UPLOAD_DIR):
                filepath = os.path.join(UPLOAD_DIR, filename)
                if os.path.isfile(filepath) and filename.lower().endswith(('.mp4', '.mov', '.avi', '.mkv', '.webm')):
                    # Check for artifacts to find the real "last modified" time
                    mtime = os.path.getmtime(filepath)
                    base_name = os.path.splitext(filename)[0]
                    
                    # Look for related thumbnail
                    thumb_filename = f"{base_name}_thumb.jpg"
                    thumb_path = os.path.join(UPLOAD_DIR, thumb_filename)
                    thumbnail_url = None
                    if os.path.exists(thumb_path):
                        thumbnail_url = f"http://localhost:8000/static-uploads/{quote(thumb_filename)}"
                    
                    # Scan OUTPUT_DIR for any file/folder related to this base_name
                    if os.path.exists(OUTPUT_DIR):
                        for item in os.listdir(OUTPUT_DIR):
                            if base_name in item:
                                item_path = os.path.join(OUTPUT_DIR, item)
                                mtime = max(mtime, os.path.getmtime(item_path))
                    
                    size_mb = os.path.getsize(filepath) / (1024 * 1024)
                    files.append({
                        "filename": filename,
                        "path": filepath,
                        "url": f"http://localhost:8000/static-uploads/{quote(filename)}",
                        "thumbnail_url": thumbnail_url,
                        "timestamp": mtime,
                        "size_mb": round(size_mb, 2)
                    })
        
        # Sort by timestamp descending (newest first)
        files.sort(key=lambda x: x["timestamp"], reverse=True)
        return files
    except Exception as e:
        print(f"Error scanning uploads: {e}")
        return []

@app.delete("/uploads/{filename}")
async def delete_upload(filename: str):
    """
    Deletes an uploaded video and its thumbnail.
    """
    file_path = os.path.join(UPLOAD_DIR, filename)
    if not os.path.exists(file_path):
        raise HTTPException(status_code=404, detail="File not found")
        
    try:
        # Delete main file
        os.remove(file_path)
        
        # Delete thumbnail if exists
        base_name = os.path.splitext(filename)[0]
        thumb_filename = f"{base_name}_thumb.jpg"
        thumb_path = os.path.join(UPLOAD_DIR, thumb_filename)
        
        if os.path.exists(thumb_path):
            os.remove(thumb_path)
            
        return {"message": f"Deleted {filename}"}
    except Exception as e:
        print(f"Error deleting file: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to delete file: {str(e)}")

# Static mounts are handled at the top


@app.post("/process")
async def process_video_endpoint(
    video_path: str = Body(..., embed=True),
    is_vertical: bool = Body(False, embed=True),
    speed: float = Body(1.0, embed=True),
    width: int = Body(None, embed=True),
    height: int = Body(None, embed=True)
):
    """
    Unified endpoint for video processing.
    """
    if not os.path.exists(video_path):
        raise HTTPException(status_code=404, detail="Video file not found")
        
    # Generate unique output filename
    import time
    timestamp = int(time.time())
    original_name = os.path.basename(video_path)
    # Sanitize original name for filename usage (remove ext, keep it clean-ish)
    sanitized_name = os.path.splitext(original_name)[0]
    output_filename = f"processed_{timestamp}_{sanitized_name}.mp4"
    if is_vertical:
        output_filename = f"vertical_{output_filename}"
    if speed != 1.0:
        output_filename = f"speed{speed}x_{output_filename}"
    if width and height:
        output_filename = f"res{height}p_{output_filename}"
        
    output_path = os.path.join(OUTPUT_DIR, output_filename)
     
    # Target resolution tuple
    target_res = (width, height) if width and height else None

    # Run in cancellable process
    try:
        await manage_process(process_video_pipeline, video_path, output_path, is_vertical, speed, target_res)
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Process failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))

    if not os.path.exists(output_path):
        # Could be cancelled
        raise HTTPException(status_code=499, detail="Processing incomplete/cancelled")
        
    return {"message": "Processing complete", "path": output_filename, "url": f"/static/{output_filename}"}

from urllib.parse import unquote

@app.get("/artifacts/{video_filename:path}")
async def check_artifacts(video_filename: str):
    """
    Checks if extracted frames, scenes, or processed videos exist for a given source video.
    """
    video_filename = unquote(video_filename)
    # If path is passed (e.g. uploads/file.mp4), get just the basename
    base_filename = os.path.basename(video_filename)
    base_name_no_ext = os.path.splitext(base_filename)[0]
    
    print(f"DEBUG: Checking artifacts for {base_filename} (base: {base_name_no_ext})")
    
    # Check for thumbnail
    thumb_filename = f"{base_name_no_ext}_thumb.jpg"
    thumb_path = os.path.join(UPLOAD_DIR, thumb_filename)
    thumbnail_url = None
    if os.path.exists(thumb_path):
        thumbnail_url = f"http://localhost:8000/static-uploads/{quote(thumb_filename)}"
        
    response = {"frames": None, "scenes": None, "videos": [], "thumbnail_url": thumbnail_url}
    
    # Check Frames
    frames_dir_name = f"{base_filename}_frames"
    frames_dir = os.path.join(OUTPUT_DIR, frames_dir_name)
    if os.path.exists(frames_dir) and os.path.isdir(frames_dir):
        subdirs = [os.path.join(frames_dir, d) for d in os.listdir(frames_dir) if os.path.isdir(os.path.join(frames_dir, d))]
        subdirs.sort(key=os.path.getmtime, reverse=True)
        if subdirs:
            latest_dir = subdirs[0]
            try:
                images = [f"/static/{frames_dir_name}/{os.path.basename(latest_dir)}/{f}" for f in sorted(os.listdir(latest_dir)) if f.endswith(('.jpg', '.png'))]
                if images:
                    response["frames"] = {"count": len(images), "frames": images, "output_dir": latest_dir}
            except Exception as e: print(f"Error scanning frames: {e}")

    # Check Scenes
    scenes_dir_name = f"{base_filename}_scenes"
    scenes_dir = os.path.join(OUTPUT_DIR, scenes_dir_name)
    if os.path.exists(scenes_dir) and os.path.isdir(scenes_dir):
        subdirs = [os.path.join(scenes_dir, d) for d in os.listdir(scenes_dir) if os.path.isdir(os.path.join(scenes_dir, d))]
        subdirs.sort(key=os.path.getmtime, reverse=True)
        if subdirs:
            latest_dir = subdirs[0]
            try:
                images = [f"/static/{scenes_dir_name}/{os.path.basename(latest_dir)}/{f}" for f in sorted(os.listdir(latest_dir)) if f.endswith(('.jpg', '.png'))]
                if images:
                    response["scenes"] = {"count": len(images), "scenes": images, "output_dir": latest_dir}
            except Exception as e: print(f"Error scanning scenes: {e}")

    # Check for processed videos (sizzle, vertical, etc)
    if os.path.exists(OUTPUT_DIR):
        for item in os.listdir(OUTPUT_DIR):
            if base_name_no_ext in item and item.endswith('.mp4'):
                # Avoid matching the directory names if they happen to end in .mp4 (unlikely)
                if os.path.isfile(os.path.join(OUTPUT_DIR, item)):
                    # Determine a nice title
                    title = "Processed Video"
                    if "sizzle" in item: title = "Sizzle Reel"
                    elif "vertical" in item: title = "Vertical Version"
                    elif "speed" in item: title = "Speed Adjusted"
                    
                    response["videos"].append({
                        "url": f"/static/{quote(item)}",
                        "title": title,
                        "path": os.path.join(OUTPUT_DIR, item)
                    })

    return response

@app.get("/zip")
async def download_zip(output_dir: str):
    # Security check: ensure output_dir is inside OUTPUT_DIR
    # This is basic path traversal check
    if not os.path.abspath(output_dir).startswith(os.path.abspath(OUTPUT_DIR)):
         raise HTTPException(status_code=403, detail="Access denied")
    
    if not os.path.exists(output_dir):
        raise HTTPException(status_code=404, detail="Directory not found")

    zip_filename = os.path.basename(output_dir) + ".zip"
    zip_path = os.path.join(OUTPUT_DIR, zip_filename)
    
    create_zip_archive(output_dir, zip_path)
    return FileResponse(zip_path, filename=zip_filename, media_type='application/zip')

@app.get("/download")
async def download_file(file: str):
    # 'file' can be a filename or a path like "subdir/file.jpg"
    # Strip any leading slashes or static prefix
    clean_path = file.lstrip('/').replace("static/", "").replace("static-uploads/", "")
    
    # Check OUTPUT_DIR (generated_frames)
    target_path = os.path.abspath(os.path.join(OUTPUT_DIR, clean_path))
    if not os.path.exists(target_path):
        # Try UPLOAD_DIR
        target_path = os.path.abspath(os.path.join(UPLOAD_DIR, clean_path))
        
    if not os.path.exists(target_path) or not os.path.isfile(target_path):
        raise HTTPException(status_code=404, detail="File not found")
        
    # Security check: must be inside uploads or generated_frames
    allowed = False
    if target_path.startswith(os.path.abspath(OUTPUT_DIR)): allowed = True
    if target_path.startswith(os.path.abspath(UPLOAD_DIR)): allowed = True
        
    if not allowed:
        raise HTTPException(status_code=403, detail="Access denied")

    # --- FEATURE: AUTO-SAVE TO LOCAL DOWNLOADS ---
    # Since we are running locally, we can help the user by copying it to their 
    # actual system Downloads folder immediately.
    try:
        user_downloads = os.path.expanduser("~/Downloads")
        if os.path.exists(user_downloads):
            local_copy_path = os.path.join(user_downloads, os.path.basename(target_path))
            shutil.copy2(target_path, local_copy_path)
            print(f"DEBUG: Auto-saved local copy to {local_copy_path}")
    except Exception as e:
        print(f"DEBUG: Failed auto-save to local Downloads: {e}")
        
    return FileResponse(target_path, filename=os.path.basename(target_path), media_type='application/octet-stream')
