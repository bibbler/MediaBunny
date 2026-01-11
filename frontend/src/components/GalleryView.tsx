import { useState } from 'react';
import type { UploadItem } from '../api';
import { Grid, List as ListIcon, Clock, HardDrive, Film, Calendar, Trash2, AlertTriangle, Maximize2, Minimize2 } from 'lucide-react';

interface GalleryViewProps {
  items: UploadItem[];
  onSelect: (item: UploadItem) => void;
  onBack: () => void;
  onDelete: (item: UploadItem) => void;
}

export function GalleryView({ items, onSelect, onBack, onDelete }: GalleryViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [isFitToContainer, setIsFitToContainer] = useState(true);
  const [itemToDelete, setItemToDelete] = useState<UploadItem | null>(null);

  const confirmDelete = () => {
    if (itemToDelete) {
        onDelete(itemToDelete);
        setItemToDelete(null);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500 relative">
      {/* Confirmation Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
            <div className="bg-[#1a1a1a] border border-white/10 rounded-xl max-w-md w-full p-6 space-y-4 shadow-2xl scale-100 animate-in zoom-in-95 duration-200">
                <div className="flex items-center gap-4 text-red-500 mb-2">
                    <div className="p-3 bg-red-500/10 rounded-full">
                        <AlertTriangle size={24} />
                    </div>
                    <h3 className="text-xl font-bold text-white">Delete Video?</h3>
                </div>
                
                <p className="text-white/60 leading-relaxed">
                    Are you sure you want to delete <span className="text-white font-medium">"{itemToDelete.filename}"</span>?
                    <br/><br/>
                    <span className="text-xs text-red-400/80 bg-red-500/5 px-2 py-1 rounded inline-block">
                        This action cannot be undone.
                    </span>
                </p>

                <div className="flex items-center justify-end gap-3 pt-2">
                    <button 
                        onClick={() => setItemToDelete(null)}
                        className="px-4 py-2 rounded-lg text-white/60 hover:text-white hover:bg-white/5 transition-colors font-medium text-sm"
                    >
                        Cancel
                    </button>
                    <button 
                        onClick={confirmDelete}
                        className="px-4 py-2 rounded-lg bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/20 transition-all font-medium text-sm flex items-center gap-2"
                    >
                        <Trash2 size={14} />
                        Delete Video
                    </button>
                </div>
            </div>
        </div>
      )}

      {/* Header Controls */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
            <button 
                onClick={onBack}
                className="text-white/60 hover:text-white hover:bg-white/10 px-3 py-1.5 rounded-lg transition-colors text-sm"
            >
                ← Back to Processor
            </button>
            <h2 className="text-xl font-semibold text-white/90">Media Gallery</h2>
        </div>
        
        <div className="flex items-center gap-4">
          {/* View Options */}
          {viewMode === 'grid' && (
            <div className="flex items-center gap-2 bg-black/40 p-1 rounded-lg border border-white/10">
              <button
                onClick={() => setIsFitToContainer(!isFitToContainer)}
                className={`p-2 rounded-md transition-all ${
                  isFitToContainer 
                    ? 'bg-purple-500 text-white shadow-lg' 
                    : 'text-white/40 hover:text-white hover:bg-white/5'
                }`}
                title={isFitToContainer ? "Fill container" : "Fit image to container"}
              >
                {isFitToContainer ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 bg-black/40 p-1 rounded-lg border border-white/10">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-2 rounded-md transition-all ${
                viewMode === 'grid' 
                  ? 'bg-purple-500 text-white shadow-lg' 
                  : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              <Grid size={18} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-2 rounded-md transition-all ${
                viewMode === 'list' 
                  ? 'bg-purple-500 text-white shadow-lg' 
                  : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              <ListIcon size={18} />
            </button>
          </div>
        </div>
      </div>

      {/* Grid View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {items.map((item, idx) => (
            <div 
              key={idx}
              className="group relative bg-black/40 border border-white/5 rounded-xl overflow-hidden hover:border-purple-500/50 transition-all hover:shadow-2xl hover:shadow-purple-500/10 hover:-translate-y-1"
            >
              {/* Delete Button (Grid) */}
              <button
                onClick={(e) => {
                    e.stopPropagation();
                    setItemToDelete(item);
                }}
                className="absolute top-2 right-2 z-20 p-2 bg-black/60 text-white/40 hover:text-red-400 hover:bg-black/80 rounded-lg backdrop-blur-sm opacity-0 group-hover:opacity-100 transition-all scale-90 hover:scale-100"
                title="Delete Video"
              >
                <Trash2 size={14} />
              </button>

              <div 
                onClick={() => onSelect(item)}
                className="cursor-pointer"
              >
                <div className="aspect-video bg-white/5 relative overflow-hidden flex items-center justify-center">
                    {item.thumbnail_url ? (
                        <img 
                            src={item.thumbnail_url} 
                            alt={item.filename} 
                            className={`w-full h-full transition-all duration-300 ${
                                isFitToContainer ? 'object-contain bg-black/50' : 'object-cover'
                            }`}
                        />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/20">
                            <Film size={32} />
                        </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-4 pointer-events-none">
                        <span className="text-xs font-medium text-white bg-purple-500/80 px-2 py-1 rounded backdrop-blur-sm">Load Project</span>
                    </div>
                </div>
                <div className="p-4 space-y-2">
                    <h3 className="text-sm font-medium text-white/90 truncate" title={item.filename}>{item.filename}</h3>
                    <div className="flex items-center justify-between text-xs text-white/40">
                    <div className="flex items-center gap-1">
                        <Clock size={12} />
                        {new Date(item.timestamp * 1000).toLocaleDateString()}
                    </div>
                    <div className="flex items-center gap-1">
                        <HardDrive size={12} />
                        {item.size_mb.toFixed(1)} MB
                    </div>
                    </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <div className="space-y-3">
          {items.map((item, idx) => (
            <div 
              key={idx}
              className="group flex items-center gap-6 p-4 bg-black/40 border border-white/5 rounded-xl hover:bg-white/5 hover:border-purple-500/30 transition-all relative"
            >
              <div 
                onClick={() => onSelect(item)}
                className="flex items-center gap-6 flex-1 min-w-0 cursor-pointer"
              >
                  <div className="w-24 h-16 bg-white/5 rounded-lg overflow-hidden flex-shrink-0">
                    {item.thumbnail_url ? (
                        <img src={item.thumbnail_url} alt={item.filename} className="w-full h-full object-cover" />
                    ) : (
                        <div className="w-full h-full flex items-center justify-center text-white/20">
                            <Film size={20} />
                        </div>
                    )}
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-medium text-white/90 truncate mb-1">{item.filename}</h3>
                    <div className="flex items-center gap-4 text-xs text-white/40">
                        <span className="flex items-center gap-1.5">
                            <Calendar size={12} />
                            {new Date(item.timestamp * 1000).toLocaleString()}
                        </span>
                        <span className="flex items-center gap-1.5">
                            <HardDrive size={12} />
                            {item.size_mb.toFixed(1)} MB
                        </span>
                    </div>
                  </div>
              </div>

              <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity">
                 <button
                    onClick={() => onSelect(item)}
                    className="px-4 py-2 bg-purple-500/10 text-purple-400 text-xs font-medium rounded-lg border border-purple-500/20 hover:bg-purple-500/20 transition-colors"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => setItemToDelete(item)}
                    className="p-2 text-white/20 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={16} />
                  </button>
              </div>
            </div>
          ))}
        </div>
      )}
      
      {items.length === 0 && (
          <div className="text-center py-20 text-white/20">
              <Film size={48} className="mx-auto mb-4 opacity-50" />
              <p>No processed videos found in history.</p>
          </div>
      )}
    </div>
  );
}
