// Emberhollow's painter: the clearing, its trees, rocks and berry bushes, the
// campfires and shelters, the wolves, Wren the lantern-keeper, the day/night
// veil with its pools of lamplight, and the HUD. Everything is drawn from the
// world state plus the elapsed time, so the same state always paints the same
// frame. The playfield is a fixed 1280x720 logical area scaled to the window.

import { BUILD, DAY_LENGTH, FIELD, NIGHT_START, PALETTE, PLAYER, WOLF } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 0;
export const SCREEN_PLAY = 1;
export const SCREEN_PAUSED = 2;
export const SCREEN_OVER = 3;

const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Stable jitter in [-1, 1] from a position, so a rock keeps its shape every frame. */
function jitter(x, y, salt) {
  const v = Math.sin(x * 12.9898 + y * 78.233 + salt * 37.719) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const decorRandom = createRandom(20261201);
  const tufts = [];
  for (let i = 0; i < 160; i += 1) {
    tufts.push({ x: decorRandom() * FIELD.width, y: 70 + decorRandom() * (FIELD.height - 90), s: 3 + decorRandom() * 5 });
  }
  const flowers = [];
  for (let i = 0; i < 26; i += 1) {
    flowers.push({ x: decorRandom() * FIELD.width, y: 80 + decorRandom() * (FIELD.height - 110), c: ['#e8e0f0', '#f2c94c', '#e87a9a'][i % 3] });
  }
  const stars = [];
  for (let i = 0; i < 90; i += 1) {
    stars.push({ x: decorRandom() * FIELD.width, y: decorRandom() * FIELD.height * 0.6, r: 0.6 + decorRandom() * 1.4 });
  }

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.hudPanel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
  }

  function bar(x, y, w, h, frac, color, label, text) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 4);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(4, w * Math.min(1, Math.max(0, frac))), h, 4);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 6, y + h / 2 + 0.5);
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }

  function drawGround(state) {
    const t = state.timeOfDay;
    const day = t < NIGHT_START;
    ctx.fillStyle = day ? PALETTE.grassDay : PALETTE.grassNight;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // The worn clearing in the middle where Wren makes camp.
    ctx.fillStyle = day ? PALETTE.clearing : '#42563c';
    ctx.beginPath();
    ctx.ellipse(FIELD.width / 2, FIELD.height / 2 + 30, 260, 150, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.10)';
    for (const f of tufts) {
      ctx.fillRect(f.x, f.y, 2, f.s);
      ctx.fillRect(f.x + 3, f.y + 1, 2, f.s - 1);
    }
    for (const f of flowers) {
      ctx.fillStyle = f.c;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawTree(r, elapsed) {
    const sway = Math.sin(elapsed * 0.9 + r.x * 0.05) * 2;
    ctx.fillStyle = PALETTE.treeTrunk;
    ctx.fillRect(r.x - 4, r.y - 6, 8, 22);
    ctx.fillStyle = PALETTE.treeLeaf;
    ctx.beginPath();
    ctx.arc(r.x + sway, r.y - 26, 24, 0, Math.PI * 2);
    ctx.arc(r.x - 16 + sway, r.y - 12, 17, 0, Math.PI * 2);
    ctx.arc(r.x + 16 + sway, r.y - 12, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.treeLeafLight;
    ctx.beginPath();
    ctx.arc(r.x - 6 + sway, r.y - 30, 12, 0, Math.PI * 2);
    ctx.arc(r.x + 10 + sway, r.y - 18, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(r) {
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    const j = jitter(r.x, r.y, 1);
    ctx.moveTo(r.x - 20, r.y + 8);
    ctx.lineTo(r.x - 12 + j * 4, r.y - 12);
    ctx.lineTo(r.x + 8 + j * 4, r.y - 16);
    ctx.lineTo(r.x + 20, r.y + 2);
    ctx.lineTo(r.x + 12, r.y + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.rockDark;
    ctx.beginPath();
    ctx.moveTo(r.x - 12, r.y - 12);
    ctx.lineTo(r.x + 8, r.y - 16);
    ctx.lineTo(r.x + 20, r.y + 2);
    ctx.lineTo(r.x - 2, r.y + 4);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(r) {
    ctx.fillStyle = PALETTE.bushLeaf;
    ctx.beginPath();
    ctx.arc(r.x - 12, r.y, 14, 0, Math.PI * 2);
    ctx.arc(r.x + 12, r.y, 14, 0, Math.PI * 2);
    ctx.arc(r.x, r.y - 10, 15, 0, Math.PI * 2);
    ctx.fill();
    if (r.hasBerries) {
      ctx.fillStyle = PALETTE.berry;
      for (let i = 0; i < 5; i += 1) {
        const bx = r.x - 14 + i * 7 + jitter(r.x, r.y, i + 2) * 3;
        const by = r.y - 12 + jitter(r.x, r.y, i + 5) * 8;
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFire(b, elapsed) {
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(b.x + Math.cos(a) * 20, b.y + Math.sin(a) * 13, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = PALETTE.treeTrunk;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(b.x - 12, b.y + 4);
    ctx.lineTo(b.x + 12, b.y - 4);
    ctx.moveTo(b.x - 12, b.y - 4);
    ctx.lineTo(b.x + 12, b.y + 4);
    ctx.stroke();
    // Flames, flickering with elapsed time.
    const f1 = Math.sin(elapsed * 9 + b.x) * 3;
    const f2 = Math.sin(elapsed * 13 + b.y) * 2;
    ctx.fillStyle = PALETTE.fireOuter;
    ctx.beginPath();
    ctx.moveTo(b.x - 13, b.y + 2);
    ctx.quadraticCurveTo(b.x - 10 + f1, b.y - 26, b.x + f2, b.y - 34);
    ctx.quadraticCurveTo(b.x + 10 + f1, b.y - 24, b.x + 13, b.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireMid;
    ctx.beginPath();
    ctx.moveTo(b.x - 8, b.y + 2);
    ctx.quadraticCurveTo(b.x - 6 + f2, b.y - 16, b.x + f1, b.y - 24);
    ctx.quadraticCurveTo(b.x + 7 + f2, b.y - 14, b.x + 8, b.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.arc(b.x + f1 * 0.5, b.y - 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(b) {
    ctx.fillStyle = PALETTE.shelterWood;
    ctx.beginPath();
    ctx.moveTo(b.x - 34, b.y + 18);
    ctx.lineTo(b.x, b.y - 30);
    ctx.lineTo(b.x + 34, b.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.shelterRoof;
    ctx.beginPath();
    ctx.moveTo(b.x - 34, b.y + 18);
    ctx.lineTo(b.x, b.y - 30);
    ctx.lineTo(b.x + 12, b.y - 8);
    ctx.lineTo(b.x - 22, b.y + 18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2a1c10';
    ctx.beginPath();
    ctx.moveTo(b.x - 10, b.y + 18);
    ctx.lineTo(b.x, b.y - 6);
    ctx.lineTo(b.x + 10, b.y + 18);
    ctx.closePath();
    ctx.fill();
  }

  function drawWolf(w, night) {
    ctx.save();
    ctx.translate(w.x, w.y);
    ctx.rotate(w.angle);
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.lineTo(-32, -6);
    ctx.lineTo(-30, 4);
    ctx.closePath();
    ctx.fill();
    // Head and ears.
    ctx.beginPath();
    ctx.arc(20, 0, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(14, -8);
    ctx.lineTo(17, -16);
    ctx.lineTo(21, -8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // Eyes glow in the dark.
    ctx.fillStyle = PALETTE.wolfEye;
    const ex = w.x + Math.cos(w.angle) * 24;
    const ey = w.y + Math.sin(w.angle) * 24;
    const px = -Math.sin(w.angle) * 4;
    const py = Math.cos(w.angle) * 4;
    ctx.beginPath();
    ctx.arc(ex + px, ey + py, night ? 3 : 2, 0, Math.PI * 2);
    ctx.arc(ex - px, ey - py, night ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawPlayer(p, elapsed) {
    const bob = Math.sin(elapsed * 6) * 1.5;
    // Lantern glow in hand.
    const lx = p.x + Math.cos(p.facing) * 22;
    const ly = p.y + Math.sin(p.facing) * 22 + bob;
    const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(lx, ly, 46, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.playerCloak;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 18 + bob);
    ctx.quadraticCurveTo(p.x + 15, p.y + 2, p.x + 12, p.y + 16 + bob);
    ctx.quadraticCurveTo(p.x, p.y + 20 + bob, p.x - 12, p.y + 16 + bob);
    ctx.quadraticCurveTo(p.x - 15, p.y + 2, p.x, p.y - 18 + bob);
    ctx.fill();
    // Hood.
    ctx.fillStyle = PALETTE.playerHood;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 12 + bob, 10, 0, Math.PI * 2);
    ctx.fill();
    // Face shadow with two eyes toward the facing direction.
    ctx.fillStyle = '#1d1206';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * 4, p.y - 12 + bob + Math.sin(p.facing) * 4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * 6, p.y - 13 + bob + Math.sin(p.facing) * 5, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // Lantern.
    ctx.fillStyle = '#3a2c12';
    ctx.beginPath();
    ctx.arc(lx, ly, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(lx, ly, 3.5, 0, Math.PI * 2);
    ctx.fill();
    // Swing arc while the axe is out.
    if (p.swingT > 0) {
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 52, p.facing - 1.0, p.facing + 1.0);
      ctx.stroke();
    }
    // Hurt flash.
    if (p.hurtCd > 0.5) {
      ctx.strokeStyle = 'rgba(212, 61, 78, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Gathering progress ring.
    if (p.gatherT > 0) {
      ctx.strokeStyle = 'rgba(242, 234, 216, 0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(p.x, p.y - 30, 12, -Math.PI / 2, -Math.PI / 2 + (p.gatherT / 0.45) * Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawNight(state, daylight) {
    const dark = 1 - daylight;
    if (dark <= 0.01) return;
    // Stars and moon first, then the veil, then warm light pools over it.
    if (state.timeOfDay >= NIGHT_START) {
      ctx.fillStyle = `rgba(240, 240, 255, ${0.7 * dark})`;
      for (const s of stars) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8e4d0';
      ctx.beginPath();
      ctx.arc(FIELD.width - 120, 90, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cfc8a8';
      ctx.beginPath();
      ctx.arc(FIELD.width - 128, 84, 6, 0, Math.PI * 2);
      ctx.arc(FIELD.width - 112, 98, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = `rgba(8, 12, 34, ${0.62 * dark})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Warm pools of light: the lantern and every campfire.
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lights = [{ x: state.player.x, y: state.player.y, r: 150 }];
    for (const b of state.builds) {
      if (b.kind === 'fire') lights.push({ x: b.x, y: b.y, r: BUILD.fire.light + 30 });
    }
    for (const l of lights) {
      const g = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
      g.addColorStop(0, `rgba(255, 190, 90, ${0.5 * dark})`);
      g.addColorStop(1, 'rgba(255, 190, 90, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawHud(state, daylight, best) {
    const p = state.player;
    panel(0, 0, FIELD.width, 64);
    // Day and the sun/moon dial.
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `bold 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`DAY ${state.day}`, 18, 24);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    const phase = state.timeOfDay >= NIGHT_START ? 'Night' : state.timeOfDay > NIGHT_START - 10 ? 'Dusk' : 'Daylight';
    ctx.fillText(phase, 18, 48);
    // Dial: a dot travels the rim once per day; sun by day, moon by night.
    const dcx = 128;
    const dcy = 32;
    ctx.strokeStyle = PALETTE.hudMuted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dcx, dcy, 20, 0, Math.PI * 2);
    ctx.stroke();
    const ang = (state.timeOfDay / DAY_LENGTH) * Math.PI * 2 - Math.PI / 2;
    const night = state.timeOfDay >= NIGHT_START;
    ctx.fillStyle = night ? '#e8e4d0' : PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(dcx + Math.cos(ang) * 20, dcy + Math.sin(ang) * 20, night ? 6 : 8, 0, Math.PI * 2);
    ctx.fill();
    // Health and hunger bars.
    bar(168, 12, 250, 18, p.hp / PLAYER.maxHp, PALETTE.hpBar, 'HEALTH', `${Math.ceil(p.hp)}`);
    bar(168, 38, 250, 18, p.hunger / PLAYER.maxHunger, PALETTE.hungerBar, 'HUNGER', `${Math.ceil(p.hunger)}`);
    // Inventory: wood, stone, food.
    const inv = p.inv;
    ctx.font = `bold 17px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.hudText;
    const items = [
      { label: 'Wood', n: inv.wood, color: '#a8763e' },
      { label: 'Stone', n: inv.stone, color: '#9a9aa2' },
      { label: 'Food', n: inv.food, color: '#d43d4e' },
    ];
    let ix = 448;
    for (const item of items) {
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(ix + 8, 32, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.hudText;
      ctx.fillText(`${item.label} ${item.n}`, ix + 22, 32);
      ix += 118;
    }
    // Score and best.
    ctx.textAlign = 'right';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(`SCORE ${state.score}`, FIELD.width - 18, 24);
    ctx.font = `14px ${FONT}`;
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.fillText(`Best: ${best} day${best === 1 ? '' : 's'}`, FIELD.width - 18, 48);
    // Controls strip.
    panel(0, 70, FIELD.width, 26);
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `14px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(
      'WASD / arrows move  •  click ground to walk  •  E gather  •  Space swing  •  1 Campfire (3 wood, 2 stone)  •  2 Shelter (5 wood, 2 stone)  •  3 Eat  •  P pause  •  M sound',
      FIELD.width / 2,
      83,
    );
    // Message line.
    if (state.messageT > 0) {
      ctx.globalAlpha = Math.min(1, state.messageT);
      ctx.fillStyle = PALETTE.title;
      ctx.font = `bold 21px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(state.message, FIELD.width / 2, 132);
      ctx.globalAlpha = 1;
    }
    // Floaters.
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'center';
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.t);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(f.text, f.x, f.y - (1.2 - f.t) * 26);
    }
    ctx.globalAlpha = 1;
  }

  function overlay(title, lines, hint) {
    ctx.fillStyle = 'rgba(8, 10, 8, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText(title, FIELD.width / 2, 210);
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = `22px ${FONT}`;
    let y = 290;
    for (const line of lines) {
      ctx.fillText(line, FIELD.width / 2, y);
      y += 36;
    }
    ctx.fillStyle = PALETTE.hudMuted;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(hint, FIELD.width / 2, y + 30);
  }

  function draw(state, screen, best, daylightValue) {
    fit();
    const elapsed = state.elapsed;
    const night = state.timeOfDay >= NIGHT_START;
    drawGround(state);
    // Draw order: bushes and rocks under trees, builds, wolves, player on top.
    for (const r of state.resources) {
      if (r.kind === 'bush') drawBush(r);
      else if (r.kind === 'rock') drawRock(r);
    }
    for (const b of state.builds) {
      if (b.kind === 'shelter') drawShelter(b);
    }
    for (const r of state.resources) {
      if (r.kind === 'tree') drawTree(r, elapsed);
    }
    for (const b of state.builds) {
      if (b.kind === 'fire') drawFire(b, elapsed);
    }
    for (const w of state.wolves) drawWolf(w, night);
    drawPlayer(state.player, elapsed);
    drawNight(state, daylightValue);
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_PAUSED) {
      // Keep the world visible behind the overlay on title/pause; darken fully on game over.
      if (screen === SCREEN_OVER) {
        ctx.fillStyle = 'rgba(8, 10, 8, 0.55)';
        ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      }
    }
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) drawHud(state, daylightValue, best);
    if (screen === SCREEN_TITLE) {
      overlay('EMBERHOLLOW', [
        'You are Wren, keeper of the last lantern in the hollow.',
        'Gather wood, stone and berries while the sun is up.',
        'Build a campfire — its light holds the wolves back.',
        'Raise a shelter to mend your wounds. Eat, or starve.',
        'How many nights can you last?',
      ], best > 0 ? `Best run: ${best} day${best === 1 ? '' : 's'}  •  Click or press Space to begin` : 'Click or press Space to begin');
    } else if (screen === SCREEN_PAUSED) {
      overlay('PAUSED', ['The hollow waits for you.'], 'Press P or click to carry on');
    } else if (screen === SCREEN_OVER) {
      overlay('THE HOLLOW GOES DARK', [
        `You survived ${state.day} day${state.day === 1 ? '' : 's'} — score ${state.score}.`,
        `Wolves driven off: ${state.wolvesKilled}   •   Gathered: ${state.gathered}`,
        `Best run: ${best} day${best === 1 ? '' : 's'}`,
      ], 'Press R to try again');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw };
}
