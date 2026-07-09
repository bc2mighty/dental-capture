import type { HeadPose } from './faceLandmarker';
import { blend } from './faceLandmarker';

export interface ValidationResult {
  ok: boolean;
  hint: string;
}

type Categories = { categoryName: string; score: number }[];

export interface ShotDef {
  id: string;
  label: string;
  instruction: string;
  validate: (pose: HeadPose, bs: Categories) => ValidationResult;
}

// Tunable thresholds in one place — adjust to the numbers you see in the console.
const T = {
  frontalYaw: 14,       // |yaw| under this = "facing camera"
  levelPitch: 16,       // |pitch| under this = "head level"
  smileMin: 0.4,
  mouthOpenMin: 0.5,    // frontal mouth-open (accurate head-on)
  jawTiltOpenMin: 0.28, // looser: jawOpen under-reads at steep tilt
  upperPitch: -12,      // head tilted BACK past this (more negative = further back)
  lowerPitch: 12,       // chin DOWN past this
  biteYaw: 22,          // head turned at least this far for a bite
  biteClosedMax: 0.2,   // jawOpen under this = "teeth together"
  jawYawTolerance: 20,  // allow more head turn during jaw shots
};

export const SHOTS: ShotDef[] = [
  {
    id: 'smile',
    label: 'Smile',
    instruction: 'Face the camera and give a big smile',
    validate: (pose, bs) => {
      const smile = (blend(bs, 'mouthSmileLeft') + blend(bs, 'mouthSmileRight')) / 2;
      if (Math.abs(pose.yaw) > T.frontalYaw) return { ok: false, hint: 'Face the camera straight' };
      if (Math.abs(pose.pitch) > T.levelPitch) return { ok: false, hint: 'Keep your head level' };
      if (smile < T.smileMin) return { ok: false, hint: 'Smile bigger 😀' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'mouth_open',
    label: 'Mouth Open',
    instruction: 'Face the camera and open your mouth wide',
    validate: (pose, bs) => {
      if (Math.abs(pose.yaw) > T.frontalYaw) return { ok: false, hint: 'Face the camera straight' };
      if (blend(bs, 'jawOpen') < T.mouthOpenMin) return { ok: false, hint: 'Open wider' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'upper_jaw',
    label: 'Upper Jaw',
    instruction: 'Tilt your head back and open your mouth wide',
    validate: (pose, bs) => {
      // Check tilt FIRST, mouth second, so the hint guides in the right order.
      if (pose.pitch > T.upperPitch) return { ok: false, hint: 'Tilt your head further back' };
      if (Math.abs(pose.yaw) > T.jawYawTolerance) return { ok: false, hint: 'Keep centered as you tilt' };
      if (blend(bs, 'jawOpen') < T.jawTiltOpenMin) return { ok: false, hint: 'Open your mouth wider' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'lower_jaw',
    label: 'Lower Jaw',
    instruction: 'Lower your chin toward your chest and open your mouth',
    validate: (pose, bs) => {
      if (pose.pitch < T.lowerPitch) return { ok: false, hint: 'Bring your chin further down' };
      if (Math.abs(pose.yaw) > T.jawYawTolerance) return { ok: false, hint: 'Keep centered' };
      if (blend(bs, 'jawOpen') < T.jawTiltOpenMin) return { ok: false, hint: 'Open your mouth wider' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'left_bite',
    label: 'Left Bite',
    instruction: 'Turn your head right, bite your teeth together, pull lips back',
    validate: (pose, bs) => {
      if (pose.yaw < T.biteYaw) return { ok: false, hint: 'Turn your head more to the right' };
      if (blend(bs, 'jawOpen') > T.biteClosedMax) return { ok: false, hint: 'Bite your teeth together' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'right_bite',
    label: 'Right Bite',
    instruction: 'Turn your head left, bite your teeth together, pull lips back',
    validate: (pose, bs) => {
      if (pose.yaw > -T.biteYaw) return { ok: false, hint: 'Turn your head more to the left' };
      if (blend(bs, 'jawOpen') > T.biteClosedMax) return { ok: false, hint: 'Bite your teeth together' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
];