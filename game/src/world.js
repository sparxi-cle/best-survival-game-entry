// Emberhollow's rules and state, with no drawing and no browser in it: the player,
// the gatherable trees, rocks and berry bushes, the campfires and shelters you
// build, the wolves that come at night, hunger and health, day and night, score.
// step() advances one fixed step and returns what happened as bit flags, so the
// caller can react (sound, announcements) without the world knowing about screens.

import {
  BUILD,
  DAY_LENGTH,
  EAT_HUNGER,
  FIELD,
  GATHER,
  NIGHT_START,
  PLAYER,
  SCORE,
  WOLF,
  WORLD_GEN,
} from './config.js';

export const EVENT_GATHER = 1;
export const EVENT_BUILD = 2;
export const EVENT_EAT = 4;
export const EVENT_HIT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_DAY = 32;
export const EVENT_NIGHT = 64;
export const EVENT_OVER = 128;

const MARGIN = 28;
const MAX_FIRES = 3;
const MAX_SHELTERS = 2;
const MAX_WOLVES = 4;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const state = {
    player: {
      x: FIELD.width / 2,
      y: FIELD.height / 2,
      facing: -Math.PI / 2,
      hp: PLAYER.maxHp,
      hunger: PLAYER.maxHunger,
      inv: { wood: 0, stone: 0, food: 0 },
      attackCd: 0,
      hurtCd: 0,
      gatherT: 0,
      swingT: 0,
    },
    resources: [],
    builds: [],
    wolves: [],
    floaters: [],
    day: 1,
    timeOfDay: 10,
    elapsed: 0,
    score: 0,
    gathered: 0,
    wolvesKilled: 0,
    message: '',
    messageT: 0,
    over: false,
    wasNight: false,
  };

  function scatter(kind, count) {
    for (let i = 0; i < count; i += 1) {
      const x = 70 + random() * (FIELD.width - 140);
      const y = 90 + random() * (FIELD.height - 170);
      if (dist(x, y, FIELD.width / 2, FIELD.height / 2) < 120) continue;
      state.resources.push({ kind, x, y, hitsLeft: GATHER[kind].hits, hasBerries: true });
    }
  }

  function reset() {
    const p = state.player;
    p.x = FIELD.width / 2;
    p.y = FIELD.height / 2 + 40;
    p.facing = -Math.PI / 2;
    p.hp = PLAYER.maxHp;
    p.hunger = PLAYER.maxHunger;
    p.inv = { wood: 0, stone: 0, food: 0 };
    p.attackCd = 0;
    p.hurtCd = 0;
    p.gatherT = 0;
    p.swingT = 0;
    state.resources = [];
    state.builds = [];
    state.wolves = [];
    state.floaters = [];
    state.day = 1;
    state.timeOfDay = 10;
    state.elapsed = 0;
    state.score = 0;
    state.gathered = 0;
    state.wolvesKilled = 0;
    state.message = 'Day 1 — gather wood, stone and berries before dark.';
    state.messageT = 5;
    state.over = false;
    state.wasNight = false;
    scatter('tree', WORLD_GEN.trees);
    scatter('rock', WORLD_GEN.rocks);
    scatter('bush', WORLD_GEN.bushes);
  }

  function say(text, seconds = 4) {
    state.message = text;
    state.messageT = seconds;
  }

  function floater(x, y, text) {
    state.floaters.push({ x, y, text, t: 1.2 });
  }

  function nearestResource(range) {
    const p = state.player;
    let best = null;
    let bestD = range;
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

  function spotClear(x, y) {
    for (const r of state.resources) if (dist(x, y, r.x, r.y) < 56) return false;
    for (const b of state.builds) if (dist(x, y, b.x, b.y) < 70) return false;
    return x > 60 && x < FIELD.width - 60 && y > 90 && y < FIELD.height - 60;
  }

  function spawnWolves() {
    const count = Math.min(state.day + 1, MAX_WOLVES);
    for (let i = 0; i < count; i += 1) {
      const side = Math.floor(random() * 4);
      const x = side === 0 ? 30 : side === 1 ? FIELD.width - 30 : 40 + random() * (FIELD.width - 80);
      const y = side === 2 ? 60 : side === 3 ? FIELD.height - 30 : 60 + random() * (FIELD.height - 120);
      state.wolves.push({ x, y, hp: WOLF.hp, biteCd: 0, angle: 0 });
    }
  }

  function dawn() {
    for (const r of state.resources) if (r.kind === 'bush') r.hasBerries = true;
    const trees = state.resources.filter((r) => r.kind === 'tree').length;
    if (trees < WORLD_GEN.trees) scatter('tree', 2);
    state.wolves = [];
  }

  function tryBuild(kind) {
    const cost = BUILD[kind];
    const p = state.player;
    const inv = p.inv;
    if (inv.wood < cost.wood || inv.stone < cost.stone) {
      say(`Need ${cost.wood} wood and ${cost.stone} stone for a ${kind === 'fire' ? 'campfire' : 'shelter'}.`);
      return false;
    }
    const limit = kind === 'fire' ? MAX_FIRES : MAX_SHELTERS;
    if (state.builds.filter((b) => b.kind === kind).length >= limit) {
      say(kind === 'fire' ? 'Three campfires is enough light.' : 'Two shelters is enough rest.');
      return false;
    }
    const x = p.x + Math.cos(p.facing) * 58;
    const y = p.y + Math.sin(p.facing) * 58;
    if (!spotClear(x, y)) {
      say('No room to build here — step into the open.');
      return false;
    }
    inv.wood -= cost.wood;
    inv.stone -= cost.stone;
    state.builds.push({ kind, x, y });
    floater(x, y - 30, kind === 'fire' ? 'Campfire lit!' : 'Shelter raised!');
    say(kind === 'fire' ? 'Campfire lit — its light keeps the wolves back.' : 'Shelter raised — rest beside it to heal.');
    return true;
  }

  function tryEat() {
    const p = state.player;
    if (p.inv.food <= 0) {
      say('No food — pick berries from a bush.');
      return false;
    }
    if (p.hunger >= PLAYER.maxHunger) {
      say('Already full.');
      return false;
    }
    p.inv.food -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + EAT_HUNGER);
    floater(p.x, p.y - 30, '+30 hunger');
    return true;
  }

  function gather(dt) {
    const p = state.player;
    const target = nearestResource(PLAYER.gatherRange);
    if (!target) {
      p.gatherT = 0;
      return 0;
    }
    p.facing = Math.atan2(target.y - p.y, target.x - p.x);
    p.gatherT += dt;
    if (p.gatherT < PLAYER.gatherTime) return 0;
    p.gatherT = 0;
    const g = GATHER[target.kind];
    p.inv.wood += g.wood;
    p.inv.stone += g.stone;
    p.inv.food += g.food;
    state.gathered += 1;
    state.score += SCORE.perGather;
    target.hitsLeft -= 1;
    if (target.kind === 'bush') {
      target.hasBerries = false;
      floater(target.x, target.y - 24, '+3 berries');
    } else if (target.hitsLeft <= 0) {
      state.resources.splice(state.resources.indexOf(target), 1);
      floater(target.x, target.y - 24, target.kind === 'tree' ? '+2 wood' : '+2 stone');
    } else {
      floater(target.x, target.y - 24, target.kind === 'tree' ? '+2 wood' : '+2 stone');
    }
    return EVENT_GATHER;
  }

  function attack(click) {
    const p = state.player;
    if (p.attackCd > 0) return 0;
    p.attackCd = PLAYER.attackCooldown;
    p.swingT = 0.25;
    if (click) p.facing = Math.atan2(click.y - p.y, click.x - p.x);
    let events = 0;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const w = state.wolves[i];
      const d = dist(p.x, p.y, w.x, w.y);
      if (d > PLAYER.attackRange + WOLF.radius) continue;
      const ang = Math.atan2(w.y - p.y, w.x - p.x);
      let diff = Math.abs(ang - p.facing);
      if (diff > Math.PI) diff = 2 * Math.PI - diff;
      if (diff > PLAYER.attackArc) continue;
      w.hp -= 1;
      if (w.hp <= 0) {
        state.wolves.splice(i, 1);
        state.wolvesKilled += 1;
        state.score += SCORE.perWolf;
        p.inv.food += WOLF.foodDrop;
        floater(w.x, w.y - 20, `Wolf driven off! +${WOLF.foodDrop} meat`);
        events |= EVENT_WOLF_DOWN;
      }
    }
    return events;
  }

  function stepWolves(dt) {
    const p = state.player;
    let events = 0;
    for (const w of state.wolves) {
      if (w.biteCd > 0) w.biteCd -= dt;
      // A lit campfire holds wolves at bay: they circle its edge instead of closing in.
      let heldByFire = null;
      for (const b of state.builds) {
        if (b.kind !== 'fire') continue;
        if (dist(w.x, w.y, b.x, b.y) < WOLF.fireKeepOut + 30) {
          heldByFire = b;
          break;
        }
      }
      let tx;
      let ty;
      if (heldByFire) {
        const a = Math.atan2(w.y - heldByFire.y, w.x - heldByFire.x) + dt * 0.5;
        tx = heldByFire.x + Math.cos(a) * WOLF.fireKeepOut;
        ty = heldByFire.y + Math.sin(a) * WOLF.fireKeepOut;
      } else {
        tx = p.x;
        ty = p.y;
      }
      const d = dist(w.x, w.y, tx, ty);
      if (d > 4) {
        const vx = ((tx - w.x) / d) * WOLF.speed * dt;
        const vy = ((ty - w.y) / d) * WOLF.speed * dt;
        w.x += vx;
        w.y += vy;
        w.angle = Math.atan2(vy, vx);
      }
      const pd = dist(w.x, w.y, p.x, p.y);
      if (pd < PLAYER.radius + WOLF.radius + 4 && w.biteCd <= 0 && p.hurtCd <= 0) {
        w.biteCd = WOLF.biteCooldown;
        p.hurtCd = PLAYER.hurtCooldown;
        p.hp -= WOLF.bite;
        // Knock the player a step back from the bite.
        p.x = Math.min(FIELD.width - MARGIN, Math.max(MARGIN, p.x + ((p.x - w.x) / (pd || 1)) * 26));
        p.y = Math.min(FIELD.height - MARGIN, Math.max(MARGIN, p.y + ((p.y - w.y) / (pd || 1)) * 26));
        events |= EVENT_HIT;
        if (p.hp <= 0) {
          p.hp = 0;
          state.over = true;
          events |= EVENT_OVER;
        }
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` is { mx, my, gather, attack, build, eat, click } where
   * mx/my is a -1..1 steering vector, build is 'fire' | 'shelter' | null, and click
   * is { x, y } in world coordinates (or null) for aiming the swing.
   */
  function step(dt, input) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.elapsed += dt;
    state.timeOfDay += dt;

    if (state.timeOfDay >= DAY_LENGTH) {
      state.timeOfDay -= DAY_LENGTH;
      state.day += 1;
      state.score += SCORE.perDay;
      dawn();
      say(`Day ${state.day} — the hollow is yours again. For now.`);
      events |= EVENT_DAY;
    }
    const night = state.timeOfDay >= NIGHT_START;
    if (night && !state.wasNight) {
      spawnWolves();
      say('Night falls — wolves stir in the dark. Stay near the fire!');
      events |= EVENT_NIGHT;
    }
    state.wasNight = night;

    // Movement.
    const len = Math.hypot(input.mx, input.my);
    if (len > 0.01) {
      const nx = input.mx / Math.max(1, len);
      const ny = input.my / Math.max(1, len);
      p.x = Math.min(FIELD.width - MARGIN, Math.max(MARGIN, p.x + nx * PLAYER.speed * dt));
      p.y = Math.min(FIELD.height - MARGIN, Math.max(MARGIN, p.y + ny * PLAYER.speed * dt));
      p.facing = Math.atan2(ny, nx);
    }
    if (p.attackCd > 0) p.attackCd -= dt;
    if (p.hurtCd > 0) p.hurtCd -= dt;
    if (p.swingT > 0) p.swingT -= dt;

    // Hunger and starvation.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDrain * dt;
      if (p.hp <= 0) {
        p.hp = 0;
        state.over = true;
        return events | EVENT_OVER;
      }
    }
    // Resting by a shelter slowly mends wounds.
    for (const b of state.builds) {
      if (b.kind === 'shelter' && dist(p.x, p.y, b.x, b.y) < BUILD.shelter.healRange) {
        p.hp = Math.min(PLAYER.maxHp, p.hp + PLAYER.shelterHeal * dt);
      }
    }

    if (input.eat && tryEat()) events |= EVENT_EAT;
    if (input.build && tryBuild(input.build)) events |= EVENT_BUILD;
    if (input.gather) events |= gather(dt);
    else p.gatherT = 0;
    if (input.attack) events |= attack(input.click);
    if (night) events |= stepWolves(dt);

    if (state.messageT > 0) state.messageT -= dt;
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      state.floaters[i].t -= dt;
      if (state.floaters[i].t <= 0) state.floaters.splice(i, 1);
    }
    return events;
  }

  /** 1 in full daylight, 0.3 in the deep night, easing through dusk and dawn. */
  function daylight() {
    const t = state.timeOfDay;
    if (t < NIGHT_START - 8) return 1;
    if (t < NIGHT_START) return 1 - ((t - (NIGHT_START - 8)) / 8) * 0.7;
    if (t < DAY_LENGTH - 8) return 0.3;
    return 0.3 + ((t - (DAY_LENGTH - 8)) / 8) * 0.7;
  }

  function isNight() {
    return state.timeOfDay >= NIGHT_START;
  }

  reset();
  return { state, reset, step, isNight, daylight };
}
