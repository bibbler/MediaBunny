import React from 'react';
import { X, Download, ExternalLink } from 'lucide-react';

interface ImageModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageUrl: string;
  title?: string;
}

export const ImageModal: React.FC<ImageModalProps> = ({ isOpen, onClose, imageUrl, title }) => {
  if (!isOpen) return null;

  const handleDownload = async () => {
    try {
        const response = await fetch(imageUrl);
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        // Extract filename from URL or use title
        const filename = imageUrl.split('/').pop() || 'download.jpg';
        link.download = filename;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
    } catch (e) {
        console.error("Download failed", e);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl bg-[#111] border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/10 bg-white/5">
          <h3 className="text-white/90 font-medium truncate">{title || 'Image Preview'}</h3>
          <div className="flex items-center gap-2">
            <a 
                href={imageUrl.replace('/static/', '/download?file=')}
                download
                className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors flex items-center justify-center"
                title="Download"
            >
                <Download size={20} />
            </a>
             <button 
                onClick={() => window.open(imageUrl, '_blank')}
                className="p-2 hover:bg-white/10 rounded-lg text-white/70 hover:text-white transition-colors"
                title="Open in new tab"
            >
                <ExternalLink size={20} />
            </button>
            <button 
                onClick={onClose}
                className="p-2 hover:bg-red-500/20 rounded-lg text-white/70 hover:text-red-400 transition-colors"
                title="Close"
            >
                <X size={20} />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 bg-black flex items-center justify-center p-4 overflow-hidden">
          <img 
            src={imageUrl} 
            alt={title} 
            className="max-w-full max-h-[80vh] object-contain shadow-lg"
          />
        </div>
      </div>

      {/* Backdrop click to close */}
      <div className="absolute inset-0 -z-10" onClick={onClose} />
    </div>
  );
};
