import { useEffect, useRef, useState, useCallback } from 'react';
import { useCamera } from '../hooks/useCamera';
import { initFaceLandmarker, decomposeHeadPose } from '../lib/faceLandmarker';
import { SHOTS } from '../lib/validators';
import PoseGuide from './PoseGuide';
import { uploadCaptures } from '../lib/uploadCaptures';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';

interface Capture {
  shotId: string;
  label: string;
  dataUrl: string;
  blob: Blob;
}

const HOLD_MS = 600;
const UPLOAD_ENDPOINT = import.meta.env.VITE_UPLOAD_ENDPOINT as string;

export default function CaptureFlow() {
  const { videoRef, ready, error } = useCamera();
  const [stepIndex, setStepIndex] = useState(0);
  const [hint, setHint] = useState('Loading…');
  const [isValid, setIsValid] = useState(false);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [modelReady, setModelReady] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const validSinceRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const doneRef = useRef(false);
  const stepIndexRef = useRef(0);
  const capturingRef = useRef(false); // guard against double-capture during async grab

  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  const currentShot = SHOTS[stepIndex];

  const grabFrame = useCallback((): Promise<{ dataUrl: string; blob: Blob }> => {
    const video = videoRef.current!;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve({ dataUrl, blob: blob! }), 'image/jpeg', 0.92);
    });
  }, [videoRef]);

  const advance = useCallback(async () => {
    if (capturingRef.current) return;
    capturingRef.current = true;

    const idx = stepIndexRef.current;
    const shot = SHOTS[idx];
    const { dataUrl, blob } = await grabFrame();

    setCaptures((prev) => [...prev, { shotId: shot.id, label: shot.label, dataUrl, blob }]);
    validSinceRef.current = null;

    if (idx + 1 < SHOTS.length) setStepIndex(idx + 1);
    else doneRef.current = true;

    capturingRef.current = false;
  }, [grabFrame]);

  useEffect(() => {
    initFaceLandmarker()
      .then((lm) => {
        landmarkerRef.current = lm;
        setModelReady(true);
        setHint('Center your face in the frame');
      })
      .catch((e) => {
        console.error('Model init failed:', e);
        setHint('Failed to load model');
      });
  }, []);

  useEffect(() => {
    if (!ready || !modelReady) return;

    const loop = () => {
      const video = videoRef.current;
      const lm = landmarkerRef.current;

      if (doneRef.current || !video || !lm) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }
      if (video.readyState < 2 || video.videoWidth === 0) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const res = lm.detectForVideo(video, performance.now());

      if (!res.faceLandmarks?.length) {
        setIsValid(false);
        setHint('Center your face in the frame');
        validSinceRef.current = null;
      } else if (!res.faceBlendshapes?.length || !res.facialTransformationMatrixes?.length) {
        setIsValid(false);
        setHint('Detection starting…');
        validSinceRef.current = null;
      } else {
        const pose = decomposeHeadPose(res.facialTransformationMatrixes[0].data);
        const bs = res.faceBlendshapes[0].categories;
        const result = SHOTS[stepIndexRef.current].validate(pose, bs);
        setHint(result.hint);
        setIsValid(result.ok);

        if (result.ok) {
          if (validSinceRef.current === null) {
            validSinceRef.current = performance.now();
          } else if (performance.now() - validSinceRef.current >= HOLD_MS) {
            advance();
          }
        } else {
          validSinceRef.current = null;
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [ready, modelReady, advance, videoRef]);

  const handleSubmit = async () => {
    setUploading(true);
    setUploadMsg(null);
    try {
      const res = await uploadCaptures(
        captures.map((c) => ({ shotId: c.shotId, blob: c.blob })),
        UPLOAD_ENDPOINT
        // pass an auth token here if your endpoint needs one
      );
      setUploadMsg(res.ok ? 'Sent successfully ✅' : `Upload failed (${res.status})`);
    } catch (e) {
      setUploadMsg(`Error: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  };

  const retake = (shotId: string) => {
    // remove that capture and jump back to its step
    const idx = SHOTS.findIndex((s) => s.id === shotId);
    setCaptures((prev) => prev.filter((c) => c.shotId !== shotId));
    doneRef.current = false;
    setStepIndex(idx);
    setUploadMsg(null);
  };

  if (error) return <div className="error">Camera error: {error}</div>;

  const allDone = captures.length === SHOTS.length;

  return (
    <div className="capture">
      {!allDone ? (
        <>
          <div className="videoWrap">
            <video ref={videoRef} playsInline muted className="video" />
            {/* pose guide overlay */}
            <PoseGuide pose={currentShot.pose} ok={isValid} />
            <div className={`ring ${isValid ? 'ring--ok' : ''}`} />
          </div>

          <div className="progress">
            {SHOTS.map((s, i) => (
              <span
                key={s.id}
                className={`dot ${i < captures.length ? 'dot--done' : ''} ${
                  i === stepIndex ? 'dot--active' : ''
                }`}
              />
            ))}
          </div>

          <h2>{currentShot.label}</h2>
          <p className="instruction">{currentShot.instruction}</p>
          <p className={`hint ${isValid ? 'hint--ok' : ''}`}>{hint}</p>
        </>
      ) : (
        <div className="results">
          <h2>All shots captured ✅</h2>
          <div className="grid">
            {captures.map((c) => (
              <figure key={c.shotId}>
                <img src={c.dataUrl} alt={c.label} />
                <figcaption>{c.label}</figcaption>
                <button className="retake" onClick={() => retake(c.shotId)}>
                  Retake
                </button>
              </figure>
            ))}
          </div>

          <button className="submit" onClick={handleSubmit} disabled={uploading}>
            {uploading ? 'Sending…' : 'Submit all photos'}
          </button>
          {uploadMsg && <p className={`hint ${uploadMsg.includes('✅') ? 'hint--ok' : ''}`}>{uploadMsg}</p>}
        </div>
      )}
    </div>
  );
}
