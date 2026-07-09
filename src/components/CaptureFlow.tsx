import { useEffect, useRef, useState, useCallback } from 'react';
import { useCamera } from '../hooks/useCamera';
import { initFaceLandmarker, decomposeHeadPose } from '../lib/faceLandmarker';
import { SHOTS } from '../lib/validators';
import type { FaceLandmarker } from '@mediapipe/tasks-vision';

interface Capture {
  shotId: string;
  label: string;
  dataUrl: string;
}

const HOLD_MS = 600; // frame must stay valid this long before auto-capture

export default function CaptureFlow() {
  const { videoRef, ready, error } = useCamera();
  const [stepIndex, setStepIndex] = useState(0);
  const [hint, setHint] = useState('Loading…');
  const [isValid, setIsValid] = useState(false);
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [modelReady, setModelReady] = useState(false);

  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const validSinceRef = useRef<number | null>(null);
  const rafRef = useRef<number>(0);
  const doneRef = useRef(false);
  const stepIndexRef = useRef(0);

  // Keep a ref of stepIndex so the long-lived rAF loop always reads the latest.
  useEffect(() => {
    stepIndexRef.current = stepIndex;
  }, [stepIndex]);

  const currentShot = SHOTS[stepIndex];

  const grabFrame = useCallback((): string => {
    const video = videoRef.current!;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d')!;
    // Un-mirror so the saved image matches reality.
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL('image/jpeg', 0.92);
  }, [videoRef]);

  const advance = useCallback((dataUrl: string) => {
    const idx = stepIndexRef.current;
    const shot = SHOTS[idx];
    setCaptures((prev) => [...prev, { shotId: shot.id, label: shot.label, dataUrl }]);
    validSinceRef.current = null;
    if (idx + 1 < SHOTS.length) {
      setStepIndex(idx + 1);
    } else {
      doneRef.current = true;
    }
  }, []);

  // Init model once.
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

  // Detection loop — starts once, reads latest step via ref.
  useEffect(() => {
    if (!ready || !modelReady) return;

    const loop = () => {
      const video = videoRef.current;
      const lm = landmarkerRef.current;

      if (doneRef.current || !video || !lm) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      // Don't run detection until the video actually has pixels.
      if (video.readyState < 2 || video.videoWidth === 0) {
        rafRef.current = requestAnimationFrame(loop);
        return;
      }

      const res = lm.detectForVideo(video, performance.now());

      // TEMP DEBUG — remove once working
      console.log(
        'faces:', res.faceLandmarks?.length,
        '| blendshapes:', res.faceBlendshapes?.length,
        '| matrix:', res.facialTransformationMatrixes?.length
      );

      if (!res.faceLandmarks?.length) {
        setIsValid(false);
        setHint('Center your face in the frame');
        validSinceRef.current = null;
      } else if (!res.faceBlendshapes?.length || !res.facialTransformationMatrixes?.length) {
        // Face tracked but no blendshapes/matrix → options/version mismatch.
        setIsValid(false);
        setHint('Detection starting…');
        validSinceRef.current = null;
        console.warn('Face found but blendshapes/matrix missing — check tasks-vision version vs WASM URL.');
      } else {
        const pose = decomposeHeadPose(res.facialTransformationMatrixes[0].data);
        const bs = res.faceBlendshapes[0].categories;

        // TEMP DEBUG — remove once working
        const smileL = bs.find((c) => c.categoryName === 'mouthSmileLeft')?.score ?? 0;
        const jawOpen = bs.find((c) => c.categoryName === 'jawOpen')?.score ?? 0;
        console.log(
          'yaw:', pose.yaw.toFixed(1),
          'pitch:', pose.pitch.toFixed(1),
          'smileL:', smileL.toFixed(2),
          'jawOpen:', jawOpen.toFixed(2)
        );

        const result = SHOTS[stepIndexRef.current].validate(pose, bs);
        setHint(result.hint);
        setIsValid(result.ok);

        if (result.ok) {
          if (validSinceRef.current === null) {
            validSinceRef.current = performance.now();
          } else if (performance.now() - validSinceRef.current >= HOLD_MS) {
            advance(grabFrame());
          }
        } else {
          validSinceRef.current = null;
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [ready, modelReady, advance, grabFrame, videoRef]);

  if (error) return <div className="error">Camera error: {error}</div>;

  const allDone = captures.length === SHOTS.length;

  return (
    <div className="capture">
      {!allDone ? (
        <>
          <div className="videoWrap">
            <video ref={videoRef} playsInline muted className="video" />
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
              </figure>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
