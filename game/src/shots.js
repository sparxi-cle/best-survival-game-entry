// The screenshot scenes behind ?shot=day|build|night|end. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (walk to the nearest tree, rock or berry bush and gather it; build a
// campfire and a shelter once the wood and stone are in hand; stand by the fire
// when night comes), so the frame is what a short game really looks like and the
// same seed always gives the same frame.
import { BUILD, STEP } from './config.js';
import { EVENT_BUILD } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestResource(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  for (const r of state.resources) {
    if (r.kind === 'bush' && !r.hasBerries) continue;
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

function toward(state, x, y) {
  const p = state.player;
  const d = dist(p.x, p.y, x, y);
  if (d < 6) return { mx: 0, my: 0 };
  return { mx: (x - p.x) / d, my: (y - p.y) / d };
}

/** Candidate camp spots, cycled when a build fails for want of room. */
const ANCHORS = [
  { x: 640, y: 420 },
  { x: 500, y: 300 },
  { x: 780, y: 300 },
  { x: 500, y: 520 },
  { x: 780, y: 520 },
];
let anchorIdx = 0;
let lastBuildKind = null;
let lastEvents = 0;

/** Try to build `kind` at the current anchor: walk there first, build once there. */
function buildAt(state, kind) {
  const input = { mx: 0, my: 0, gather: false, attack: false, build: null, eat: false, click: null };
  const anchor = ANCHORS[anchorIdx % ANCHORS.length];
  const move = toward(state, anchor.x, anchor.y);
  if (move.mx !== 0 || move.my !== 0) {
    input.mx = move.mx;
    input.my = move.my;
    lastBuildKind = null;
    return input;
  }
  if (lastBuildKind === kind && !(lastEvents & EVENT_BUILD)) {
    // The last build attempt failed (no room): try the next camp spot.
    anchorIdx += 1;
    lastBuildKind = null;
    return input;
  }
  input.build = kind;
  lastBuildKind = kind;
  return input;
}

/** The autopilot's one input for this step. `mode` is 'play' or 'end'. */
function autopilot(state, mode) {
  const p = state.player;
  const input = { mx: 0, my: 0, gather: false, attack: false, build: null, eat: false, click: null };
  const night = state.timeOfDay >= 75;
  const fire = state.builds.find((b) => b.kind === 'fire');
  const shelter = state.builds.find((b) => b.kind === 'shelter');

  if (mode === 'end' && night && state.day >= 3) {
    // A keeper who has lasted two nights and gives up on the third: walks
    // straight at the wolves, never swings, never eats.
    if (state.wolves.length > 0) {
      let w = state.wolves[0];
      let bestD = Infinity;
      for (const wolf of state.wolves) {
        const d = dist(p.x, p.y, wolf.x, wolf.y);
        if (d < bestD) {
          bestD = d;
          w = wolf;
        }
      }
      const move = toward(state, w.x, w.y);
      input.mx = move.mx;
      input.my = move.my;
    }
    return input;
  }

  // Eat when hungry and food is in hand.
  if (p.hunger < 45 && p.inv.food > 0) {
    input.eat = true;
    return input;
  }
  // Build a campfire once the wood and stone are in hand, near the clearing.
  if (!fire && p.inv.wood >= BUILD.fire.wood && p.inv.stone >= BUILD.fire.stone) {
    return buildAt(state, 'fire');
  }
  // Then a shelter, once there is wood and stone to spare.
  if (fire && !shelter && p.inv.wood >= BUILD.shelter.wood && p.inv.stone >= BUILD.shelter.stone) {
    return buildAt(state, 'shelter');
  }
  // Once the camp stands and dusk nears, wait by the fire for the night.
  if (fire && shelter && state.timeOfDay >= 55 && !night) {
    const dFire = dist(p.x, p.y, fire.x, fire.y);
    if (dFire > 70) {
      const move = toward(state, fire.x, fire.y);
      input.mx = move.mx;
      input.my = move.my;
    }
    return input;
  }
  // At night, stand by the fire and swing at any wolf that gets close.
  if (night && fire) {
    const dFire = dist(p.x, p.y, fire.x, fire.y);
    if (dFire > 70) {
      const move = toward(state, fire.x, fire.y);
      input.mx = move.mx;
      input.my = move.my;
      return input;
    }
    for (const w of state.wolves) {
      if (dist(p.x, p.y, w.x, w.y) < 78) {
        input.attack = true;
        input.click = { x: w.x, y: w.y };
        return input;
      }
    }
    return input;
  }
  // Otherwise gather the nearest thing worth gathering.
  const target = nearestResource(state);
  if (!target) return input;
  const d = dist(p.x, p.y, target.x, target.y);
  if (d < 60) {
    input.gather = true;
    return input;
  }
  const move = toward(state, target.x, target.y);
  input.mx = move.mx;
  input.my = move.my;
  return input;
}

function runFor(world, seconds, mode) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    lastEvents = world.step(SAMPLE, autopilot(world.state, mode));
  }
}

function runUntil(world, predicate, maxSeconds, mode) {
  const steps = Math.floor(maxSeconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    if (world.state.over) break;
    if (predicate(world.state)) break;
    lastEvents = world.step(SAMPLE, autopilot(world.state, mode));
  }
}

/**
 * Set `world` to the named scene (day, build, night or end; any other name is the
 * title scene) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  anchorIdx = 0;
  lastBuildKind = null;
  lastEvents = 0;
  if (name === 'day') {
    runFor(world, 14, 'play');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'build') {
    runUntil(world, (s) => s.builds.length >= 2 && s.timeOfDay >= 68, 90, 'play');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    runUntil(world, (s) => s.builds.length >= 2 && s.timeOfDay >= 68, 90, 'play');
    runUntil(world, (s) => s.timeOfDay >= 88, 60, 'play');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    runUntil(world, (s) => s.over, 420, 'end');
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.day - 1 };
  }
  runFor(world, 5, 'play');
  return { screen: SCREEN_TITLE, best: 0 };
}
