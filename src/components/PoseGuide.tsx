import type { PoseGuide as PoseGuideType } from '../lib/validators';

// Simple face silhouettes showing the TARGET head position for each shot.
// Drawn as translucent guides over the live video.
export default function PoseGuide({ pose, ok }: { pose: PoseGuideType; ok: boolean }) {
  const stroke = ok ? '#22c55e' : 'rgba(255,255,255,0.85)';
  const fill = ok ? 'rgba(34,197,94,0.12)' : 'rgba(255,255,255,0.06)';

  return (
    <svg className="poseGuide" viewBox="0 0 200 240" fill="none" xmlns="http://www.w3.org/2000/svg">
      {renderPose(pose, stroke, fill)}
    </svg>
  );
}

function renderPose(pose: PoseGuideType, stroke: string, fill: string) {
  const s = { stroke, fill, strokeWidth: 2.5 };

  switch (pose) {
    case 'frontal_smile':
      return (
        <g {...s}>
          <ellipse cx="100" cy="110" rx="55" ry="70" />
          <circle cx="78" cy="95" r="5" fill={stroke} stroke="none" />
          <circle cx="122" cy="95" r="5" fill={stroke} stroke="none" />
          {/* smiling mouth */}
          <path d="M72 140 Q100 165 128 140 Q100 152 72 140 Z" fill={stroke} stroke="none" />
          <text x="100" y="215" textAnchor="middle" fill={stroke} fontSize="13" stroke="none">Smile</text>
        </g>
      );
    case 'frontal_open':
      return (
        <g {...s}>
          <ellipse cx="100" cy="105" rx="55" ry="70" />
          <circle cx="78" cy="90" r="5" fill={stroke} stroke="none" />
          <circle cx="122" cy="90" r="5" fill={stroke} stroke="none" />
          {/* open mouth */}
          <ellipse cx="100" cy="145" rx="22" ry="26" />
          <text x="100" y="220" textAnchor="middle" fill={stroke} fontSize="13" stroke="none">Open wide</text>
        </g>
      );
    case 'tilt_back':
      // Head tipped back — chin up, face foreshortened, nostrils toward camera
      return (
        <g {...s}>
          <path d="M55 150 Q50 70 100 60 Q150 70 145 150 Q100 185 55 150 Z" />
          {/* nostrils (looking up) */}
          <ellipse cx="88" cy="110" rx="5" ry="8" fill={stroke} stroke="none" />
          <ellipse cx="112" cy="110" rx="5" ry="8" fill={stroke} stroke="none" />
          <ellipse cx="100" cy="150" rx="20" ry="16" />
          <path d="M100 40 L100 20 M100 20 L92 30 M100 20 L108 30" strokeLinecap="round" />
          <text x="100" y="215" textAnchor="middle" fill={stroke} fontSize="12" stroke="none">Tilt head back</text>
        </g>
      );
    case 'chin_down':
      // Head tipped forward — crown toward camera, chin tucked
      return (
        <g {...s}>
          <path d="M55 100 Q50 175 100 185 Q150 175 145 100 Q100 60 55 100 Z" />
          <ellipse cx="100" cy="105" rx="20" ry="16" />
          <path d="M100 205 L100 225 M100 225 L92 215 M100 225 L108 215" strokeLinecap="round" />
          <text x="100" y="30" textAnchor="middle" fill={stroke} fontSize="12" stroke="none">Chin down</text>
        </g>
      );
    case 'turn_right':
      // Head turned to patient's right (profile-ish)
      return (
        <g {...s}>
          <path d="M70 60 Q140 60 140 120 Q140 180 70 180 Q95 120 70 60 Z" />
          <circle cx="115" cy="100" r="4" fill={stroke} stroke="none" />
          {/* nose profile */}
          <path d="M140 120 L155 128 L140 136" />
          <path d="M170 120 L190 120 M190 120 L180 112 M190 120 L180 128" strokeLinecap="round" />
          <text x="100" y="215" textAnchor="middle" fill={stroke} fontSize="12" stroke="none">Turn right</text>
        </g>
      );
    case 'turn_left':
      return (
        <g {...s}>
          <path d="M130 60 Q60 60 60 120 Q60 180 130 180 Q105 120 130 60 Z" />
          <circle cx="85" cy="100" r="4" fill={stroke} stroke="none" />
          <path d="M60 120 L45 128 L60 136" />
          <path d="M30 120 L10 120 M10 120 L20 112 M10 120 L20 128" strokeLinecap="round" />
          <text x="100" y="215" textAnchor="middle" fill={stroke} fontSize="12" stroke="none">Turn left</text>
        </g>
      );
  }
}