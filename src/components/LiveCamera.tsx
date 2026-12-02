import { useEffect, useRef, useState } from 'react';
import { fromSource, type Prepared } from '../lib/image';
import { BoltIcon, CloseIcon } from './Icons';

interface Props {
  onCapture: (p: Prepared) => void;
  onClose: () => void;
  onUseFilePicker: () => void;
}

export function LiveCamera({ onCapture, onClose, onUseFilePicker }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [torchAvailable, setTorchAvailable] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);

  // Start the camera once; stop every track when this screen closes.
  useEffect(() => {
    let cancelled = false;
    let s: MediaStream | null = null;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser can\'t open the camera here. Use "Choose photo" instead.');
        return;
      }
      try {
        s = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) { s.getTracks().forEach((t) => t.stop()); return; }
        setStream(s);
        const track = s.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as MediaTrackCapabilities & { torch?: boolean };
        setTorchAvailable(!!caps.torch);
      } catch (e) {
        const name = (e as DOMException)?.name;
        setError(name === 'NotAllowedError'
          ? 'Camera permission was blocked. Allow it in your browser settings, or choose a photo instead.'
          : name === 'NotFoundError' ? 'No camera found on this device.' : 'The camera couldn\'t start.');
      }
    })();
    return () => { cancelled = true; s?.getTracks().forEach((t) => t.stop()); };
  }, []);

  // Attach the stream after the <video> exists (the bug in the old version).
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !stream) return;
    v.srcObject = stream;
    v.play().catch(() => undefined);
  }, [stream]);

  const toggleTorch = async () => {
    const track = stream?.getVideoTracks()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as MediaTrackConstraintSet] });
      setTorchOn(!torchOn);
    } catch { setTorchAvailable(false); }
  };

  const capture = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth || busy) return;
    setBusy(true);
    try {
      onCapture(await fromSource(v, v.videoWidth, v.videoHeight));
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col" role="dialog" aria-label="Camera">
      <div className="safe-top absolute top-0 inset-x-0 z-10 flex justify-between p-3">
        <button onClick={onClose} className="btn bg-black/60 text-white !min-h-[48px] !px-3" aria-label="Close camera"><CloseIcon /></button>
        {torchAvailable && (
          <button onClick={toggleTorch} className={`btn !min-h-[48px] !px-3 ${torchOn ? 'bg-gold-400 text-ink-950' : 'bg-black/60 text-white'}`} aria-label="Flashlight" aria-pressed={torchOn}>
            <BoltIcon />
          </button>
        )}
      </div>

      <div className="flex-1 relative overflow-hidden">
        {error ? (
          <div className="h-full flex flex-col items-center justify-center gap-4 p-6 text-center">
            <p className="text-lg">{error}</p>
            <button className="btn-gold" onClick={onUseFilePicker}>Choose photo</button>
          </div>
        ) : (
          <>
            {/* object-contain: what you see is exactly what gets captured */}
            <video ref={videoRef} autoPlay playsInline muted onLoadedMetadata={() => setReady(true)} className="absolute inset-0 w-full h-full object-contain" />
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="w-3/5 aspect-square border-2 border-white/50 rounded-2xl" />
            </div>
            <p className="absolute bottom-3 inset-x-0 text-center text-sm text-white/80">Fill the box with a fresh, broken face. Hold steady.</p>
          </>
        )}
      </div>

      {!error && (
        <div className="safe-bottom bg-black flex items-center justify-center py-5">
          <button onClick={capture} disabled={!ready || busy} aria-label="Take photo"
            className="w-20 h-20 rounded-full border-4 border-white flex items-center justify-center disabled:opacity-40 active:scale-95">
            <span className="w-16 h-16 rounded-full bg-white" />
          </button>
        </div>
      )}
    </div>
  );
}
