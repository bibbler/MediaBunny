import React from 'react';
import { FileText, Image as ImageIcon, Video, Clock } from 'lucide-react';

interface SummaryTableProps {
  type: 'frames' | 'scenes';
  count: number;
  resolution: string;
  metadata?: {
      duration: number;
      fps: number;
  };
}

export const SummaryTable: React.FC<SummaryTableProps> = ({ type, count, resolution, metadata }) => {
  return (
    <div className="bg-gradient-to-br from-white/5 to-white/10 border border-white/10 rounded-2xl p-6 backdrop-blur-md mb-6 animate-in fade-in slide-in-from-top-4 duration-500">
      <h3 className="text-lg font-semibold mb-4 text-white/90">Processing Summary</h3>
      
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
        
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase text-white/40 flex items-center gap-1.5">
            <ImageIcon size={12} /> Total {type === 'frames' ? 'Frames' : 'Scenes'}
          </span>
          <span className="text-2xl font-mono text-purple-400 font-medium">{count}</span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold uppercase text-white/40 flex items-center gap-1.5">
            <FileText size={12} /> Resolution
          </span>
          <span className="text-xl font-mono text-white/80">{resolution}</span>
        </div>

        {metadata && (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-white/40 flex items-center gap-1.5">
                <Video size={12} /> Source FPS
              </span>
              <span className="text-xl font-mono text-white/80">{metadata.fps.toFixed(2)}</span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-xs font-semibold uppercase text-white/40 flex items-center gap-1.5">
                 <Clock size={12} /> Duration
              </span>
              <span className="text-xl font-mono text-white/80">{metadata.duration.toFixed(2)}s</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
