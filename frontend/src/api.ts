import axios from 'axios';

const API_URL = 'http://localhost:8000';

export interface UploadResponse {
  id?: string;
  filename: string;
  path: string;
  url?: string;
  thumbnail_url?: string;
  size_mb?: number;
}

export interface VideoMetadata {
  width: number;
  height: number;
  fps: number;
  frame_count: number;
  duration: number;
  filesize_mb?: number;
}

export interface FrameExtractionResponse {
  message: string;
  count: number;
  frames: string[];
  output_dir: string;
  zip_path?: string;
}

export interface SceneDetectionResponse {
  message: string;
  count: number;
  scenes: string[];
  output_dir: string;
}

export interface ArtifactsResponse {
    frames: FrameExtractionResponse | null;
    scenes: SceneDetectionResponse | null;
    videos: {url: string, title: string, path: string}[];
}

export interface HistoryItem {
    filename: string;
    url: string;
    timestamp: number;
    type: 'video' | 'zip';
}

export interface UploadItem {
    filename: string;
    path: string;
    url: string;
    thumbnail_url?: string;
    timestamp: number;
    size_mb: number;
}

export const uploadVideo = async (file: File, onProgress: (progress: number) => void): Promise<UploadResponse> => {
  const formData = new FormData();
  formData.append('file', file);

  const response = await axios.post<UploadResponse>(`${API_URL}/upload`, formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    onUploadProgress: (progressEvent) => {
      if (progressEvent.total) {
        const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
        onProgress(percentCompleted);
      }
    },
  });
  return response.data;
};

export const getVideoMetadata = async (videoPath: string): Promise<VideoMetadata> => {
  const response = await axios.post<VideoMetadata>(`${API_URL}/metadata`, null, {
    params: { video_path: videoPath },
    timeout: 10000,
  });
  return response.data;
};

export const extractFrames = async (videoPath: string, width?: number, height?: number): Promise<FrameExtractionResponse> => {
  const params: any = { video_path: videoPath };
  if (width && height) {
      params.width = width;
      params.height = height;
  }
  const response = await axios.post<FrameExtractionResponse>(`${API_URL}/extract`, null, {
    params: params,
  });
  return response.data;
};

export const detectScenes = async (videoPath: string, threshold: number, width?: number, height?: number): Promise<SceneDetectionResponse> => {
  const params: any = { video_path: videoPath, threshold: threshold };
  if (width && height) {
      params.width = width;
      params.height = height;
  }
  const response = await axios.post<SceneDetectionResponse>(`${API_URL}/scenes`, null, {
    params: params,
  });
  return response.data;
};

export const getZipDownloadUrl = (output_dir: string) => {
    return `${API_URL}/zip?output_dir=${encodeURIComponent(output_dir)}`;
};

export const cancelProcessing = async (): Promise<{message: string}> => {
    const response = await axios.post(`${API_URL}/cancel`);
    return response.data;
};

export const getHistory = async (): Promise<HistoryItem[]> => {
    const response = await axios.get(`${API_URL}/history`);
    return response.data;
};

export const deleteUpload = async (filename: string): Promise<void> => {
    await axios.delete(`${API_URL}/uploads/${filename}`);
};

export const getUploads = async (): Promise<UploadItem[]> => {
    const response = await axios.get(`${API_URL}/uploads`);
    return response.data;
};

export const checkArtifacts = async (filename: string): Promise<ArtifactsResponse> => {
    // Ensure we are only sending the basename, not the full path if it was accidentally passed
    const safeFilename = filename.split('/').pop() || filename;
    const res = await axios.get(`${API_URL}/artifacts/${encodeURIComponent(safeFilename)}`, {
        timeout: 10000,
    });
    return res.data;
};

export const processVideo = async (videoPath: string, options?: {isVertical?: boolean, speed?: number, width?: number, height?: number}): Promise<{message: string, path: string, url: string}> => {
    const response = await axios.post(`${API_URL}/process`, {
        video_path: videoPath,
        is_vertical: options?.isVertical ?? false,
        speed: options?.speed ?? 1.0,
        width: options?.width,
        height: options?.height
    });
    return response.data;
};
