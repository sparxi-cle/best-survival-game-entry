// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and game over. Clicking open ground walks Wren there; clicking a tree, rock,
// bush or wolf gathers it or swings at it.
//
// ?seed=N fixes the world. ?shot=day|build|night|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_BUILD, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_NIGHT, EVENT_DAY, EVENT_OVER, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

/** Convert a client-pixel pointer position to logical playfield coordinates. */
function toWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
  const ox = (rect.width - FIELD.width * scale) / 2;
  const oy = (rect.height - FIELD.height * scale) / 2;
  return { x: (clientX - rect.left - ox) / scale, y: (clientY - rect.top - oy) / scale };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, world.daylight());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let moveTarget = null;
  let swingQueued = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    moveTarget = null;
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.state.day > best) {
      best = world.state.day;
      saveBest(best);
    }
    audio.over();
    announce(`The hollow goes dark. You survived ${world.state.day} days.`);
  }

  function nearestResourceAt(point, range) {
    let found = null;
    let bestD = range;
    for (const r of world.state.resources) {
      if (r.kind === 'bush' && !r.hasBerries) continue;
      const d = Math.hypot(point.x - r.x, point.y - r.y);
      if (d < bestD) {
        bestD = d;
        found = r;
      }
    }
    return found;
  }

  function handleClick() {
    const raw = input.takeClick();
    if (!raw) return;
    audio.unlock();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (screen === SCREEN_TITLE) startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const point = toWorld(raw.x, raw.y);
    const p = world.state.player;
    // Clicking a wolf swings at it; clicking a resource gathers it; anywhere else walks there.
    let wolf = null;
    let bestD = 60;
    for (const w of world.state.wolves) {
      const d = Math.hypot(point.x - w.x, point.y - w.y);
      if (d < bestD) {
        bestD = d;
        wolf = w;
      }
    }
    if (wolf) {
      moveTarget = { x: wolf.x, y: wolf.y, kind: 'wolf' };
      return;
    }
    const resource = nearestResourceAt(point, 46);
    if (resource) {
      moveTarget = { x: resource.x, y: resource.y, kind: 'gather' };
      return;
    }
    moveTarget = { x: point.x, y: point.y, kind: 'walk' };
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PLAY)) startGame();
    if (actions & ACTION_CONFIRM) {
      if (screen === SCREEN_TITLE) startGame();
      else if (screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PLAY) {
        // Space swings the axe toward where Wren faces, on the next step.
        swingQueued = true;
        audio.swing();
      } else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
  }

  function stepInput() {
    const swing = swingQueued;
    swingQueued = false;
    const steer = input.steer();
    let mx = steer.x;
    let my = steer.y;
    const p = world.state.player;
    // Click-to-move: walk toward the target until close, then gather or swing there.
    if ((mx === 0 && my === 0) && moveTarget) {
      const d = Math.hypot(moveTarget.x - p.x, moveTarget.y - p.y);
      const stopAt = moveTarget.kind === 'walk' ? 8 : 56;
      if (d > stopAt) {
        mx = (moveTarget.x - p.x) / d;
        my = (moveTarget.y - p.y) / d;
      } else {
        if (moveTarget.kind === 'gather') return { mx: 0, my: 0, gather: true, attack: false, build: null, eat: false, click: null };
        if (moveTarget.kind === 'wolf') {
          moveTarget = null;
          return { mx: 0, my: 0, gather: false, attack: true, build: null, eat: false, click: { x: p.x + Math.cos(p.facing) * 50, y: p.y + Math.sin(p.facing) * 50 } };
        }
        moveTarget = null;
      }
    } else if (mx !== 0 || my !== 0) {
      moveTarget = null;
    }
    return {
      mx,
      my,
      gather: input.gatherHeld(),
      attack: swing,
      build: input.takeBuild(),
      eat: input.takeEat(),
      click: null,
    };
  }

  function playEvents(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_HIT) {
      audio.hurt();
      announce(`A wolf bites! Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_WOLF_DOWN) audio.wolfDown();
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_NIGHT) {
      audio.night();
      audio.growl();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { mx: 0, my: 0, gather: false, attack: false, build: null, eat: false, click: null });
      return;
    }
    const events = world.step(STEP, stepInput());
    playEvents(events);
    // Fire crackle while standing near a lit campfire.
    const nearFire = world.state.builds.some(
      (b) => b.kind === 'fire' && Math.hypot(b.x - world.state.player.x, b.y - world.state.player.y) < 200,
    );
    if (nearFire) audio.startCrackle();
    else audio.stopCrackle();
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClick();
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, world.daylight());
  }

  // Leaving the tab pauses a running game rather than letting wolves bite unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberhollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
