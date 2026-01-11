import React from 'react';
import { ChevronDown } from 'lucide-react';

interface ResolutionSelectProps {
  originalWidth: number;
  originalHeight: number;
  selectedResolution: string; // "Original", "1920x1080", etc.
  onSelect: (res: string) => void;
}

export const ResolutionSelect: React.FC<ResolutionSelectProps> = ({ originalWidth, originalHeight, selectedResolution, onSelect }) => {
  // Generate options based on original size
  const options = [
     { label: `Original (${originalWidth}x${originalHeight})`, value: 'original' },
  ];
  
  const commonResolutions = [
      { w: 3840, h: 2160, label: '4K (3840x2160)' },
      { w: 2560, h: 1440, label: '2K (2560x1440)' },
      { w: 1920, h: 1080, label: '1080p (1920x1080)' },
      { w: 1280, h: 720, label: '720p (1280x720)' },
      { w: 854, h: 480, label: '480p (854x480)' },
  ];

  commonResolutions.forEach(res => {
      // Create option if original is larger than this preset
      // Or we can allow upscaling? Usually not desired. Let's strictly downscale.
      if (originalWidth > res.w || originalHeight > res.h) {
           options.push({ label: res.label, value: `${res.w}x${res.h}` });
      }
  });

  return (
    <div className="absolute top-0 right-0"> {/* Positioning context required in parent */}
      <div className="relative group">
        <select 
            className="appearance-none bg-black/40 border border-white/10 text-white/70 text-xs rounded-lg py-1.5 pl-3 pr-8 focus:outline-none focus:border-purple-500 cursor-pointer"
            value={selectedResolution}
            onChange={(e) => onSelect(e.target.value)}
        >
            {options.map(opt => (
                <option key={opt.value} value={opt.value} className="bg-zinc-900 text-white">
                    {opt.label}
                </option>
            ))}
        </select>
        <ChevronDown size={14} className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 pointer-events-none" />
      </div>
    </div>
  );
};
