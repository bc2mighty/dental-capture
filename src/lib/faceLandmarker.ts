import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';

let landmarker: FaceLandmarker | null = null;

export async function initFaceLandmarker(): Promise<FaceLandmarker> {
  if (landmarker) return landmarker;

  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );

  landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
    numFaces: 1,
  });

  return landmarker;
}

export interface HeadPose {
  yaw: number;
  pitch: number;
  roll: number;
}

// Decompose MediaPipe's 4x4 transform matrix into yaw/pitch/roll degrees.
// NOTE: front cameras are mirrored — if left/right feel swapped when you test,
// flip the sign of `yaw` here (that's the single most common calibration).
export function decomposeHeadPose(matrixData: number[]): HeadPose {
  const m = matrixData;
  const yaw = Math.atan2(m[8], m[10]) * (180 / Math.PI);
  const pitch = Math.atan2(-m[9], Math.hypot(m[8], m[10])) * (180 / Math.PI);
  const roll = Math.atan2(m[1], m[5]) * (180 / Math.PI);
  return { yaw, pitch, roll };
}

export function blend(
  categories: { categoryName: string; score: number }[],
  name: string
): number {
  return categories.find((c) => c.categoryName === name)?.score ?? 0;
}