const SCENES = {
  dark: {
    badge: 'Analysis · Alt+1',
    title: 'Dark Studio & Full SHAMATA_JSON v2 Story',
    desc: 'Compare the objective engine move with the practical human choice side by side. Every live SHAMATA_JSON v2 signal — piece impact surplus, position tension, only-move lifelines, volatility, Syzygy hits, and time pressure — translates into clear prose for both White and Black without altering the engine\'s human move selection.',
    img: './assets/dark-studio-analysis.png',
    alt: 'Dark Studio Analysis pillar running Shamata NNUE 1.0.0',
  },
  light: {
    badge: 'Daylight · Warm Parchment',
    title: 'Light Parchment, Strategic X-Ray & Variation Picker',
    desc: 'Recalibrated daylight hierarchy designed for long study sessions. Press X to reveal piece-eval MVP and liability badges, hanging pieces, open files, and passed pawns alongside the inline variation picker (keys 1–9).',
    img: './assets/light-studio-xray.png',
    alt: 'Light Studio Warm Parchment theme with Strategic X-Ray',
  },
  broadcast: {
    badge: 'Broadcast · Multi-Engine',
    title: 'Grandmaster Commentary & Disagreement Reasoning',
    desc: 'When two or more enabled engines disagree, Shamata compares cross-MultiPV rankings, consensus votes, and simulates 4–6 plies on the real board to explain why — material sacrifice vs. solidity, queen trade vs. kingside attack, or exact diverging ply.',
    img: './assets/broadcast-studio.png',
    alt: 'Broadcast Studio with SHAMATA_JSON WDL and Why not X refutation arrows',
  },
  eboard: {
    badge: 'Hardware · 3-Tier Honest',
    title: 'Physical & Virtual E-Boards + Chess960',
    desc: 'Built-in 64-square E-Board Simulator (PR & SO reed modes), OTB FIDE recording, and Experimental adapters for DGT LiveChess, Chessnut WebHID/BLE, Millennium ChessLink, DGT Serial, and DGT Pegasus — including 4-square Chess960 castling guidance.',
    img: './assets/eboard-studio.png',
    alt: 'E-Board Studio with virtual 64-square simulator and topbar pill',
  },
  welcome: {
    badge: 'Onboarding · 10 Seconds',
    title: 'Calm Welcome & 1-Click 10-Second Example',
    desc: 'Start with a serene 3-goal welcome screen and launch a pre-analyzed middlegame instantly to inspect Best vs. Human arrows, Sharpness, and Position Story before the engine even finishes warming up.',
    img: './assets/welcome-onboarding.png',
    alt: 'Shamata v3.1.0 Welcome screen and Player Profile onboarding',
  },
};

const tabs = document.querySelectorAll('[role="tab"]');
const imgEl = document.getElementById('tour-img');
const badgeEl = document.getElementById('tour-badge');
const titleEl = document.getElementById('tour-title');
const descEl = document.getElementById('tour-desc');

tabs.forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-scene');
    const scene = key ? SCENES[key] : null;
    if (!scene || !imgEl || !badgeEl || !titleEl || !descEl) return;
    tabs.forEach((b) => b.setAttribute('aria-selected', b === btn ? 'true' : 'false'));
    badgeEl.textContent = scene.badge;
    titleEl.textContent = scene.title;
    descEl.textContent = scene.desc;
    imgEl.src = scene.img;
    imgEl.alt = scene.alt;
  });
});
