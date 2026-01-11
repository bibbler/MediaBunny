import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { DropZone } from './components/DropZone';
import { ImageModal } from './components/ImageModal';
import { SummaryTable } from './components/SummaryTable';
import { ResolutionSelect } from './components/ResolutionSelect';
import { GalleryView } from './components/GalleryView';
import { Toaster, toast } from 'sonner';
import { uploadVideo, extractFrames, detectScenes, getVideoMetadata, getZipDownloadUrl, cancelProcessing, getHistory, getUploads, processVideo, checkArtifacts, deleteUpload } from './api';
import type { UploadResponse, FrameExtractionResponse, SceneDetectionResponse, VideoMetadata, HistoryItem, UploadItem } from './api';
import { Play, Layers, Image as ImageIcon, Video, CheckCircle, Settings, Download, XCircle, FastForward, History, Wifi, WifiOff, Loader2 } from 'lucide-react';

type ProcessPhase = 'idle' | 'uploading' | 'analyzing' | 'processing' | 'error' | 'completed';

function App() {
  const [uploadData, setUploadData] = useState<UploadResponse | null>(null);
  const [videoMetadata, setVideoMetadata] = useState<VideoMetadata | null>(null);
  
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const [framesData, setFramesData] = useState<FrameExtractionResponse | null>(null);
  const [scenesData, setScenesData] = useState<SceneDetectionResponse | null>(null);
  const [processedVideos, setProcessedVideos] = useState<{url: string, title: string, path: string, speed?: number}[]>([]);
  const [activeTab, setActiveTab] = useState<'frames' | 'scenes' | 'videos'>('frames');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [showRecent, setShowRecent] = useState(false);

  const [isProcessing, setIsProcessing] = useState(false);
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [processPhase, setProcessPhase] = useState<ProcessPhase>('idle');
  const [backendConnected, setBackendConnected] = useState(true);
  const [appView, setAppView] = useState<'processor' | 'gallery'>('processor');
  
  // History
  const [historyItems, setHistoryItems] = useState<HistoryItem[]>([]);

  const refreshHistory = async () => {
      try {
          const items = await getHistory();
          setHistoryItems(items);
      } catch (e) {
          console.error("Failed to fetch history");
      }
  };

  useEffect(() => {
      refreshHistory();
  }, []);

  // Update history when processing finishes
  useEffect(() => {
      if (!isProcessing) {
          refreshHistory();
      }
  }, [isProcessing]);

  // Timeout Logic
  useEffect(() => {
      let timer: any;
      if (isProcessing) {
          timer = setTimeout(() => {
              alert("Processing is taking longer than expected (over 2 minutes). It might continue in the background, check Recent Uploads/History later.");
          }, 120000); // 2 minutes
      }
      return () => clearTimeout(timer);
  }, [isProcessing]);

  // Backend Health Check
  useEffect(() => {
    const checkHealth = async () => {
      try {
        await axios.get('http://localhost:8000/', { timeout: 2000 });
        setBackendConnected(true);
      } catch (e) {
        setBackendConnected(false);
      }
    };
    checkHealth();
    const interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  // Settings
  const [sceneThreshold, setSceneThreshold] = useState<number>(30);
  const [targetResolution, setTargetResolution] = useState<string>('original'); // "original" or "WxH"

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedImage, setSelectedImage] = useState<{url: string, title: string} | null>(null);

  const handleFileSelected = async (file: File) => {
    // setIsUploading(true); // Removed, using processPhase
    setProcessPhase('uploading');
    setUploadProgress(0);
    setFramesData(null);
    setScenesData(null);
    setVideoMetadata(null);
    setProcessedVideos([]);
    setGeneratedVideoUrl(null);
    setTargetResolution('original'); // Reset

    try {
      const response = await uploadVideo(file, (progress) => {
        setUploadProgress(progress);
      });
      setUploadData(response);
      
      // Fetch metadata
      setProcessPhase('analyzing');
      const meta = await getVideoMetadata(response.path);
      setVideoMetadata(meta);

    } catch (error) {
      console.error("Upload failed", error);
      alert("Upload failed");
      setProcessPhase('error');
    } finally {
      // setIsUploading(false); // Removed, using processPhase
      setProcessPhase('idle');
    }
  };

  const parseResolution = (): {width?: number, height?: number} => {
      if (targetResolution === 'original') return {};
      const [w, h] = targetResolution.split('x').map(Number);
      return { width: w, height: h };
  };

  const handleExtractFrames = async () => {
    if (!uploadData) return;
    setIsProcessing(true);
    setProcessingStatus('Extracting frames...');
    // setScenesData(null); // Keep previous data
    try {
      const { width, height } = parseResolution();
      const res = await extractFrames(uploadData.path, width, height);
      setFramesData(res);
      setActiveTab('frames');
    } catch (e) {
      console.error(e);
      alert("Extraction failed");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDetectScenes = async () => {
    if (!uploadData) return;
    setIsProcessing(true);
    setProcessingStatus('Detecting scenes...');
    // setFramesData(null); // Keep previous data
    try {
      const { width, height } = parseResolution();
      const res = await detectScenes(uploadData.path, sceneThreshold, width, height);
      setScenesData(res);
      setActiveTab('scenes');
    } catch (e) {
      console.error(e);
      alert("Scene detection failed");
      setProcessPhase('error');
    } finally {
      setIsProcessing(false);
      setProcessPhase('idle');
    }
  };

  const handleCancel = async () => {
      try {
          await cancelProcessing();
          setProcessingStatus('Cancelled');
          setTimeout(() => setProcessingStatus(''), 1000);
      } catch (e) {
          console.error("Failed to cancel", e);
      }
  };

  // Speed Control
  const [playbackSpeed, setPlaybackSpeed] = useState(1.0);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackSpeed;
    }
  }, [playbackSpeed]);
  
  const handleZipDownload = () => {
      const url = framesData 
        ? getZipDownloadUrl(framesData.output_dir) 
        : scenesData 
            ? getZipDownloadUrl(scenesData.output_dir) 
            : null;
      
      if (!url) return;

      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', '');
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
  };

  const getImageUrl = (path: string) => {
     // If path is already a URL (from backend), just prepend host
     if (path.startsWith('/static')) {
         return `http://localhost:8000${path}`;
     }
     // Fallback for legacy local paths (shouldn't happen with new backend)
     const filename = path.split('/').pop();
     const parentDir = path.split('/').slice(-2, -1)[0];
     // Try to guess if it's nested time-stamped dir
     // This is brittle, so relying on backend URL is best.
     return `http://localhost:8000/static/${parentDir}/${filename}`;
  };

  const openImage = (path: string, title: string) => {
      setSelectedImage({
          url: getImageUrl(path),
          title
      });
      setModalOpen(true);
  };

  // Recent Uploads
  const [recentUploads, setRecentUploads] = useState<UploadItem[]>([]);
  const refreshUploads = async () => {
    try {
        const items = await getUploads();
        setRecentUploads(items);
    } catch(e) { console.error(e); }
  };
  
  useEffect(() => {
    refreshUploads();
  }, []);

  const restoreUpload = async (item: UploadItem) => {
      // Restore state from a history upload
      setUploadData({ filename: item.filename, path: item.path, id: 'restored' });
      setProcessPhase('analyzing');
      setProcessedVideos([]); // Clear previous results
      setGeneratedVideoUrl(null);
      
      try {
          const meta = await getVideoMetadata(item.path);
          setVideoMetadata(meta);
          
          // SYNC: Fetch history and artifacts
        const history = await getHistory();
        setHistoryItems(history);
        
        // Filter processed videos from history that match this source
        const sourceNameWithoutExt = item.filename.replace(/\.[^/.]+$/, "");
        
        const relatedVideos = history.filter(h => 
             h.type === 'video' && 
             (h.filename.startsWith(`${sourceNameWithoutExt}_processed`) || 
              h.filename.startsWith(`${sourceNameWithoutExt}_sizzle`) ||
              h.filename.startsWith(`${sourceNameWithoutExt}_vertical`)) && 
             h.filename !== item.filename
        );
        
        setProcessedVideos(relatedVideos.map(h => ({
             url: h.url,
             title: h.filename,
             path: h.filename
        })));

        // Check artifacts and set active tab
        try {
            const artifacts = await checkArtifacts(item.filename);
            
            if (artifacts?.frames) {
                setFramesData(artifacts.frames);
            } else {
                setFramesData(null);
            }
            
            if (artifacts?.scenes) {
                setScenesData(artifacts.scenes);
            } else {
                setScenesData(null);
            }

            // Determine Active Tab
            if (relatedVideos.length > 0) {
                setActiveTab('videos'); 
            } else if (artifacts?.frames) {
                setActiveTab('frames');
            } else if (artifacts?.scenes) {
                setActiveTab('scenes');
            }
            
        } catch(err) {
            console.error("No artifacts found or error checking:", err);
            setFramesData(null);
            setScenesData(null);
        }

      } catch (e) {
          console.error(e);
      } finally {
          setProcessPhase('idle');
      }
  };

  // Processing Options
  const handleGallerySelect = async (item: UploadItem) => {
    setAppView('processor');
    await restoreUpload(item);
  };

  const handleDeleteUpload = async (item: UploadItem) => {
      try {
          await deleteUpload(item.filename);
          // Refresh uploads list after deletion
          // Fetch updated list and update state
          const updatedUploads = await getUploads();
          setRecentUploads(updatedUploads);
          toast.success('Video deleted successfully');
      } catch (err) {
          console.error("Failed to delete upload:", err);
          toast.error('Failed to delete video');
      }
  };
    
  const [processVertical, setProcessVertical] = useState(false);
  const [processSpeed, setProcessSpeed] = useState(1.0);

  const handleUnifiedProcess = async () => {
      if (!uploadData) return;
      setIsProcessing(true);
      setProcessPhase('processing');
      setProcessingStatus(processVertical ? 'Converting & Speed Adjust...' : 'Processing video...');
      setGeneratedVideoUrl(null);
      try {
          const { width, height } = parseResolution();
          const res = await processVideo(uploadData.path, { 
              isVertical: processVertical, 
              speed: processSpeed, 
              width, 
              height 
          });
          const fullUrl = `http://localhost:8000${res.url}`;
          setGeneratedVideoUrl(fullUrl);
          // Add to processed tab
          setProcessedVideos(prev => [{url: fullUrl, title: `Processed ${new Date().toLocaleTimeString()}`, path: res.path, speed: processSpeed}, ...prev]);
          setActiveTab('videos');
          refreshHistory(); // Update history immediately
          setProcessPhase('completed');
      } catch (e: any) {
          setProcessPhase('error');
          if (e.response?.status === 400 || e.response?.status === 500) {
              alert(e.response.data.detail || "Processing failed");
          } else if (e.response?.status === 499) {
              console.log("Cancelled");
          }
      } finally {
          setIsProcessing(false);
          setTimeout(() => setProcessPhase('idle'), 2000);
      }
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white font-sans selection:bg-purple-500/30">
      {/* Background Gradients */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-purple-900/20 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-900/20 rounded-full blur-[120px]" />
      </div>

      <div className="container mx-auto px-6 py-12 relative z-10 max-w-7xl">
        
        {/* Header */}
        <header className="flex items-center gap-3 mb-16">
          <div className="bg-gradient-to-br from-purple-500 to-blue-600 p-2.5 rounded-xl shadow-lg shadow-purple-500/20">
            <Video className="text-white" size={24} />
          </div>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">MediaBunny</h1>
            <p className="text-white/40 text-sm font-medium">Pro-grade Video Processor</p>
          </div>
        </header>
        
        {appView === 'gallery' ? (
          <GalleryView 
            items={recentUploads}
            onSelect={handleGallerySelect}
            onBack={() => setAppView('processor')}
            onDelete={handleDeleteUpload}
          />
        ) : (
          <>
        {/* Connection Alert */}
        {!backendConnected && (
             <div className="absolute top-6 right-6 animate-in slide-in-from-top-4 duration-500">
                <div className="flex items-center gap-3 px-4 py-2 bg-red-500/10 border border-red-500/20 text-red-400 rounded-full backdrop-blur-md shadow-lg shadow-red-500/10">
                    <WifiOff size={14} className="animate-pulse" />
                    <span className="text-xs font-bold tracking-wide uppercase">Core System Offline</span>
                </div>
             </div>
        )}


        {/* Main Interface */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Left Column: Upload & Actions */}
          <div className="lg:col-span-5 space-y-8">
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold flex items-center gap-2 text-white/90">
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                    Input Source
                </h2>
                <button 
                  onClick={() => setAppView('gallery')}
                  className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white/60 hover:text-white text-xs font-medium rounded-lg transition-colors border border-white/5"
                >
                  Browse Gallery
                </button>
                {recentUploads.length > 0 && (
                     <div className="relative z-50">
                         <button 
                            onClick={() => setShowRecent(!showRecent)}
                            className={`text-xs flex items-center gap-1 transition-colors ${showRecent ? 'text-white' : 'text-white/40 hover:text-white'}`}
                         >
                             <History size={12} /> Recent Uploads
                         </button>
                         
                         {showRecent && (
                            <>
                                <div className="fixed inset-0 z-40" onClick={() => setShowRecent(false)} />
                                <div className="absolute right-0 top-full mt-2 w-64 bg-[#111] border border-white/10 rounded-xl p-2 z-50 shadow-2xl animate-in fade-in slide-in-from-top-2 duration-200">
                                    {recentUploads.slice(0, 5).map(item => (
                                        <div 
                                            key={item.filename} 
                                            onClick={() => { restoreUpload(item); setShowRecent(false); }} 
                                            className="px-3 py-2 hover:bg-white/10 rounded-lg cursor-pointer transition-colors"
                                        >
                                            <p className="text-xs font-medium truncate text-white/90">{item.filename}</p>
                                            <p className="text-[10px] text-white/40 mt-0.5">{item.size_mb} MB • {new Date(item.timestamp * 1000).toLocaleDateString()}</p>
                                        </div>
                                    ))}
                                </div>
                            </>
                         )}
                     </div>
                )}
              </div>
              
              {!uploadData ? (
                <DropZone 
                  onFileSelected={handleFileSelected} 
                  isUploading={isUploading} 
                  uploadProgress={uploadProgress}
                />
              ) : (
                <div className="bg-white/5 border border-white/10 rounded-3xl p-6 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-300">
                     {/* Source Preview */}
                     <div className="mb-6 relative rounded-xl overflow-hidden bg-black aspect-video border border-white/10 shadow-lg">
                        <video src={uploadData.url ? `http://localhost:8000${uploadData.url}` : `http://localhost:8000/static-uploads/${uploadData.filename}`} controls className="w-full h-full object-contain" />
                        <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md px-2 py-1 rounded-md text-[10px] text-white/80 font-mono border border-white/5">
                            SOURCE
                        </div>
                     </div>
                     
                     <div className="flex items-center gap-4 mb-6">
                        <div className="overflow-hidden w-full">
                            <h3 className="font-medium truncate text-white/90" title={uploadData.filename}>{uploadData.filename}</h3>
                             {videoMetadata && (
                                <div className="flex items-center gap-3 text-[10px] text-white/40 mt-1 font-mono uppercase tracking-wider">
                                    <span>{videoMetadata.width}x{videoMetadata.height}</span>
                                    <span>{videoMetadata.fps.toFixed(0)} FPS</span>
                                    {videoMetadata.filesize_mb && <span>{videoMetadata.filesize_mb} MB</span>}
                                    <span>{videoMetadata.duration.toFixed(1)}s</span>
                                </div>
                            )}
                        </div>
                        <button onClick={() => {setUploadData(null); setVideoMetadata(null); refreshUploads();}} className="p-2 hover:bg-white/10 rounded-full text-white/30 hover:text-red-400 transition-colors">
                            <XCircle size={18} />
                        </button>
                    </div>

                    {/* ACTIONS TABS */}
                    <div className="space-y-6">
                        
                         {/* UNIFIED PROCESSOR */}
                         <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-2xl p-5 border border-purple-500/20">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-purple-400 mb-4 flex items-center gap-2">
                                <Settings size={12} /> Processing Options
                            </h3>
                            
                            <div className="space-y-4">
                                {/* Resolution Selector */}
                                <div className="p-3 bg-black/20 rounded-xl border border-transparent hover:border-white/5">
                                    <div className="flex items-center justify-between mb-2">
                                        <span className="text-sm font-medium text-white/80">Output Resolution</span>
                                    </div>
                                    <select 
                                        value={targetResolution}
                                        onChange={(e) => setTargetResolution(e.target.value)}
                                        className="w-full bg-white/10 text-white rounded-lg p-2 text-sm outline-none focus:ring-1 focus:ring-purple-500 border border-white/10"
                                    >
                                        <option value="original">Original Size</option>
                                        <option value="1920x1080">1080p (1920x1080)</option>
                                        <option value="1280x720">720p (1280x720)</option>
                                        <option value="854x480">480p (854x480)</option>
                                        <option value="1080x1920">Vertical 1080p (9:16)</option>
                                    </select>
                                </div>

                                {/* Vertical Toggle */}
                                <label className="flex items-center justify-between p-3 bg-black/20 rounded-xl cursor-pointer hover:bg-black/30 transition-colors group border border-transparent hover:border-white/5">
                                    <span className="text-sm font-medium text-white/80 group-hover:text-white">Vertical Format (9:16)</span>
                                    <input 
                                        type="checkbox" 
                                        checked={processVertical}
                                        onChange={(e) => setProcessVertical(e.target.checked)}
                                        className="w-5 h-5 accent-purple-500 rounded focus:ring-purple-500 bg-white/10 border-white/20"
                                    />
                                </label>
                                
                                {/* Speed Control */}
                                <div className="p-3 bg-black/20 rounded-xl border border-transparent hover:border-white/5">
                                     <div className="flex items-center justify-between mb-3">
                                         <span className="text-sm font-medium text-white/80">Playback Speed</span>
                                         <span className="text-xs font-mono text-blue-400 bg-blue-500/10 px-1.5 py-0.5 rounded">{processSpeed}x</span>
                                     </div>
                                     <input 
                                        type="range"
                                        min="0.25"
                                        max="3.0"
                                        step="0.25"
                                        value={processSpeed}
                                        onChange={(e) => setProcessSpeed(parseFloat(e.target.value))}
                                        className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-blue-500"
                                     />
                                     <div className="flex justify-between mt-2 text-[10px] text-white/30 font-mono">
                                         <span>0.25x</span>
                                         <span>1.0x</span>
                                         <span>3.0x</span>
                                     </div>
                                </div>
                                
                                <button 
                                    onClick={handleUnifiedProcess}
                                    disabled={isProcessing}
                                    className="w-full py-3 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white font-semibold rounded-xl transition-all shadow-lg shadow-purple-600/20 active:scale-95 disabled:opacity-50 disabled:cursor-wait flex items-center justify-center gap-2"
                                >
                                    {isProcessing && processVertical ? <Layers className="animate-spin" size={16} /> : <Play size={16} />}
                                    {isProcessing ? 'Processing source...' : 'Process Video'}
                                </button>
                            </div>
                         </div>
                         
                         {/* EXTRACTION TOOLS (Mini) */}
                         <div className="space-y-4">
                             <div className="grid grid-cols-2 gap-3">
                                <button
                                    onClick={handleExtractFrames}
                                    disabled={isProcessing}
                                    className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-xs font-medium text-white/60 hover:text-white transition-colors"
                                >
                                    Extract Frames
                                </button>
                                 <button
                                    onClick={handleDetectScenes}
                                    disabled={isProcessing}
                                    className="px-4 py-3 bg-white/5 hover:bg-white/10 border border-white/5 rounded-xl text-xs font-medium text-white/60 hover:text-white transition-colors"
                                >
                                    Detect Scenes
                                </button>
                             </div>
                             
                             {/* Scene Sensitivity */}
                             <div className="p-3 bg-black/20 rounded-xl border border-transparent hover:border-white/5">
                                 <div className="flex items-center justify-between mb-2">
                                     <span className="text-xs font-medium text-white/60">Scene Sensitivity</span>
                                     <span className="text-[10px] font-mono text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded">{sceneThreshold}%</span>
                                 </div>
                                 <input 
                                    type="range"
                                    min="5"
                                    max="50"
                                    step="1"
                                    value={sceneThreshold}
                                    onChange={(e) => setSceneThreshold(parseInt(e.target.value))}
                                    className="w-full h-1 bg-white/10 rounded-lg appearance-none cursor-pointer accent-purple-500"
                                 />
                             </div>
                         </div>
                    </div>
                </div>
              )}
            </section>



                {/* Session History */}
                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 backdrop-blur-xl mt-6">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white/50 mb-4 flex items-center gap-2">
                        <History size={12} /> Session History
                    </h3>
                    <div className="space-y-2 max-h-60 overflow-y-auto custom-scrollbar">
                        {historyItems.length === 0 ? (
                            <p className="text-xs text-white/20 italic">No history yet</p>
                        ) : (
                            historyItems.map((item, idx) => (
                                <div key={idx} className="flex items-center justify-between p-2 hover:bg-white/5 rounded-lg group transition-colors">
                                    <div className="flex items-center gap-3 overflow-hidden">
                                        <div className="w-1 h-1 rounded-full bg-blue-500/50" />
                                        <span className="text-xs text-white/60 truncate max-w-[150px]" title={item.filename || 'Processed Video'}>
                                            {item.filename || 'Video'}
                                        </span>
                                    </div>
                                    <span className="text-[10px] text-white/20 font-mono">
                                        {item.timestamp ? new Date(item.timestamp * 1000).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '-'}
                                    </span>
                                </div>
                            ))
                        )}
                    </div>
                </div>
          </div>

          {/* Right Column: Results Gallery */}
          <div className="lg:col-span-7">
             <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold flex items-center gap-2 text-white/90">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                    Output Gallery
                </h2>
                {/* Download All Button */}
                {(framesData || scenesData) && (
                    <button 
                        onClick={handleZipDownload}
                        className="flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-lg transition-all shadow-lg shadow-purple-500/20 active:scale-95"
                    >
                        <Download size={16} /> Export ZIP
                    </button>
                )}
             </div>

                {/* Status Indicator (Moved here) */}
                {(isProcessing || processPhase !== 'idle') && (
                  <div className="mb-6 flex flex-col gap-4 bg-black/40 rounded-xl p-5 border border-white/5 shadow-2xl backdrop-blur-sm animate-in fade-in slide-in-from-bottom-2">
                    <div className="flex items-center justify-between">
                         <div className="flex items-center gap-3">
                             {processPhase === 'completed' ? (
                                 <div className="p-2 bg-green-500/20 rounded-full text-green-400 border border-green-500/20">
                                     <CheckCircle size={18} />
                                 </div>
                             ) : processPhase === 'error' ? (
                                 <div className="p-2 bg-red-500/20 rounded-full text-red-400 border border-red-500/20">
                                     <XCircle size={18} />
                                 </div>
                             ) : (
                                 <div className="p-2 bg-purple-500/20 rounded-full text-purple-400 border border-purple-500/20">
                                     <Loader2 size={18} className="animate-spin" />
                                 </div>
                             )}
                             
                             <div>
                                 <h4 className="text-sm font-semibold text-white">
                                     {processPhase === 'uploading' && 'Uploading Source...'}
                                     {processPhase === 'analyzing' && 'Analyzing Metadata...'}
                                     {processPhase === 'processing' && 'Processing Video...'}
                                     {processPhase === 'completed' && 'Success!'}
                                     {processPhase === 'error' && 'Failed'}
                                     {processPhase === 'idle' && 'Ready'}
                                 </h4>
                                 <p className="text-xs text-white/40 font-mono">
                                     {processingStatus || (processPhase === 'uploading' ? `${uploadProgress}%` : 'Please wait...')}
                                 </p>
                             </div>
                         </div>
                         
                         {isProcessing && (
                            <button 
                                onClick={handleCancel}
                                className="px-3 py-1.5 bg-white/5 hover:bg-red-500/10 text-white/40 hover:text-red-400 text-xs rounded-lg border border-white/5 hover:border-red-500/20 transition-colors"
                            >
                                Cancel
                            </button>
                         )}
                    </div>
                    
                    {/* Progress Bar */}
                    {(processPhase === 'uploading' || processPhase === 'processing') && (
                        <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                            <div 
                                className={`h-full transition-all duration-300 ${processPhase === 'uploading' ? 'bg-blue-500' : 'bg-purple-500 animate-pulse'}`}
                                style={{ width: processPhase === 'uploading' ? `${uploadProgress}%` : '100%' }}
                            />
                        </div>
                    )}
                  </div>
                )}


             {/* Creative Output Player */}
             {(generatedVideoUrl) && (
                 <div className="mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
                    <div className="bg-black/40 border border-white/10 rounded-2xl p-4">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="font-medium text-white/80">Generated Auto-Edit</h3>
                            <a 
                                href={`http://localhost:8000/download?file=${generatedVideoUrl.replace('http://localhost:8000/static/', '').replace('/static/', '')}`} 
                                className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1"
                            >
                                <Download size={12} /> Download Video
                            </a>
                        </div>
                        <video 
                            ref={videoRef}
                            src={generatedVideoUrl} 
                            controls 
                            className="w-full rounded-lg shadow-2xl bg-black aspect-video object-contain max-h-[400px]" 
                        />
                    </div>
                 </div>
             )}

             {/* TABS HEADER */}
             <div className="flex items-center gap-4 mb-4 border-b border-white/10">
                 {framesData && (
                     <button 
                        onClick={() => setActiveTab('frames')}
                        className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === 'frames' ? 'text-white' : 'text-white/40 hover:text-white/60'}`}
                     >
                         Extracted Frames ({framesData.count})
                         {activeTab === 'frames' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-purple-500 rounded-t-full" />}
                     </button>
                 )}
                 {scenesData && (
                     <button 
                        onClick={() => setActiveTab('scenes')}
                        className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === 'scenes' ? 'text-white' : 'text-white/40 hover:text-white/60'}`}
                     >
                         Detected Scenes ({scenesData.count})
                         {activeTab === 'scenes' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-t-full" />}
                     </button>
                 )}
                 {processedVideos.length > 0 && (
                     <button 
                        onClick={() => setActiveTab('videos')}
                        className={`pb-3 text-sm font-medium transition-colors relative ${activeTab === 'videos' ? 'text-white' : 'text-white/40 hover:text-white/60'}`}
                     >
                         Processed Videos ({processedVideos.length})
                         {activeTab === 'videos' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-green-500 rounded-t-full" />}
                     </button>
                 )}
             </div>

             {/* Generated Videos Tab Content */}
             {activeTab === 'videos' && (
                 <div className="space-y-6 animate-in fade-in slide-in-from-top-4 duration-500">
                    {processedVideos.map((vid, idx) => (
                        <div key={idx} className="bg-black/40 border border-white/10 rounded-2xl p-4">
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    <h3 className="font-medium text-white/80">{vid.title}</h3>
                                    {vid.speed && vid.speed !== 1.0 && (
                                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-500/20 text-purple-400 border border-purple-500/20">
                                            {vid.speed}x
                                        </span>
                                    )}
                                </div>
                                <a 
                                    href={`http://localhost:8000/download?file=${vid.path.split('/').pop()}`}
                                    className="text-xs text-green-400 hover:text-green-300 flex items-center gap-1 bg-green-500/10 px-3 py-1.5 rounded-lg border border-green-500/20"
                                >
                                    <Download size={12} /> Download Video
                                </a>
                            </div>
                            <video 
                                src={vid.url} 
                                controls 
                                className="w-full rounded-lg shadow-2xl bg-black aspect-video object-contain max-h-[400px]" 
                            />
                        </div>
                    ))}
                 </div>
             )}

             {/* Summary Table (Dynamic based on Tab) */}
             {activeTab === 'frames' && framesData && (
                 <SummaryTable 
                    type="frames" 
                    count={framesData.count} 
                    resolution={targetResolution === 'original' && videoMetadata ? `${videoMetadata.width}x${videoMetadata.height}` : targetResolution} 
                    metadata={videoMetadata || undefined}
                 />
             )}
              {activeTab === 'scenes' && scenesData && (
                  <SummaryTable 
                     type="scenes" 
                     count={scenesData.count} 
                     resolution={targetResolution === 'original' && videoMetadata ? `${videoMetadata.width}x${videoMetadata.height}` : targetResolution} 
                     metadata={videoMetadata || undefined}
                  />
              )}
             
             <div className="min-h-[500px] flex flex-col border border-white/10 rounded-3xl bg-black/20 backdrop-blur-md p-6">
                {!framesData && !scenesData ? (
                  <div className="flex-1 flex flex-col items-center justify-center text-white/20 gap-4">
                    <div className="p-6 rounded-full bg-white/5 border border-white/5">
                      <ImageIcon size={48} strokeWidth={1} />
                    </div>
                    <p className="font-light">Process video to see results here</p>
                  </div>
                ) : (
                  <div className="space-y-8">
                     {/* Frames Section */}
                     {activeTab === 'frames' && framesData && framesData.frames.length > 0 && (
                        <div className="animate-in fade-in duration-500">
                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                            {framesData.frames.map((path, i) => (
                              <div 
                                key={i} 
                                onClick={() => openImage(path, `Frame ${i}`)}
                                className="aspect-video relative rounded-lg overflow-hidden border border-white/10 group cursor-pointer hover:border-purple-500/50 transition-colors"
                              >
                                <img src={getImageUrl(path)} alt={`Frame ${i}`} className="object-cover w-full h-full group-hover:scale-110 transition-transform duration-500" loading="lazy" />
                              </div>
                            ))}
                          </div>
                        </div>
                     )}

                     {/* Scenes Section */}
                     {activeTab === 'scenes' && scenesData && scenesData.scenes.length > 0 && (
                        <div className="animate-in fade-in duration-500">
                          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
                            {scenesData.scenes.map((path, i) => (
                              <div 
                                key={i} 
                                onClick={() => openImage(path, `Scene ${i}`)}
                                className="aspect-video relative rounded-lg overflow-hidden border border-white/10 group cursor-pointer hover:border-blue-500/50 transition-colors"
                              >
                                <img src={getImageUrl(path)} alt={`Scene ${i}`} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />
                                <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/60 backdrop-blur rounded text-[10px] font-mono text-white/90 opacity-0 group-hover:opacity-100 transition-opacity">
                                    SCN {i + 1}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                     )}
                  </div>
                )}
             </div>
          </div>
        </div>

          <ImageModal 
            isOpen={modalOpen} 
            onClose={() => setModalOpen(false)} 
            imageUrl={selectedImage?.url || ''} 
            title={selectedImage?.title}
          />
        </>
      )}
    </div>
    <Toaster richColors position="top-right" />
  </div>
  );
}

export default App;
