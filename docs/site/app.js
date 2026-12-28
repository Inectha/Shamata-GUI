const SCENES = {
  trap: {
    title: 'Practical Trap — Obj +0.3 vs. Human +0.9',
    desc: 'The engine highlights a quiet prophylactic move (solid arrow), while club players overwhelmingly stumble on a natural central push (dashed ringed arrow).',
    label: 'Best vs. Human',
    solidTransform: 'rotate(-32deg)',
    humanTransform: 'rotate(-10deg)',
  },
  xray: {
    title: 'Positional Surplus X-Ray — MVP vs. Liability',
    desc: 'Raw piece values are subtracted automatically (P=100, N=320, B=330, R=500, Q=900) so an active knight shines above an idle queen.',
    label: 'piece_eval Surplus',
    solidTransform: 'rotate(-68deg)',
    humanTransform: 'rotate(18deg)',
  },
  chess960: {
    title: 'Desktop & E-Board Chess960 (#0–959)',
    desc: 'Native X-FEN / K×R UCI_Chess960 analysis paired with 4-square physical castling guidance on E-Boards in v3.0.',
    label: 'UCI_Chess960 · 4-sq',
    solidTransform: 'rotate(0deg)',
    humanTransform: 'rotate(-42deg)',
  },
};

document.querySelectorAll('[role="tab"]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.getAttribute('data-scene');
    const scene = SCENES[key];
    if (!scene) return;
    document.querySelectorAll('[role="tab"]').forEach((b) => {
      b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
    });
    document.getElementById('scene-title').textContent = scene.title;
    document.getElementById('scene-desc').textContent = scene.desc;
    document.getElementById('demo-label').textContent = scene.label;
    document.getElementById('demo-solid').style.transform = scene.solidTransform;
    document.getElementById('demo-human').style.transform = scene.humanTransform;
  });
});
