import React from 'react';

/**
 * ShoeArt -- an original SVG sneaker drawn as a side profile.
 * Realistic Air Jordan 1 Mid illustration.
 */
export default function ShoeArt({
  upper = '#f4f4f5',
  accent = '#111111',
  sole = '#ffffff',
  className = 'shoe-art',
  shadow = true,
  ...rest
}) {
  return (
    <svg 
      viewBox="0 0 420 280" 
      className={className} 
      role="img"
      aria-label="AIRTIGHT sneaker, side view" 
      {...rest}
    >
      <defs>
        <linearGradient id="upperSheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.4" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.15" />
        </linearGradient>
        <linearGradient id="panelDarken" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.25" />
        </linearGradient>
        <filter id="dropShadow" x="-10%" y="-10%" width="120%" height="120%">
          <feDropShadow dx="1" dy="2" stdDeviation="2" floodOpacity="0.3" />
        </filter>
      </defs>

      {/* 1. Shadow */}
      {shadow && (
        <ellipse cx="210" cy="255" rx="175" ry="14" fill="#0d0d0f" opacity="0.15" />
      )}

      {/* 2. Outsole - flat bottom, slight toe spring */}
      <path 
        d="M 45 240 
           L 320 240 
           Q 360 240 380 230 
           Q 390 225 385 220 
           L 40 220 
           Q 30 220 35 230 
           Q 40 240 45 240 Z" 
        fill="#1a1a1d" 
      />

      {/* 3. Midsole - cupsole shape */}
      <path 
        d="M 40 220 
           L 385 220 
           Q 395 210 388 200 
           L 380 198 
           Q 340 192 280 195 
           Q 220 198 150 195 
           Q 80 192 45 190 
           Q 30 200 40 220 Z" 
        fill={sole} 
      />
      {/* Midsole detailing (stitching groove) */}
      <path 
        d="M 42 205 Q 150 210 280 208 Q 340 205 385 208" 
        fill="none" 
        stroke="#1a1a1d" 
        strokeOpacity="0.1" 
        strokeWidth="1.5" 
      />

      {/* 4. Upper body - covers from midsole to collar */}
      <path 
        d="M 45 190 
           Q 35 120 50 80 
           Q 65 40 100 45 
           Q 130 50 160 85 
           Q 190 120 250 125 
           Q 310 130 360 155 
           Q 380 165 380 198 
           Q 340 192 280 195 
           Q 220 198 150 195 
           Q 80 192 45 190 Z" 
        fill={upper} 
      />
      <path 
        d="M 45 190 Q 35 120 50 80 Q 65 40 100 45 Q 130 50 160 85 Q 190 120 250 125 Q 310 130 360 155 Q 380 165 380 198 Z" 
        fill="url(#upperSheen)" 
      />

      {/* 5. Tongue - poking up */}
      <path 
        d="M 130 65 
           Q 145 30 170 25 
           Q 190 20 205 45 
           Q 215 70 200 105 
           L 160 85 Z" 
        fill={upper} 
      />
      {/* Tongue shadow */}
      <path d="M 130 65 Q 145 30 170 25 Q 190 20 205 45 Q 215 70 200 105 L 160 85 Z" fill="url(#panelDarken)" opacity="0.4" />

      {/* 6. Collar - padded top area */}
      <path 
        d="M 50 80 
           Q 65 40 100 45 
           Q 120 48 135 65 
           Q 115 85 90 95 
           Q 65 105 50 80 Z" 
        fill={accent} 
      />
      <path d="M 50 80 Q 65 40 100 45 Q 120 48 135 65 Q 115 85 90 95 Q 65 105 50 80 Z" fill="url(#upperSheen)" />

      {/* 7. Quarter panel - wraps from heel */}
      <path 
        d="M 45 190 
           Q 38 140 55 100 
           Q 80 120 120 115 
           Q 160 110 190 135 
           Q 210 160 215 196 
           Q 150 195 45 190 Z" 
        fill={accent} 
      />
      <path d="M 45 190 Q 38 140 55 100 Q 80 120 120 115 Q 160 110 190 135 Q 210 160 215 196 Q 150 195 45 190 Z" fill="url(#panelDarken)" />

      {/* 8. Toe box - with perforations */}
      <path 
        d="M 285 142 
           Q 335 140 365 160 
           Q 385 175 380 198 
           Q 340 192 285 195 
           Z" 
        fill={upper} 
      />
      <path d="M 285 142 Q 335 140 365 160 Q 385 175 380 198 Z" fill="url(#upperSheen)" />
      
      {/* Toe perforations */}
      <g fill="#1a1a1d" opacity="0.3">
        <circle cx="330" cy="165" r="2" />
        <circle cx="342" cy="168" r="2" />
        <circle cx="354" cy="172" r="2" />
        <circle cx="335" cy="175" r="2" />
        <circle cx="348" cy="178" r="2" />
        <circle cx="360" cy="182" r="2" />
      </g>

      {/* 9. Swoosh - overlaid on quarter panel */}
      <path 
        d="M 48 135 
           Q 100 155 160 175 
           Q 210 190 260 185 
           Q 290 180 300 165 
           Q 285 172 260 175 
           Q 200 180 140 155 
           Q 90 135 48 135 Z" 
        fill={accent} 
        filter="url(#dropShadow)"
        stroke="#ffffff"
        strokeWidth="1"
        strokeOpacity="0.3"
      />

      {/* 10. Laces */}
      <g stroke={accent} strokeWidth="5.5" strokeLinecap="round" filter="url(#dropShadow)">
        <line x1="165" y1="90" x2="195" y2="78" />
        <line x1="180" y1="105" x2="210" y2="92" />
        <line x1="195" y1="120" x2="225" y2="108" />
        <line x1="215" y1="135" x2="245" y2="125" />
        <line x1="235" y1="150" x2="265" y2="142" />
      </g>

      {/* 11. Eyelet dots */}
      <g fill="#1a1a1d" opacity="0.6">
        <circle cx="160" cy="95" r="2.5" />
        <circle cx="175" cy="110" r="2.5" />
        <circle cx="190" cy="125" r="2.5" />
        <circle cx="210" cy="140" r="2.5" />
        <circle cx="230" cy="155" r="2.5" />
      </g>

      {/* 12. Heel tab */}
      <path 
        d="M 45 100 L 35 105 L 42 125 L 50 120 Z" 
        fill={accent} 
        opacity="0.9" 
      />

      {/* 13. Stitching lines */}
      <g fill="none" stroke="#1a1a1d" strokeOpacity="0.3" strokeWidth="1.2" strokeDasharray="3 3">
        {/* Quarter panel edge stitch */}
        <path d="M 52 103 Q 80 123 118 118 Q 158 113 188 138 Q 208 163 212 196" />
        {/* Collar stitch */}
        <path d="M 62 101 Q 87 91 112 81" />
        {/* Toe box edge stitch */}
        <path d="M 285 145 Q 335 143 365 163 Q 383 177 378 196" />
      </g>
    </svg>
  );
}
