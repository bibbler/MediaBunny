import { AlertTriangle, X, Check, Clock, HardDrive } from 'lucide-react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  confirmVariant?: 'primary' | 'danger';
  item?: {
    thumbnail: string;
    filename: string;
    timestamp?: number;
    size?: string;
  };
}

export function ConfirmationModal({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message, 
  confirmLabel = 'Confirm', 
  confirmVariant = 'primary',
  item 
}: ConfirmationModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="bg-[#1a1a20]/90 border border-white/10 w-full max-w-md rounded-3xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200"
      >
        <div className="p-6">
          <div className="flex items-center gap-4 mb-6">
            <div className={`p-3 rounded-2xl ${confirmVariant === 'danger' ? 'bg-red-500/20 text-red-500' : 'bg-amber-500/20 text-amber-500'}`}>
              <AlertTriangle size={24} />
            </div>
            <div>
              <h3 className="text-xl font-bold text-white leading-tight">{title}</h3>
              <p className="text-sm text-white/60 mt-1">{message}</p>
            </div>
          </div>

          {item && (
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6 flex gap-4 items-center">
              <div className="w-20 h-12 bg-black rounded-lg overflow-hidden flex-shrink-0 border border-white/10">
                <video src={`${item.thumbnail}#t=1`} className="w-full h-full object-cover" muted />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white/90 truncate">{item.filename}</p>
                <div className="flex items-center gap-3 mt-1">
                  {item.timestamp && (
                    <span className="text-[10px] text-white/40 flex items-center gap-1">
                      <Clock size={10} /> {new Date(item.timestamp * 1000).toLocaleDateString()}
                    </span>
                  )}
                  {item.size && (
                    <span className="text-[10px] text-white/40 flex items-center gap-1">
                      <HardDrive size={10} /> {item.size}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-8">
            <button 
              onClick={onClose}
              className="flex-1 py-3 px-4 rounded-2xl bg-white/5 border border-white/10 text-white font-semibold hover:bg-white/10 transition-all flex items-center justify-center gap-2 group"
            >
              <X size={18} className="text-white/40 group-hover:text-white transition-colors" />
              Cancel
            </button>
            <button 
              onClick={() => {
                onConfirm();
                // onClose will be handled by the parent state usually, 
                // but let's be safe if it's passed as a closer
                // Actually the parent handles it in onConfirm usually.
              }}
              className={`flex-1 py-3 px-4 rounded-2xl font-semibold shadow-lg transition-all flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 ${
                confirmVariant === 'danger' 
                  ? 'bg-red-600 shadow-red-500/20 hover:shadow-red-500/40' 
                  : 'bg-gradient-to-r from-purple-600 to-blue-600 shadow-purple-500/20 hover:shadow-purple-500/40'
              } text-white`}
            >
              <Check size={18} />
              {confirmLabel}
            </button>
          </div>
        </div>
        
        <div className={`h-1 bg-gradient-to-r ${confirmVariant === 'danger' ? 'from-red-500 via-orange-500 to-red-500' : 'from-purple-500 via-blue-500 to-purple-500'} animate-pulse opacity-50`} />
      </div>
    </div>
  );
}
