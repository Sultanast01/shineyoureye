import React from 'react';

// Small line icons drawn with SVG, so the app needs no icon library and loads fast on mobile data.
const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true };

export const Home = (p) => <svg {...base} {...p}><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
export const Pill = (p) => <svg {...base} {...p}><path d="M10.6 20.4a5 5 0 0 1-7-7l9.8-9.8a5 5 0 0 1 7 7z" /><path d="M8.5 8.5l7 7" /></svg>;
export const Chat = (p) => <svg {...base} {...p}><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8M8 12h5" /></svg>;
export const Info = (p) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
export const Camera = (p) => <svg {...base} {...p}><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
export const Search = (p) => <svg {...base} {...p}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5" /></svg>;
export const Bell = (p) => <svg {...base} {...p}><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" /><path d="M10 20a2 2 0 0 0 4 0" /></svg>;
export const Flag = (p) => <svg {...base} {...p}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>;
export const Back = (p) => <svg {...base} {...p}><path d="M15 5l-7 7 7 7" /></svg>;
export const Copy = (p) => <svg {...base} {...p}><rect x="9" y="9" width="11" height="11" rx="2" /><path d="M5 15V5a1 1 0 0 1 1-1h9" /></svg>;
export const Share = (p) => <svg {...base} {...p}><path d="M12 15V4M8 8l4-4 4 4M5 13v6h14v-6" /></svg>;
export const Shield = (p) => <svg {...base} {...p}><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></svg>;

export const Book = (p) => <svg {...base} {...p}><path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z" /><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z" /></svg>;
export const Torch = (p) => <svg {...base} {...p}><path d="M8 3h8l-1.5 6h-5z" /><path d="M9.5 9v11h5V9" /><path d="M12 13v2" /></svg>;
export const Gallery = (p) => <svg {...base} {...p}><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="10" r="2" /><path d="M21 16l-5-5-9 9" /></svg>;
export const Close = (p) => <svg {...base} {...p}><path d="M6 6l12 12M18 6L6 18" /></svg>;
export const Warning = (p) => <svg {...base} {...p}><path d="M12 3l10 18H2z" /><path d="M12 10v4M12 17.5h.01" /></svg>;
export const Phone = (p) => <svg {...base} {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z" /></svg>;

// The logo: an eye whose pupil is a capsule (half dark, half gold).
// The capsule paths are shared with the opening animation, so the two always match.
export const PILL_DARK = 'M39 39h9v18h-9a9 9 0 0 1 0-18z';
export const PILL_GOLD = 'M48 39h9a9 9 0 0 1 0 18h-9z';
export const EYE_PATH = 'M12 48c9.5-16 22-24 36-24s26.5 8 36 24c-9.5 16-22 24-36 24S21.5 64 12 48z';

export function Eye({ size = 32 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden="true">
      <rect width="96" height="96" rx="26" fill="#12a08a" />
      <path d={EYE_PATH} fill="#fff" />
      <g transform="rotate(-40 48 48)">
        <path d={PILL_DARK} fill="#0f3d3a" />
        <path d={PILL_GOLD} fill="#ffcf5c" />
      </g>
    </svg>
  );
}

// The banner illustration: a medicine box under a magnifying glass.
export function BannerArt() {
  return (
    <svg viewBox="0 0 140 120" width="140" height="120" aria-hidden="true">
      <ellipse cx="70" cy="108" rx="52" ry="7" fill="#0b7c6a" opacity=".35" />
      <rect x="22" y="38" width="70" height="62" rx="8" fill="#fff" />
      <rect x="22" y="38" width="70" height="16" rx="8" fill="#ffcf5c" />
      <rect x="32" y="64" width="40" height="6" rx="3" fill="#bfe8de" />
      <rect x="32" y="76" width="28" height="6" rx="3" fill="#bfe8de" />
      <rect x="32" y="88" width="34" height="5" rx="2.5" fill="#dff5ee" />
      <circle cx="96" cy="58" r="22" fill="#e9fffa" fillOpacity=".55" stroke="#fff" strokeWidth="6" />
      <path d="M111 74l15 15" stroke="#fff" strokeWidth="9" strokeLinecap="round" />
      <path d="M88 58l6 6 10-11" stroke="#12a08a" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const Arrow = (p) => <svg {...base} {...p}><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const ScanIcon = (p) => <svg {...base} {...p}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M8 12h8" /></svg>;
export const Keyboard = (p) => <svg {...base} {...p}><rect x="2" y="6" width="20" height="12" rx="3" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></svg>;
export const Flame = (p) => <svg {...base} {...p}><path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4 1-2 0-5 0-7z" /></svg>;
export const Check = (p) => <svg {...base} {...p}><path d="M5 12l5 5 9-10" /></svg>;
export const Factory = (p) => <svg {...base} {...p}><path d="M3 21h18M5 21V8l7-4 7 4v13M9 21v-6h6v6" /></svg>;

// Big tilted capsule with a tick, for the green "Is my medicine real?" tile.
export function CapsuleArt() {
  return (
    <svg viewBox="0 0 150 120" width="150" height="120" aria-hidden="true" className="capsule-art">
      <defs>
        <linearGradient id="capA" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe58a" /><stop offset="1" stopColor="#f4b62b" /></linearGradient>
        <linearGradient id="capB" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#d4ece6" /></linearGradient>
      </defs>
      <ellipse cx="75" cy="108" rx="46" ry="7" fill="#06493f" opacity=".35" />
      <g transform="rotate(-28 75 62)">
        <rect x="25" y="44" width="100" height="40" rx="20" fill="url(#capB)" />
        <path d="M75 44h30a20 20 0 0 1 0 40H75z" fill="url(#capA)" />
        <rect x="36" y="50" width="70" height="7" rx="3.5" fill="#fff" opacity=".75" />
      </g>
      <circle cx="122" cy="26" r="15" fill="#fff" /><path d="M115 26l5 5 9-10" fill="none" stroke="#0e8f7b" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Little smiling pill, for the "Myth or fact?" tile.
export function PillFace() {
  return (
    <svg viewBox="0 0 60 70" width="52" height="60" aria-hidden="true" className="pill-face">
      <path d="M10 30a20 20 0 0 1 40 0v6H10z" fill="#ffd84d" /><path d="M10 36h40v14a20 20 0 0 1-40 0z" fill="#fff" />
      <rect x="10" y="10" width="40" height="60" rx="20" fill="none" stroke="#0f3d3a" strokeWidth="3" />
      <circle cx="23" cy="42" r="3.2" fill="#0f3d3a" /><circle cx="37" cy="42" r="3.2" fill="#0f3d3a" />
      <path d="M25 51q5 4 10 0" fill="none" stroke="#0f3d3a" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}
