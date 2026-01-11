import cv2
import os
import numpy as np
import zipfile
from moviepy import VideoFileClip, concatenate_videoclips, CompositeVideoClip, vfx

def get_video_metadata(video_path):
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return None
    
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    fps = cap.get(cv2.CAP_PROP_FPS)
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    duration = frame_count / fps if fps > 0 else 0
    filesize_mb = os.path.getsize(video_path) / (1024 * 1024)
    
    cap.release()
    return {
        "width": width,
        "height": height,
        "fps": fps,
        "frame_count": frame_count,
        "duration": duration,
        "filesize_mb": round(filesize_mb, 2)
    }

    # Fallback if cv2 failed
    if not cap.isOpened():
        try:
            from moviepy import VideoFileClip
            with VideoFileClip(video_path) as clip:
                 filesize_mb = os.path.getsize(video_path) / (1024 * 1024)
                 return {
                    "width": clip.w,
                    "height": clip.h,
                    "fps": clip.fps,
                    "frame_count": int(clip.duration * clip.fps),
                    "duration": clip.duration,
                    "filesize_mb": round(filesize_mb, 2)
                 }
        except Exception as e:
            print(f"Fallback metadata extra failed: {e}")
            return None

def resize_frame(frame, target_size):
    if not target_size:
        return frame
        
    target_w, target_h = target_size
    h, w = frame.shape[:2]
    
    # Calculate aspect ratios
    src_aspect = w / h
    tgt_aspect = target_w / target_h
    
    if abs(src_aspect - tgt_aspect) < 0.01:
        # Match, safe to resize
        return cv2.resize(frame, target_size, interpolation=cv2.INTER_AREA)
        
    # Mismatch: Perform Center Crop (Crop-to-Fill)
    # 1. Scale so that the smaller dimension fits the target (ensure coverage)
    scale_w = target_w / w
    scale_h = target_h / h
    scale = max(scale_w, scale_h)
    
    new_w = int(w * scale)
    new_h = int(h * scale)
    resized = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)
    
    # 2. Crop the center
    start_x = (new_w - target_w) // 2
    start_y = (new_h - target_h) // 2
    
    cropped = resized[start_y:start_y+target_h, start_x:start_x+target_w]
    return cropped

def extract_frames_from_video(video_path, output_dir, interval=30, target_size=None):
    """
    Extracts frames every 'interval' frames.
    target_size: tuple (width, height) or None
    """
    # Create unique subfolder
    import time
    timestamp = int(time.time())
    unique_output_dir = os.path.join(output_dir, f"extraction_{timestamp}")
    os.makedirs(unique_output_dir, exist_ok=True)
    
    cap = cv2.VideoCapture(video_path)
    
    if not cap.isOpened():
        return []

    # Get video dimensions for smart resizing
    v_width = cap.get(cv2.CAP_PROP_FRAME_WIDTH)
    v_height = cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    
    # Auto-rotate target_size if video is vertical but target is landscape
    if target_size and v_height > v_width:
        tw, th = target_size
        if tw > th:
            target_size = (th, tw)


    frame_count = 0
    saved_frames = []
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
            
        if frame_count % interval == 0:
            frame = resize_frame(frame, target_size)
            frame_name = f"frame_{frame_count:05d}.jpg"
            frame_path = os.path.join(unique_output_dir, frame_name)
            cv2.imwrite(frame_path, frame)
            saved_frames.append(frame_path)
            
        frame_count += 1
        
    cap.release()
    return saved_frames

def detect_scenes_from_video(video_path, output_dir, threshold=30.0, target_size=None):
    """
    Detects scenes based on histogram difference.
    Extracts the start frame of each new scene.
    target_size: tuple (width, height) or None
    """
    # Create unique subfolder
    import time
    timestamp = int(time.time())
    unique_output_dir = os.path.join(output_dir, f"scenes_{timestamp}")
    os.makedirs(unique_output_dir, exist_ok=True)
    
    cap = cv2.VideoCapture(video_path)
    
    if not cap.isOpened():
        return []

    # Get video dimensions for smart resizing
    v_width = cap.get(cv2.CAP_PROP_FRAME_WIDTH)
    v_height = cap.get(cv2.CAP_PROP_FRAME_HEIGHT)
    
    # Auto-rotate target_size if video is vertical but target is landscape
    if target_size and v_height > v_width:
        tw, th = target_size
        if tw > th:
            target_size = (th, tw)


    prev_hist = None
    saved_scenes = []
    frame_count = 0
    scene_num = 0
    
    # Always save the first frame
    ret, frame = cap.read()
    if ret:
        prev_hist = cv2.calcHist([frame], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
        prev_hist = cv2.normalize(prev_hist, prev_hist).flatten()
        
        save_frame = resize_frame(frame, target_size)
        scene_name = f"scene_{scene_num:03d}_frame_{frame_count:05d}.jpg"
        scene_path = os.path.join(unique_output_dir, scene_name)
        cv2.imwrite(scene_path, save_frame)
        saved_scenes.append(scene_path)
        scene_num += 1
        frame_count += 1
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
            
        hist = cv2.calcHist([frame], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
        hist = cv2.normalize(hist, hist).flatten()
        
        # Compare histograms using correlation or chi-square. 
        # Using correlation: 1 is perfect match.
        # Let's use simple L2 distance manually or cv2.compareHist
        d = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CHISQR)
        
        # Threshold depends on method. For Chi-Square, higher is more different.
        if d > threshold:
            save_frame = resize_frame(frame, target_size)
            scene_name = f"scene_{scene_num:03d}_frame_{frame_count:05d}.jpg"
            scene_path = os.path.join(unique_output_dir, scene_name)
            cv2.imwrite(scene_path, save_frame)
            saved_scenes.append(scene_path)
            scene_num += 1
            
        prev_hist = hist
        frame_count += 1
        
    cap.release()
    return saved_scenes

def create_zip_archive(source_dir, output_path):
    with zipfile.ZipFile(output_path, 'w', zipfile.ZIP_DEFLATED) as zipf:
        for root, dirs, files in os.walk(source_dir):
            for file in files:
                file_path = os.path.join(root, file)
                arcname = os.path.relpath(file_path, source_dir)
                zipf.write(file_path, arcname)
    return output_path

def get_scene_timestamps(video_path, threshold=30.0):
    """
    Returns a list of timestamps (seconds) where new scenes start.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return []

    fps = cap.get(cv2.CAP_PROP_FPS)
    if fps <= 0: fps = 30.0

    prev_hist = None
    timestamps = []
    frame_count = 0
    
    # Always include 0.0
    ret, frame = cap.read()
    if ret:
        prev_hist = cv2.calcHist([frame], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
        prev_hist = cv2.normalize(prev_hist, prev_hist).flatten()
        timestamps.append(0.0)
        frame_count += 1
    
    while True:
        ret, frame = cap.read()
        if not ret:
            break
            
        hist = cv2.calcHist([frame], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
        hist = cv2.normalize(hist, hist).flatten()
        
        d = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_CHISQR)
        
        if d > threshold:
            timestamp = frame_count / fps
            timestamps.append(timestamp)
            
        prev_hist = hist
        frame_count += 1
        
    cap.release()
    return timestamps

def generate_sizzle_reel(video_path, output_path):
    """
    Creates a sizzle reel by taking 3-second cuts from Detected Scenes.
    """
    # 1. Detect scenes to find interesting timepoints
    cuts = get_scene_timestamps(video_path, threshold=30.0)
    
    # 2. Limit to max 10 cuts to avoid huge processing for now
    if len(cuts) > 10:
        # Uniformly sample 10 cuts
        indices = np.linspace(0, len(cuts)-1, 10, dtype=int)
        cuts = [cuts[i] for i in indices]
    
    clips = []
    try:
        with VideoFileClip(video_path) as video:
            duration = video.duration
            for t in cuts:
                # Clip 3 seconds or until end of video
                end = min(t + 3, duration)
                if end - t > 1.0: # Minimum 1s clip
                    # Subclip is fast
                    # MoviePy v2: subclip -> subclipped
                    clip = video.subclipped(t, end)
                    # Add fade in/out
                    # MoviePy v2: fx(vfx.fadein, duration) -> with_effects([vfx.FadeIn(duration)])
                    # Check if vfx.FadeIn exists or if it's still function-based.
                    # Safest v2 approach: clip.with_effects([vfx.FadeIn(0.5), vfx.FadeOut(0.5)])
                    try:
                        clip = clip.with_effects([vfx.FadeIn(0.5), vfx.FadeOut(0.5)])
                    except AttributeError:
                        # Fallback for older v2 alphas or specific versions
                        clip = clip.fadein(0.5).fadeout(0.5)
                        
                    clips.append(clip)
            
            if not clips:
                return None

            final_clip = concatenate_videoclips(clips, method="compose")
            final_clip.write_videofile(output_path, codec="libx264", audio_codec="aac")
    except Exception as e:
        print(f"Error generating sizzle reel: {e}")
        import traceback
        traceback.print_exc()
        return None
    
    return output_path

def generate_vertical_video(video_path, output_path):
    """
    Converts horizontal video to vertical (9:16) by blur-stacking.
    """
    try:
        with VideoFileClip(video_path) as clip:
            # Target dimensions for 9:16 (assuming 1080p source usually, so 1080x1920)
            w, h = clip.size
            target_w = 1080
            target_h = 1920
            
            # 1. Create Background (Fill screen, blurred)
            # Resize so height fits target height
            # MoviePy v2: resize -> resized
            bg = clip.resized(height=target_h)
            # Crop center to target width
            # MoviePy v2: crop -> cropped
            bg = bg.cropped(x1=bg.w//2 - target_w//2, width=target_w, height=target_h)
            # Blur (simple darken for speed/effect)
            # vfx.colorx -> vfx.MultiplyColor in v2? Or just use with_effects
            # Let's use simple darkening if vfx.colorx fails. 
            try:
                bg = bg.with_effects([vfx.MultiplyColor(0.4)])
            except AttributeError:
                 # Fallback
                 bg = bg.fx(vfx.colorx, 0.4)
            
            # 2. Create Foreground (Fit width)
            fg = clip.resized(width=target_w)
            
            # 3. Composite
            final = CompositeVideoClip([bg, fg.with_position("center")])
            final.duration = clip.duration
            
            # Let's limit to 30s.
            if final.duration > 30:
                 final = final.subclipped(0, 30)

            final.write_videofile(output_path, codec="libx264", audio_codec="aac")
    except Exception as e:
        print(f"Error generating vertical video: {e}")
        import traceback
        traceback.print_exc()
        return None
        
    return output_path

def change_video_speed(video_path, output_path, speed_factor):
    """
    Changes video speed using MultiplySpeed.
    """
    try:
        with VideoFileClip(video_path) as clip:
            # Apply speed change
            # MultiplySpeed works for both audio and video usually
            try:
                final = clip.with_effects([vfx.MultiplySpeed(speed_factor)])
            except AttributeError:
                 # Fallback for older/different moviepy versions
                 final = clip.speedx(speed_factor)

            final.write_videofile(output_path, codec="libx264", audio_codec="aac")
    except Exception as e:
        import traceback
        traceback.print_exc()
        return None
        
    return output_path

def process_video_pipeline(video_path, output_path, is_vertical=False, speed=1.0, target_resolution=None):
    """
    Applies vertical crop (if True), then speed change, then resolution scaling.
    target_resolution: tuple (width, height) or None
    """
    try:
        from moviepy import VideoFileClip, vfx, CompositeVideoClip
        
        with VideoFileClip(video_path) as clip:
            processed_clip = clip

            # 1. Vertical Conversion (Landscape to 9:16)
            if is_vertical:
                w, h = processed_clip.size
                if w > h:
                    target_w = 1080
                    target_h = 1920
                    
                    # Background (Blurred)
                    bg = processed_clip.resized(height=target_h)
                    bg = bg.cropped(x1=bg.w//2 - target_w//2, width=target_w, height=target_h)
                    try:
                        bg = bg.with_effects([vfx.MultiplyColor(0.4)])
                    except AttributeError:
                        bg = bg.fx(vfx.colorx, 0.4) # Fallback
                    
                    # Foreground (Scaled)
                    fg = processed_clip.resized(width=target_w)
                    
                    # Composite
                    processed_clip = CompositeVideoClip([bg, fg.with_position("center")])
                    processed_clip.duration = clip.duration
                else:
                    # Already vertical-ish, just ensure resizing happens at step 3 or let it be.
                    pass 

            # 2. Speed Change
            if speed != 1.0:
                 try:
                    processed_clip = processed_clip.with_effects([vfx.MultiplySpeed(speed)])
                 except AttributeError:
                    processed_clip = processed_clip.speedx(speed)

            # 3. Resolution Scaling
            if target_resolution:
                tw, th = target_resolution
                # Smart orientation: If output should be vertical (is_vertical=True or implicit),
                # but target_resolution is landscape (e.g. 1920x1080), swap it to portrait (1080x1920).
                if is_vertical and tw > th:
                    target_resolution = (th, tw)
                
                processed_clip = processed_clip.resized(new_size=target_resolution)

            processed_clip.write_videofile(output_path, codec="libx264", audio_codec="aac")
            return output_path
            
    except Exception as e:
        import traceback
        traceback.print_exc()
        return None

def generate_thumbnail(video_path, output_path, time_s=1.0):
    """
    Generates a single JPG thumbnail at the given timestamp.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        return False
        
    fps = cap.get(cv2.CAP_PROP_FPS)
    if fps <= 0: fps = 30.0
    
    frame_no = int(time_s * fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, frame_no)
    
    ret, frame = cap.read()
    if not ret:
        # Fallback to first frame if skip fails
        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
        ret, frame = cap.read()
        
    if ret:
        cv2.imwrite(output_path, frame)
        cap.release()
        return True
        
    cap.release()
    
    # Fallback to MoviePy
    try:
        from moviepy import VideoFileClip
        with VideoFileClip(video_path) as clip:
             clip.save_frame(output_path, t=min(time_s, clip.duration))
             return True
    except Exception as e:
         print(f"Fallback thumbnail failed: {e}")
         return False
