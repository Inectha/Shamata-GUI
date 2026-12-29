const SCENES = {
  dark: {
    badge: 'Analysis · Alt+1',
    title: 'Dark Studio & Plain-Language Story',
    desc: 'Compare the computer\'s best move with the practical human choice side by side. Turning points, tactical threats, piece activity, only-move lifelines, and time pressure are translated into clear advice for both White and Black so you learn the real story behind every position.',
    img: './assets/dark-studio-analysis.png',
    alt: 'Dark Studio Analysis pillar running Shamata NNUE 1.0.0',
  },
  light: {
    badge: 'Daylight · Warm Parchment',
    title: 'Light Parchment, Strategic X-Ray & Variation Picker',
    desc: 'Recalibrated daylight hierarchy designed for long study sessions. Press X to highlight standout and struggling pieces, hanging targets, open files, and passed pawns alongside the inline variation picker (keys 1–9).',
    img: './assets/light-studio-xray.png',
    alt: 'Light Studio Warm Parchment theme with Strategic X-Ray',
  },
  broadcast: {
    badge: 'Broadcast · Multi-Engine',
    title: 'Grandmaster Commentary & Disagreement Reasoning',
    desc: 'When two or more enabled engines disagree, Shamata compares candidate rankings and simulates lines on the real board to explain why — material sacrifice vs. solidity, queen trade vs. kingside attack, or exact diverging move.',
    img: './assets/broadcast-studio.png',
    alt: 'Broadcast Studio with objective vs. human odds and Why Not refutation arrows',
  },
  eboard: {
    badge: 'Hardware · 3-Tier Honest',
    title: 'Physical & Virtual E-Boards + Chess960',
    desc: 'Built-in 64-square E-Board Simulator, over-the-board recording, and Experimental adapters for DGT LiveChess, Chessnut, Millennium ChessLink, DGT Serial, and DGT Pegasus — including 4-square Chess960 castling guidance.',
    img: './assets/eboard-studio.png',
    alt: 'E-Board Studio with virtual 64-square simulator and topbar pill',
  },
  welcome: {
    badge: 'Onboarding · 10 Seconds',
    title: 'Calm Welcome & 1-Click 10-Second Example',
    desc: 'Start with a serene 3-goal welcome screen and launch a pre-analyzed middlegame instantly to inspect Best vs. Human arrows, Sharpness, and Position Story before the engine even finishes warming up.',
    img: './assets/welcome-onboarding.png',
    alt: 'Shamata v3.2.0 Welcome screen and Player Profile onboarding',
  },
};

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const imgEl = document.getElementById('tour-img');
const badgeEl = document.getElementById('tour-badge');
const titleEl = document.getElementById('tour-title');
const descEl = document.getElementById('tour-desc');

function activateTab(btn, focusTab) {
  const key = btn.getAttribute('data-scene');
  const scene = key ? SCENES[key] : null;
  if (!scene || !imgEl || !badgeEl || !titleEl || !descEl) return;
  tabs.forEach((b) => {
    const selected = b === btn;
    b.setAttribute('aria-selected', selected ? 'true' : 'false');
    b.setAttribute('tabindex', selected ? '0' : '-1');
  });
  badgeEl.textContent = scene.badge;
  titleEl.textContent = scene.title;
  descEl.textContent = scene.desc;
  imgEl.src = scene.img;
  imgEl.alt = scene.alt;
  if (focusTab) btn.focus();
}

tabs.forEach((btn, idx) => {
  btn.setAttribute('tabindex', btn.getAttribute('aria-selected') === 'true' ? '0' : '-1');
  btn.addEventListener('click', () => activateTab(btn, false));
  btn.addEventListener('keydown', (e) => {
    let nextIdx = -1;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx >= 0) {
      e.preventDefault();
      activateTab(tabs[nextIdx], true);
    }
  });
});
