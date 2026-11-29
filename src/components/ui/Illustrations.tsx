/**
 * Original Dusk Paper inline SVG illustrations & mascot ("Pip the Lantern Compass").
 * Hand-crafted minimalist vector shapes with zero copyrighted characters.
 */

export function PathfinderLogoMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="12" fill="#1A1D2E" />
      <circle cx="20" cy="20" r="11" stroke="#FAF7F2" strokeWidth="1.8" strokeOpacity="0.35" />
      <path d="M20 8L24.5 18.5L20 20L15.5 18.5L20 8Z" fill="#D95D39" />
      <path d="M20 32L15.5 21.5L20 20L24.5 21.5L20 32Z" fill="#2DD4BF" />
      <circle cx="20" cy="20" r="2.6" fill="#FAF7F2" />
    </svg>
  );
}

export function WayfinderMascotSVG({
  mode = 'neutral',
  className = 'w-44 h-44',
}: {
  mode?: 'neutral' | 'discover' | 'advance';
  className?: string;
}) {
  const accent = mode === 'discover' ? '#D95D39' : mode === 'advance' ? '#0F766E' : '#D95D39';
  const softRing = mode === 'discover' ? '#FFE6D6' : mode === 'advance' ? '#D9F1EE' : '#F2ECE2';

  return (
    <svg viewBox="0 0 220 200" fill="none" className={className} role="img" aria-label="PATHFINDER Wayfinder compass bird illustration">
      <circle cx="112" cy="100" r="78" fill={softRing} />
      <path d="M36 154C68 140 152 140 184 154" stroke="#D8CEBE" strokeWidth="3" strokeLinecap="round" />
      {/* Friendly geometric bird body */}
      <ellipse cx="106" cy="112" rx="34" ry="38" fill="#1A1D2E" />
      <ellipse cx="110" cy="118" rx="22" ry="26" fill="#FAF7F2" />
      {/* Wing */}
      <path d="M74 108C64 124 72 140 88 136C92 126 88 112 74 108Z" fill="#2D334D" />
      {/* Crest & beak */}
      <path d="M98 75C94 64 106 60 112 71" fill={accent} />
      <path d="M134 94L150 99L134 105Z" fill="#E59838" />
      {/* Eyes */}
      <circle cx="120" cy="92" r="4.5" fill="#FFFFFF" />
      <circle cx="121.5" cy="92" r="2.2" fill="#1A1D2E" />
      {/* Held Compass Lantern */}
      <line x1="138" y1="112" x2="162" y2="112" stroke="#1A1D2E" strokeWidth="3" strokeLinecap="round" />
      <circle cx="166" cy="128" r="17" fill="#FFFFFF" stroke={accent} strokeWidth="3" />
      <path d="M166 117L170 128L166 130L162 128L166 117Z" fill={accent} />
      <path d="M166 139L162 128L166 130L170 128L166 139Z" fill="#1D4E68" />
      <circle cx="166" cy="128" r="2.2" fill="#1A1D2E" />
      {/* Stars / paper sparkles */}
      <circle cx="56" cy="68" r="4" fill="#E59838" fillOpacity="0.6" />
      <circle cx="176" cy="60" r="3" fill={accent} fillOpacity="0.55" />
    </svg>
  );
}

export function SunriseHorizonSpot({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#FFF1E8" />
      <path d="M14 42H50" stroke="#D95D39" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M20 42A12 12 0 0 1 44 42" fill="#E59838" fillOpacity="0.85" />
      <path d="M32 16V22M19 22L23 26M45 22L41 26" stroke="#D95D39" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function AdvanceCompassSpot({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="18" fill="#E9F5F4" />
      <circle cx="32" cy="32" r="16" stroke="#1D4E68" strokeWidth="2.4" />
      <path d="M32 20L36.5 31L32 33L27.5 31L32 20Z" fill="#0F766E" />
      <path d="M32 44L27.5 33L32 31L36.5 33L32 44Z" fill="#27326A" />
      <circle cx="32" cy="32" r="2.3" fill="#FAF7F2" />
    </svg>
  );
}
