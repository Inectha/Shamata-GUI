/**
 * Original clean-room CC0/MIT geometric chess piece set ("Atelier Minimal")
 * authored specifically for Shamata. Zero third-party font or sprite assets.
 */
export const MINIMAL_PIECES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40">
  <g id="wp" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <circle cx="20" cy="13" r="5"/>
    <path d="M13 33 L16 19 H24 L27 33 Z"/>
    <rect x="10" y="32" width="20" height="4" rx="2"/>
  </g>
  <g id="wr" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <path d="M10 10 H14 V14 H18 V10 H22 V14 H26 V10 H30 V16 L27 19 V32 H13 V19 L10 16 Z"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
  </g>
  <g id="wn" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <path d="M13 32 L14 21 L11 16 L18 9 L23 8 L29 14 L26 21 L27 32 Z"/>
    <circle cx="20" cy="14" r="1.2" fill="#231F1C" stroke="none"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
  </g>
  <g id="wb" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <circle cx="20" cy="7.5" r="2.2"/>
    <path d="M20 10 C13 15 12 22 15 28 L13 32 H27 L25 28 C28 22 27 15 20 10 Z"/>
    <line x1="20" y1="15" x2="20" y2="23"/>
    <line x1="16.5" y1="18.5" x2="23.5" y2="18.5"/>
    <rect x="10" y="32" width="20" height="4" rx="1.5"/>
  </g>
  <g id="wq" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <path d="M8 14 L13 24 L20 10 L27 24 L32 14 L29 32 H11 Z"/>
    <circle cx="8" cy="12" r="2"/>
    <circle cx="20" cy="8" r="2"/>
    <circle cx="32" cy="12" r="2"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
  </g>
  <g id="wk" fill="url(#shamata-minimal-w-grad)" stroke="#231F1C" stroke-width="1.6" stroke-linejoin="round">
    <line x1="20" y1="5" x2="20" y2="12" stroke-width="2.2"/>
    <line x1="16.5" y1="8.5" x2="23.5" y2="8.5" stroke-width="2.2"/>
    <path d="M12 16 C12 12 17 11 20 15 C23 11 28 12 28 16 L26 32 H14 Z"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
  </g>
  <g id="bp" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <circle cx="20" cy="13" r="5"/>
    <path d="M13 33 L16 19 H24 L27 33 Z"/>
    <rect x="10" y="32" width="20" height="4" rx="2"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
  <g id="br" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <path d="M10 10 H14 V14 H18 V10 H22 V14 H26 V10 H30 V16 L27 19 V32 H13 V19 L10 16 Z"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
  <g id="bn" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <path d="M13 32 L14 21 L11 16 L18 9 L23 8 L29 14 L26 21 L27 32 Z"/>
    <circle cx="20" cy="14" r="1.2" fill="#E6DDD0" stroke="none"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
  <g id="bb" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <circle cx="20" cy="7.5" r="2.2"/>
    <path d="M20 10 C13 15 12 22 15 28 L13 32 H27 L25 28 C28 22 27 15 20 10 Z"/>
    <line x1="20" y1="15" x2="20" y2="23" stroke="#D8D1C7" stroke-width="1.3"/>
    <line x1="16.5" y1="18.5" x2="23.5" y2="18.5" stroke="#D8D1C7" stroke-width="1.3"/>
    <rect x="10" y="32" width="20" height="4" rx="1.5"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
  <g id="bq" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <path d="M8 14 L13 24 L20 10 L27 24 L32 14 L29 32 H11 Z"/>
    <circle cx="8" cy="12" r="2"/>
    <circle cx="20" cy="8" r="2"/>
    <circle cx="32" cy="12" r="2"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
  <g id="bk" fill="url(#shamata-minimal-b-grad)" stroke="#141210" stroke-width="1.5" stroke-linejoin="round">
    <line x1="20" y1="5" x2="20" y2="12" stroke="#D8D1C7" stroke-width="2"/>
    <line x1="16.5" y1="8.5" x2="23.5" y2="8.5" stroke="#D8D1C7" stroke-width="2"/>
    <path d="M12 16 C12 12 17 11 20 15 C23 11 28 12 28 16 L26 32 H14 Z"/>
    <rect x="9" y="32" width="22" height="4" rx="1.5"/>
    <line x1="12" y1="32" x2="28" y2="32" stroke="#D8D1C7" stroke-width="1"/>
  </g>
</svg>`;
