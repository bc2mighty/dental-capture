import type { HeadPose } from './faceLandmarker';
import { blend } from './faceLandmarker';

export interface ValidationResult {
  ok: boolean;
  hint: string;
}

type Categories = { categoryName: string; score: number }[];

export type PoseGuide =
  | 'frontal_smile'
  | 'frontal_open'
  | 'tilt_back'
  | 'chin_down'
  | 'turn_right'
  | 'turn_left';

export interface ShotDef {
  id: string;
  label: string;
  instruction: string;
  pose: PoseGuide;
  validate: (pose: HeadPose, bs: Categories) => ValidationResult;
}

// All tunable thresholds in one place.
const T = {
  frontalYaw: 14,
  levelPitch: 16,
  smileMin: 0.4,
  mouthOpenMin: 0.5,
  jawTiltOpenMin: 0.28,
  upperPitch: -12,
  lowerPitch: 12,
  biteYaw: 22,
  biteClosedMax: 0.2,
  jawYawTolerance: 20,
};

export const SHOTS: ShotDef[] = [
  {
    id: 'smile',
    label: 'Smile',
    instruction: 'Face the camera and give a big smile',
    pose: 'frontal_smile',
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
    pose: 'frontal_open',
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
    pose: 'tilt_back',
    validate: (pose, bs) => {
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
    pose: 'chin_down',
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
    instruction: 'Turn your head right, bite teeth together, pull lips back',
    pose: 'turn_right',
    validate: (pose, bs) => {
      if (pose.yaw < T.biteYaw) return { ok: false, hint: 'Turn your head more to the right' };
      if (blend(bs, 'jawOpen') > T.biteClosedMax) return { ok: false, hint: 'Bite your teeth together' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
  {
    id: 'right_bite',
    label: 'Right Bite',
    instruction: 'Turn your head left, bite teeth together, pull lips back',
    pose: 'turn_left',
    validate: (pose, bs) => {
      if (pose.yaw > -T.biteYaw) return { ok: false, hint: 'Turn your head more to the left' };
      if (blend(bs, 'jawOpen') > T.biteClosedMax) return { ok: false, hint: 'Bite your teeth together' };
      return { ok: true, hint: 'Perfect — hold still' };
    },
  },
];