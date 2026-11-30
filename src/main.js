import { WORLD } from './data.js';
import { sfx } from './audio.js';
import { GameEngine } from './engine.js';
import { GameRenderer } from './renderer.js';
import { GameUI } from './ui.js';

const canvas = document.getElementById('game-canvas');

let ui = null;
const engine = new GameEngine({
  onHudChange: (hud) => ui?.updateHud(hud),
  onWaveState: (ws) => ui?.updateWaveState(ws),
  onFateRoll: (wave, roll, fate) => ui?.showFateRoll(wave, roll, fate),
  onGameOver: (won, stats) => ui?.showEndModal(won, stats),
  onToast: (msg) => ui?.showToast(msg),
});

const renderer = new GameRenderer(canvas, engine);
ui = new GameUI(engine, renderer);

function toWorldCoords(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const x = ((clientX - rect.left) / rect.width) * WORLD.width;
  const y = ((clientY - rect.top) / rect.height) * WORLD.height;
  return { x, y };
}

canvas.addEventListener('pointermove', (e) => {
  renderer.hoverWorld = toWorldCoords(e.clientX, e.clientY);
});

canvas.addEventListener('pointerleave', () => {
  renderer.hoverWorld = null;
});

canvas.addEventListener('pointerdown', (e) => {
  sfx.unlock();
  if (engine.phase !== 'playing') return;

  const pt = toWorldCoords(e.clientX, e.clientY);
  renderer.hoverWorld = pt;

  if (engine.armedCardId) {
    engine.castJokerAt(pt.x, pt.y);
    ui._refreshJokerBar();
    return;
  }

  // Hit-test tower pads
  let hitPad = null;
  let bestDist = 34;
  for (const pad of engine.pads) {
    const d = Math.hypot(pt.x - pad.x, pt.y - pad.y);
    if (d <= bestDist) {
      bestDist = d;
      hitPad = pad;
    }
  }

  if (hitPad) {
    sfx.click();
    ui.openPadPopover(hitPad.id, e.clientX, e.clientY);
  } else {
    ui.closePopover();
  }
});

let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;
  engine.update(dt);
  renderer.render(dt);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
