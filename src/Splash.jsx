import React from 'react';
import { EYE_PATH, PILL_DARK, PILL_GOLD } from './icons.jsx';

// The opening animation. It always plays when the app opens (App.jsx decides how long).
// All the movement is CSS (see "Opening animation" in styles.css), so it stays smooth on cheap phones.
// Order: the eye blinks open -> the capsule spins in as the pupil -> a gold sparkle pops -> the name slides up.
export default function Splash() {
  return (
    <div className="splash" role="status" aria-label="ShineYourEye is opening">
      <div className="splash-glow" aria-hidden="true" />
      <svg className="splash-logo" width="190" height="190" viewBox="0 0 96 96" aria-hidden="true">
        <circle className="sp-ring" cx="48" cy="48" r="30" fill="none" stroke="#ffcf5c" strokeWidth="2" />
        <path className="sp-eye" d={EYE_PATH} fill="#fff" />
        <g className="sp-pill">
          <g transform="rotate(-40 48 48)">
            <path d={PILL_DARK} fill="#0f3d3a" />
            <path d={PILL_GOLD} fill="#ffcf5c" />
          </g>
        </g>
        <path className="sp-spark" d="M74 8c1.3 6 3.8 8.5 10 10-6.2 1.5-8.7 4-10 10-1.3-6-3.8-8.5-10-10 6.2-1.5 8.7-4 10-10z" fill="#ffcf5c" />
      </svg>
      <p className="splash-name sp-up" style={{ animationDelay: '1.75s' }}>ShineYour<span>Eye</span></p>
      <p className="splash-tag sp-up" style={{ animationDelay: '2.05s' }}>Check it before you take it.</p>
      <p className="splash-foot sp-up" style={{ animationDelay: '2.3s' }}>Checked against NAFDAC's official register</p>
    </div>
  );
}
