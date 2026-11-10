import React from 'react';

// Hand-drawn angular lettering; the X's rising stroke is a scalpel dripping from its tip.
const GLYPH = {
  D: 'M0 0H48L68 20V80L48 100H0ZM24 19V81H40L44 77V23L40 19Z',
  E: 'M0 0H62L55 19H24V41H50L45 59H24V81H55L62 100H0Z',
  T: 'M0 0H62L56 20H43V100H19V20H6Z',
  R: 'M0 0H50L66 16V46L54 56L68 100H43L33 60H24V100H0ZM24 19V42H38L42 38V23L38 19Z',
  V: 'M0 0H25L33 66L41 0H66L46 100H20Z',
  S: 'M16 0H62L57 19H28L25 22V34L28 37H48L62 51V84L46 100H0L6 81H34L38 77V64L34 61H16L0 45V16Z',
};
const place = (word, positions) => word.split('').map((c, i) => <path key={i} d={GLYPH[c]} fillRule="evenodd" transform={`translate(${positions[i]} 0)`} />);

export default function Logo({ className = '' }) {
  return (
    <svg className={`dx-logo ${className}`} viewBox="-24 -18 700 152" role="img" aria-label="DexterVerse">
      <g transform="skewX(-12)">
        <g fill="#c8102e">
          {place('DE', [0, 77])}
          <path d="M148 0H174L214 100H188Z" />
          {place('TER', [223, 294, 365])}
        </g>
        <g fill="#ffffff" transform="translate(452 38) scale(0.62)">
          {place('VERSE', [0, 72, 143, 219, 290])}
        </g>
        {/* Scalpel: the outline in the page colour separates it from the red stroke */}
        <path d="M212 -2L224 -16" stroke="#7f949d" strokeWidth="13" strokeLinecap="square" />
        <path d="M203.4 -7Q162 50 142 112L220.6 3Z" fill="#e4eef2" stroke="#0a0a0c" strokeWidth="5" paintOrder="stroke" />
      </g>
      <path className="dx-logo-drop" d="M118 114C118 114 111 123 111 127A7 7 0 0 0 125 127C125 123 118 114 118 114Z" fill="#c8102e" />
    </svg>
  );
}
