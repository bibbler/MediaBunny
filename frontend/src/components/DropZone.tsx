import React, { useCallback, useState } from 'react';
import { Upload, FileVideo, CheckCircle, AlertCircle } from 'lucide-react';
import clsx from 'clsx';

interface DropZoneProps {
  onFileSelected: (file: File) => void;
  isUploading: boolean;
  uploadProgress: number;
}

export const DropZone: React.FC<DropZoneProps> = ({ onFileSelected, isUploading, uploadProgress }) => {
  const [isDragActive, setIsDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    setError(null);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      if (file.type.startsWith('video/')) {
        onFileSelected(file);
      } else {
        setError('Please upload a video file.');
      }
    }
  }, [onFileSelected]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (file.type.startsWith('video/')) {
         onFileSelected(file);
      }
    }
  }, [onFileSelected]);

  return (
    <div
      className={clsx(
        "relative group cursor-pointer transition-all duration-300 ease-in-out border-2 border-dashed rounded-3xl p-10 flex flex-col items-center justify-center gap-4 min-h-[300px]",
        isDragActive ? "border-purple-500 bg-purple-500/10 scale-[1.02]" : "border-white/20 hover:border-purple-400/50 hover:bg-white/5",
        isUploading && "animate-pulse"
      )}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onClick={() => document.getElementById('fileInput')?.click()}
    >
      <input
        type="file"
        id="fileInput"
        className="hidden"
        accept="video/*"
        onChange={handleFileInput}
        disabled={isUploading}
      />

      <div className={clsx(
        "p-6 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 shadow-2xl shadow-purple-500/30 transition-transform duration-500",
        isDragActive ? "scale-110 rotate-12" : "group-hover:scale-105"
      )}>
        {isUploading ? (
            <div className="animate-spin text-white"><Upload size={48} /></div>
        ) : (
            <Upload size={48} className="text-white" />
        )}
      </div>

      <div className="text-center space-y-2 z-10">
        <h3 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/70">
          {isUploading ? 'Uploading Video...' : 'Upload Video'}
        </h3>
        <p className="text-white/50 max-w-xs mx-auto">
          {isUploading 
            ? `${uploadProgress}% Complete` 
            : 'Drag and drop your video here, or click to browse'}
        </p>
      </div>

      {isUploading && (
        <div className="absolute bottom-0 left-0 w-full h-2 bg-white/10 overflow-hidden rounded-b-3xl">
          <div 
            className="h-full bg-gradient-to-r from-purple-500 to-blue-500 transition-all duration-300"
            style={{ width: `${uploadProgress}%` }}
          />
        </div>
      )}

      {error && (
        <div className="absolute top-4 bg-red-500/20 border border-red-500/50 text-red-200 px-4 py-2 rounded-lg flex items-center gap-2">
          <AlertCircle size={16} />
          <span className="text-sm">{error}</span>
        </div>
      )}
      
      {/* Decorative background elements */ }
      <div className="absolute inset-0 bg-gradient-to-tr from-purple-500/5 to-blue-500/5 rounded-3xl -z-10" />
    </div>
  );
};
