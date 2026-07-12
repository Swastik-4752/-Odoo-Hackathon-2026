import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, CameraOff, Search, Loader2 } from 'lucide-react';
import jsQR from 'jsqr';
import api, { errMsg } from '../utils/axiosInstance';
import PageWrapper from '../components/layout/PageWrapper';
import Banner from '../components/ui/Banner';

// Real camera-based QR scanning: reads live video frames, decodes with jsQR,
// then resolves the code against the backend (qrCode / assetTag / serialNumber).
export default function ScanQR() {
  const navigate = useNavigate();
  const videoRef = useRef(null);
  const canvasRef = useRef(document.createElement('canvas'));
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [error, setError] = useState('');
  const [scanning, setScanning] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [looking, setLooking] = useState(false);

  const stop = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  };

  const resolveCode = async (code) => {
    if (looking) return;
    setLooking(true);
    setError('');
    try {
      const res = await api.get(`/assets/lookup/${encodeURIComponent(code)}`);
      stop();
      navigate(`/assets/${res.data.data.id}`);
    } catch (e) {
      setError(errMsg(e));
      setLooking(false); // let scanning continue so they can retry
    }
  };

  const tick = () => {
    const video = videoRef.current;
    if (video && video.readyState === video.HAVE_ENOUGH_DATA) {
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const code = jsQR(imageData.data, imageData.width, imageData.height);
      if (code?.data) {
        resolveCode(code.data);
        return; // pause scanning while we resolve
      }
    }
    rafRef.current = requestAnimationFrame(tick);
  };

  const start = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();
      setScanning(true);
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      setError('Could not access the camera. Check browser permissions, or use manual entry below.');
    }
  };

  useEffect(() => () => stop(), []); // eslint-disable-line

  const submitManual = (e) => {
    e.preventDefault();
    if (manualCode.trim()) resolveCode(manualCode.trim());
  };

  return (
    <PageWrapper title="Scan Asset QR Code" subtitle="Point the camera at an asset's QR sticker to jump straight to its record">
      {error && <div className="mb-4"><Banner type="error" onClose={() => setError('')}>{error}</Banner></div>}

      <div className="card p-6 max-w-lg mx-auto text-center">
        <div className="relative bg-black rounded-lg overflow-hidden aspect-square mb-4">
          <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
          {!scanning && (
            <div className="absolute inset-0 flex items-center justify-center text-gray-400 text-sm">
              Camera preview will appear here
            </div>
          )}
          {looking && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-sm">
              Looking up asset…
            </div>
          )}
        </div>

        {!scanning ? (
          <button className="btn-primary w-full flex items-center justify-center gap-2" onClick={start}>
            <Camera size={16} /> Start Camera
          </button>
        ) : (
          <button className="btn-secondary w-full flex items-center justify-center gap-2" onClick={stop}>
            <CameraOff size={16} /> Stop Camera
          </button>
        )}

        <div className="mt-6 pt-5 border-t border-gray-200">
          <p className="text-xs text-gray-400 mb-2">No camera? Enter the code printed under the QR (e.g. QR-AF-0001) manually:</p>
          <form onSubmit={submitManual} className="flex gap-2">
            <input className="input" value={manualCode} onChange={(e) => setManualCode(e.target.value)} placeholder="QR-AF-0001" />
            <button className="btn-secondary flex items-center gap-1.5" disabled={!manualCode.trim() || looking}>
              {looking ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Find
            </button>
          </form>
        </div>
      </div>
    </PageWrapper>
  );
}
