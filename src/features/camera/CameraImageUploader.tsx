import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  RefreshCw,
  RotateCcw,
  Trash2,
  Upload,
  X,
  AlertCircle,
} from 'lucide-react';
import { useReLoop } from '../../context/ReLoopContext';
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_RAW_IMAGE_BYTES,
  deletePersistedImage,
  processAndStripImageExif,
  uploadPersistedImage,
  type UploadController,
} from '../../lib/storage';

export interface UploadedPhotoItem {
  id: string;
  previewUrl: string;
  storagePath?: string;
  downloadUrl: string;
  status: 'uploading' | 'uploaded' | 'demo_local' | 'failed';
  progress: number;
  error?: string;
  rawFile?: Blob;
}

interface CameraImageUploaderProps {
  scope: 'listings' | 'collections';
  entityId: string;
  photos: UploadedPhotoItem[];
  onChange: React.Dispatch<React.SetStateAction<UploadedPhotoItem[]>>;
  maxPhotos?: number;
}

function isTouchMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /android|iphone|ipad|ipod/i.test(navigator.userAgent);
}

export const CameraImageUploader: React.FC<CameraImageUploaderProps> = ({
  scope,
  entityId,
  photos,
  onChange,
  maxPhotos = 5,
}) => {
  const { t, demoMode, firebaseUser } = useReLoop();
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>('');
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [capturedPreviewUrl, setCapturedPreviewUrl] = useState<string | null>(null);
  const [capturedBlob, setCapturedBlob] = useState<Blob | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controllersRef = useRef<Map<string, UploadController>>(new Map());
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCameraInputRef = useRef<HTMLInputElement | null>(null);

  const stopAllTracks = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllTracks();
      controllersRef.current.forEach((ctrl) => ctrl.cancel());
      controllersRef.current.clear();
    };
  }, [stopAllTracks]);

  const startCameraStream = useCallback(
    async (overrideDeviceId?: string, overrideFacing?: 'environment' | 'user') => {
      setCameraError(null);
      stopAllTracks();

      if (typeof window !== 'undefined' && !window.isSecureContext) {
        setCameraError('Live camera requires an HTTPS connection or localhost.');
        return;
      }

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(t.camera.noCameraTitle);
        return;
      }

      const mobile = isTouchMobileDevice();
      const targetFacing = overrideFacing ?? facingMode;
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: overrideDeviceId
          ? { deviceId: { exact: overrideDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : mobile
          ? { facingMode: { ideal: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
      };

      try {
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const videoInputs = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(videoInputs);
        const activeTrack = stream.getVideoTracks()[0];
        const activeSettings = activeTrack?.getSettings();
        if (activeSettings?.deviceId) {
          setSelectedDeviceId(activeSettings.deviceId);
        }
      } catch (err) {
        const name =
          typeof err === 'object' && err !== null && 'name' in err
            ? String((err as { name: unknown }).name)
            : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCameraError(
            `${t.camera.deniedTitle}. Enable camera access in browser settings or use Upload Files.`
          );
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCameraError(`${t.camera.noCameraTitle}. Use Upload Files to attach photos.`);
        } else if (name === 'NotReadableError') {
          setCameraError('Camera is currently in use by another application.');
        } else {
          setCameraError('Unable to access camera hardware. Use Upload Files as fallback.');
        }
      }
    },
    [facingMode, stopAllTracks, t.camera.deniedTitle, t.camera.noCameraTitle]
  );

  const openCamera = () => {
    setCapturedBlob(null);
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl(null);
    }
    setCameraOpen(true);
    void startCameraStream();
  };

  const closeCamera = useCallback(() => {
    stopAllTracks();
    setCameraOpen(false);
    setCameraError(null);
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl(null);
    }
    setCapturedBlob(null);
  }, [capturedPreviewUrl, stopAllTracks]);

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.9)
    );
    if (!blob) return;

    stopAllTracks();
    const preview = URL.createObjectURL(blob);
    setCapturedBlob(blob);
    setCapturedPreviewUrl(preview);
  };

  const handleRetake = () => {
    if (capturedPreviewUrl) {
      URL.revokeObjectURL(capturedPreviewUrl);
      setCapturedPreviewUrl(null);
    }
    setCapturedBlob(null);
    void startCameraStream(selectedDeviceId || undefined, facingMode);
  };

  const processAndAddFile = useCallback(
    async (rawFile: Blob) => {
      if (!ALLOWED_IMAGE_MIME_TYPES.has(rawFile.type)) {
        const id = `err-${Date.now()}`;
        onChange((prev) => [
          ...prev,
          {
            id,
            previewUrl: '',
            downloadUrl: '',
            status: 'failed',
            progress: 0,
            error: `Unsupported format "${rawFile.type || 'unknown'}". Use JPEG, PNG, or WebP.`,
          },
        ]);
        return;
      }
      if (rawFile.size > MAX_RAW_IMAGE_BYTES) {
        const id = `err-${Date.now()}`;
        onChange((prev) => [
          ...prev,
          {
            id,
            previewUrl: '',
            downloadUrl: '',
            status: 'failed',
            progress: 0,
            error: 'Image exceeds 10 MB limit.',
          },
        ]);
        return;
      }

      const itemId = `img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

      try {
        const sanitized = await processAndStripImageExif(rawFile);
        const localUrl = URL.createObjectURL(sanitized.blob);

        // In Public Demo Mode (unauthenticated), keep explicitly labeled session-local demo attachment
        // and never falsely report a cloud object-storage upload.
        if (demoMode || !firebaseUser) {
          onChange((prev) => [
            ...prev.slice(0, maxPhotos - 1),
            {
              id: itemId,
              previewUrl: localUrl,
              downloadUrl: localUrl,
              status: 'demo_local',
              progress: 100,
              rawFile: sanitized.blob,
            },
          ]);
          return;
        }

        // Live Authenticated Mode: genuine Firebase Storage persistent upload
        onChange((prev) => [
          ...prev.slice(0, maxPhotos - 1),
          {
            id: itemId,
            previewUrl: localUrl,
            downloadUrl: '',
            status: 'uploading',
            progress: 5,
            rawFile: sanitized.blob,
          },
        ]);

        const controller = uploadPersistedImage({
          file: sanitized.blob,
          scope,
          entityId,
          onProgress: (percent) => {
            onChange((prev) =>
              prev.map((p) => (p.id === itemId ? { ...p, progress: percent } : p))
            );
          },
        });
        controllersRef.current.set(itemId, controller);

        try {
          const uploaded = await controller.promise;
          onChange((prev) =>
            prev.map((p) =>
              p.id === itemId
                ? {
                    ...p,
                    storagePath: uploaded.storagePath,
                    downloadUrl: uploaded.downloadUrl,
                    status: 'uploaded',
                    progress: 100,
                  }
                : p
            )
          );
        } catch (uploadErr) {
          onChange((prev) =>
            prev.map((p) =>
              p.id === itemId
                ? {
                    ...p,
                    status: 'failed',
                    error: uploadErr instanceof Error ? uploadErr.message : 'Upload failed.',
                  }
                : p
            )
          );
        } finally {
          controllersRef.current.delete(itemId);
        }
      } catch (err) {
        onChange((prev) => [
          ...prev,
          {
            id: itemId,
            previewUrl: '',
            downloadUrl: '',
            status: 'failed',
            progress: 0,
            error: err instanceof Error ? err.message : 'Unable to process image.',
          },
        ]);
      }
    },
    [demoMode, entityId, firebaseUser, maxPhotos, onChange, scope]
  );

  const confirmCapturedPhoto = async () => {
    if (!capturedBlob) return;
    const blob = capturedBlob;
    closeCamera();
    await processAndAddFile(blob);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList) return;
    const remaining = Math.max(0, maxPhotos - photos.length);
    const slice = Array.from(fileList).slice(0, remaining);
    for (const file of slice) {
      await processAndAddFile(file);
    }
  };

  const handleRemovePhoto = async (item: UploadedPhotoItem) => {
    controllersRef.current.get(item.id)?.cancel();
    controllersRef.current.delete(item.id);
    if (item.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(item.previewUrl);
    }
    if (item.storagePath) {
      try {
        await deletePersistedImage(item.storagePath);
      } catch {
        // Ignore remote deletion error if object wasn't written
      }
    }
    onChange((prev) => prev.filter((p) => p.id !== item.id));
  };

  const handleRetryPhoto = async (item: UploadedPhotoItem) => {
    if (!item.rawFile) return;
    const file = item.rawFile;
    onChange((prev) => prev.filter((p) => p.id !== item.id));
    await processAndAddFile(file);
  };

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          void handleFilesSelected(e.dataTransfer.files);
        }}
        className={`rounded-xl border border-dashed p-5 transition-colors ${
          dragOver
            ? 'border-[#287A50] bg-[#CDE89A]/20'
            : 'border-[#242D28]/25 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[#163D2B]">
              Photos ({photos.length}/{maxPhotos})
            </p>
            <p className="text-xs text-[#55615A]">{t.camera.exifNotice}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openCamera}
              disabled={photos.length >= maxPhotos}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50] disabled:opacity-50 transition-colors"
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>{t.camera.openCamera}</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={photos.length >= maxPhotos}
              className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#242D28]/20 bg-[#F7F6EF] text-[#163D2B] text-sm font-medium hover:bg-[#EFECE1] disabled:opacity-50 transition-colors"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>{t.camera.uploadFiles}</span>
            </button>
          </div>
        </div>

        <p className="mt-3 text-xs text-[#55615A]">{t.camera.dropHint}</p>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
        <input
          ref={nativeCameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFilesSelected(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      {/* Live Camera Modal */}
      {cameraOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Live camera capture"
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-xl bg-[#F7F6EF] rounded-2xl overflow-hidden border border-[#242D28]/20">
            <div className="px-5 py-3.5 border-b border-[#242D28]/10 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-[#163D2B]">
                Live Camera Capture
              </h3>
              <button
                type="button"
                onClick={closeCamera}
                aria-label={t.camera.closeCamera}
                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#242D28] hover:bg-[#EFECE1]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {cameraError ? (
                <div className="p-5 rounded-xl bg-white border border-[#242D28]/15 space-y-3">
                  <div className="flex items-start gap-2.5 text-[#163D2B]">
                    <AlertCircle className="w-5 h-5 shrink-0 text-[#92785C] mt-0.5" />
                    <p className="text-sm leading-relaxed">{cameraError}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        closeCamera();
                        fileInputRef.current?.click();
                      }}
                      className="px-4 py-2 rounded-lg bg-[#163D2B] text-white text-sm font-medium"
                    >
                      {t.camera.uploadFiles}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeCamera();
                        nativeCameraInputRef.current?.click();
                      }}
                      className="px-4 py-2 rounded-lg border border-[#242D28]/20 text-sm font-medium"
                    >
                      Device Camera Picker
                    </button>
                  </div>
                </div>
              ) : capturedPreviewUrl ? (
                <div className="space-y-4">
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-black">
                    <img
                      src={capturedPreviewUrl}
                      alt="Captured preview"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={handleRetake}
                      className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#242D28]/20 text-sm font-medium text-[#242D28]"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>{t.camera.retake}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void confirmCapturedPhoto()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#287A50] text-white text-sm font-medium"
                    >
                      <Check className="w-4 h-4" />
                      <span>Use Photo</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#163D2B] relative">
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      autoPlay
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {devices.length > 1 ? (
                      <div className="flex items-center gap-2">
                        <label htmlFor="camera-device-select" className="sr-only">
                          Select Camera
                        </label>
                        <select
                          id="camera-device-select"
                          value={selectedDeviceId}
                          onChange={(e) => {
                            setSelectedDeviceId(e.target.value);
                            void startCameraStream(e.target.value);
                          }}
                          className="bg-white border border-[#242D28]/20 rounded-lg px-2.5 py-2 text-xs text-[#242D28] max-w-[200px]"
                        >
                          {devices.map((d, idx) => (
                            <option key={d.deviceId || idx} value={d.deviceId}>
                              {d.label || `Camera ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            const nextFacing = facingMode === 'environment' ? 'user' : 'environment';
                            setFacingMode(nextFacing);
                            void startCameraStream(undefined, nextFacing);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#242D28]/20 text-xs font-medium bg-white"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>{t.camera.switchCamera}</span>
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-[#55615A]">
                        Live preview active · Tracks stop immediately on close
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => void handleCaptureFrame()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#163D2B] text-[#F7F6EF] text-sm font-medium hover:bg-[#287A50]"
                    >
                      <Camera className="w-4 h-4" />
                      <span>{t.camera.capture}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Uploaded / Preview Grid */}
      {photos.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {photos.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[#242D28]/15 bg-white overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-[#EFECE1] relative">
                {item.previewUrl ? (
                  <img
                    src={item.previewUrl}
                    alt="Uploaded item"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs text-[#55615A]">
                    Preview unavailable
                  </div>
                )}
              </div>

              <div className="p-2.5 space-y-1.5 text-xs">
                {item.status === 'uploading' && (
                  <div className="space-y-1">
                    <div className="flex justify-between text-[#55615A] tabular-nums">
                      <span>Uploading...</span>
                      <span>{item.progress}%</span>
                    </div>
                    <div className="h-1.5 bg-[#EFECE1] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#287A50] transition-all"
                        style={{ width: `${item.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {item.status === 'uploaded' && (
                  <p className="text-[#287A50] font-medium">Persisted to cloud storage</p>
                )}

                {item.status === 'demo_local' && (
                  <p className="text-[#92785C] font-medium">
                    Demo preview only (sign in for cloud upload)
                  </p>
                )}

                {item.status === 'failed' && (
                  <div className="space-y-1">
                    <p className="text-red-700 leading-snug">{item.error || 'Upload failed'}</p>
                    {item.rawFile && (
                      <button
                        type="button"
                        onClick={() => void handleRetryPhoto(item)}
                        className="text-[#163D2B] underline font-medium"
                      >
                        Retry Upload
                      </button>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleRemovePhoto(item)}
                  aria-label="Remove photo"
                  className="inline-flex items-center gap-1 text-[#55615A] hover:text-red-700 pt-1"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
