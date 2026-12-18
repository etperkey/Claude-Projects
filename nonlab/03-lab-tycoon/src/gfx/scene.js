/**
 * The lab view: a 320x180 pixel-art room drawn from code, scaled up with hard
 * edges. It reads the game state and never changes it. Everything that moves
 * here (walking, bubbles, confetti) is decoration with its own clock.
 */
import { drawText, textWidth } from './font.js';
import { QUIPS } from '../content/people.js';
import { calendar, CFG } from '../sim/config.js';
import { avgMorale, gearWorks } from '../sim/formulas.js';

export const W = 320;
export const H = 180;

const SKIN = ['#f6d3b3', '#e8b98f', '#c98e62', '#9a623c', '#6b4226'];
const HAIR = ['#2b1d14', '#5a3a22', '#a8672f', '#d9b36a', '#1a1a22', '#b3442e'];
const SHIRT = ['#3fa7a3', '#d1495b', '#edae49', '#6c8ead', '#8e6bbf', '#66a35a'];

const C = {
  wall: '#2c3b5a', wallLo: '#263350', trim: '#1a2438', floorA: '#b9b3a2', floorB: '#aea896',
  benchTop: '#ece7d8', benchEdge: '#cfc9b8', benchFront: '#566579', benchDark: '#465466',
  steel: '#9aa7b5', steelDark: '#6d7a88', steelLite: '#c8d2dc', ink: '#141a26', white: '#f4f4ee',
  teal: '#2fd6c0', red: '#ff5d5d', gold: '#ffd166', green: '#7bd88f', cork: '#a9744a', corkDark: '#8a5c38',
  wood: '#7a5234', woodLite: '#96683f',
};

const R = (ctx, color, x, y, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w | 0, h | 0);
};

// ───────────────────────────── people

/** A 20x30 scientist: big head, lab coat, pen in the pocket. */
const BODY = [
  '......hhhhhhhh......',
  '....hhhhhhhhhhhh....',
  '...hhhhhhhhhhhhhh...',
  '...hhhhhhhhhhhhhh...',
  '...hhsssssssssshh...',
  '...hssssssssssssh...',
  '...sssessssssesss...',
  '...sssessssssesss...',
  '...ssssssssssssss...',
  '....ssssmmmmssss....',
  '....ssssssssssss....',
  '.....ssssssssss.....',
  '.......ssssss.......',
  '....wwwwttttwwww....',
  '...wwwwwwttwwwwww...',
  '..wwwwwwwttwwwwwww..',
  '..wwcwwwwwwwwwwcww..',
  '..wwcwwwwwwwwwwcww..',
  '..wwcwwwwwwwwkwcww..',
  '..wwcwwwwwwwwwwcww..',
  '..wwcwwwwwwwwwwcww..',
  '..sscwwwwwwwwwwcss..',
  '..ss.wwwwwwwwww.ss..',
  '.....wwwwwwwwww.....',
  '.....wwwwwwwwww.....',
  '.....pppp..pppp.....',
  '.....pppp..pppp.....',
  '.....pppp..pppp.....',
  '.....pppp..pppp.....',
  '....bbbbb..bbbbb....',
];
const HANDS_UP = '..sscwwwwwwwwwwcss..';
const NO_HANDS = '.....wwwwwwwwww.....';
const WALK_LEG = '....pppp....pppp....';
const WALK_SHOE = '...bbbbb....bbbbb...';

/** Hair styles replace rows of the body: short, long, top-knot, and glasses. */
const STYLES = [
  null,
  {
    4: '..hhhsssssssssshhh..',
    5: '..hhsssssssssssshh..',
    6: '..hsssessssssesssh..',
    7: '..hsssessssssesssh..',
    8: '..hssssssssssssssh..',
    9: '..hhssssmmmmsssshh..',
    10: '..hhsssssssssssshh..',
    11: '..hhhsssssssssshhh..',
    12: '..hhh..ssssss..hhh..',
    13: '..hhwwwwttttwwwwhh..',
  },
  { '-2': '........hhhh........', '-1': '.......hhhhhh.......' },
  {
    0: '....................',
    1: '.....hhhhhhhhhh.....',
    3: '...hhsssssssssshh...',
    4: '...hssssssssssssh...',
    5: '...ssssssssssssss...',
    6: '...sggggssssggggs...',
    7: '...sgsegssssgesgs...',
    8: '...sggggssssggggs...',
  },
];

function personColors(look, opts = {}) {
  return {
    h: opts.hair || HAIR[look.hair % HAIR.length],
    s: SKIN[look.skin % SKIN.length],
    e: '#1b1b22',
    m: '#a8504a',
    g: '#30343f',
    w: opts.coat || C.white,
    c: opts.coatShade || '#cdd2d8',
    t: opts.shirt || SHIRT[look.shirt % SHIRT.length],
    k: opts.pen || '#d1495b',
    p: '#39415a',
    b: '#1c2030',
  };
}

export const PW = 20;
export const PH = 30;

/**
 * Draw a person with their top-left at (x, y). `rows` limits how much of the
 * body is drawn (used for portraits and for heads resting on benches).
 */
export function drawPerson(ctx, x, y, look, pose = 'stand', frame = 0, opts = {}) {
  const col = personColors(look, opts);
  const style = STYLES[look.style % STYLES.length] || {};
  const maxRow = opts.rows || BODY.length;
  const bob = pose === 'walk' && frame ? -1 : 0;
  for (const k of ['-2', '-1']) if (style[k]) row(ctx, style[k], x, y + Number(k) + bob, col);
  for (let r = 0; r < maxRow; r++) {
    let line = style[r] || BODY[r];
    if (pose === 'walk' && frame && r >= 25) line = r === 29 ? WALK_SHOE : WALK_LEG;
    if (pose === 'work' && frame) {
      if (r === 19 || r === 20) line = HANDS_UP;
      if (r === 21 || r === 22) line = NO_HANDS;
    }
    row(ctx, line, x, y + r + (r < 25 ? bob : 0), col);
  }
}

function row(ctx, line, x, y, col) {
  for (let i = 0; i < line.length; i++) {
    const c = col[line[i]];
    if (c) {
      ctx.fillStyle = c;
      ctx.fillRect(x + i, y, 1, 1);
    }
  }
}

/** A head-and-shoulders portrait for the staff list. */
export function drawFace(canvas, look, opts) {
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 24, canvas.height / 24);
  drawPerson(ctx, 2, 5, look, 'stand', 0, { ...opts, rows: 19 });
  ctx.restore();
}

// ───────────────────────────── room furniture

/** Where people stand (top-left of the sprite): three behind the back bench, five behind the front one. */
const SPOTS = [
  { x: 80, y: 90 }, { x: 98, y: 128 }, { x: 128, y: 90 }, { x: 122, y: 128 },
  { x: 152, y: 90 }, { x: 165, y: 128 }, { x: 189, y: 128 }, { x: 213, y: 128 },
];
const COFFEE = { x: 276, y: 86 };
const DOOR = { x: 272, y: 78 };
const PI_AT = { desk: { x: 6, y: 136 }, bench: { x: 237, y: 128 }, mentor: { x: 224, y: 114 } };

function sky(ctx, s, t) {
  const { cal } = calendar(s.month);
  const day = 0.5 + 0.5 * Math.sin(t / 9000);
  const mix = (a, b, f) => a + (b - a) * f;
  const night = [13, 22, 44];
  const noon = cal >= 11 || cal <= 1 ? [176, 196, 214] : [126, 196, 240];
  const dusk = [240, 150, 96];
  let rgb;
  if (day > 0.5) rgb = noon.map((v, i) => mix(dusk[i], v, (day - 0.5) * 2));
  else rgb = night.map((v, i) => mix(v, dusk[i], day * 2));
  const x = 12, y = 20, w = 44, h = 36;
  R(ctx, `rgb(${rgb.map((v) => v | 0).join(',')})`, x, y, w, h);
  if (day < 0.35) {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 9; i++) {
      if ((i + ((t / 700) | 0)) % 4) ctx.fillRect(x + ((i * 17 + 5) % w), y + ((i * 11 + 3) % 20), 1, 1);
    }
    R(ctx, '#f3efd2', x + 33, y + 4, 4, 4);
    R(ctx, `rgb(${rgb.map((v) => v | 0).join(',')})`, x + 35, y + 4, 2, 2);
  } else if (day > 0.6 && cal >= 4 && cal <= 8) {
    R(ctx, '#ffe58a', x + 32, y + 4, 5, 5);
  }
  // The building across the quad, and its windows (somebody is always still there).
  R(ctx, '#3b4763', x + 26, y + 16, 18, 20);
  for (let i = 0; i < 6; i++) {
    const lit = day < 0.5 && (i * 7 + s.month) % 3 !== 0;
    R(ctx, lit ? '#ffd98a' : '#55627f', x + 28 + (i % 3) * 5, y + 19 + ((i / 3) | 0) * 7, 3, 4);
  }
  // A tree for the season.
  const winter = cal === 11 || cal <= 1;
  const spring = cal >= 2 && cal <= 4;
  const autumn = cal >= 8 && cal <= 10;
  R(ctx, '#5b4030', x + 9, y + 20, 3, 16);
  if (winter) {
    R(ctx, '#5b4030', x + 5, y + 16, 1, 6);
    R(ctx, '#5b4030', x + 14, y + 14, 1, 8);
    R(ctx, '#5b4030', x + 6, y + 21, 9, 1);
  } else {
    const leaf = spring ? '#7fcf7a' : autumn ? '#e08a3c' : '#3f9b57';
    R(ctx, leaf, x + 3, y + 12, 15, 10);
    R(ctx, leaf, x + 5, y + 9, 11, 4);
    if (spring) {
      R(ctx, '#ffb7d5', x + 6, y + 13, 2, 2);
      R(ctx, '#ffb7d5', x + 13, y + 16, 2, 2);
      R(ctx, '#ffb7d5', x + 10, y + 10, 2, 2);
    }
    if (autumn) R(ctx, '#c8572c', x + 12, y + 13, 4, 3);
  }
  R(ctx, winter ? '#eef3f8' : spring || !autumn ? '#4f8f4a' : '#8a7a3c', x, y + 33, w, 3);
  // Weather.
  ctx.fillStyle = winter ? '#ffffff' : '#e08a3c';
  if (winter || autumn) {
    for (let i = 0; i < (winter ? 10 : 4); i++) {
      const px = x + ((i * 13 + ((t / (winter ? 90 : 60)) | 0) * (i % 2 ? 1 : 0)) % w);
      const py = y + ((i * 9 + ((t / (winter ? 70 : 45)) | 0)) % h);
      ctx.fillRect(px, py, 1, 1);
    }
  }
  // Frame.
  R(ctx, C.steelLite, x - 2, y - 2, w + 4, 2);
  R(ctx, C.steelLite, x - 2, y + h, w + 4, 3);
  R(ctx, C.steelLite, x - 2, y, 2, h);
  R(ctx, C.steelLite, x + w, y, 2, h);
  R(ctx, C.steelLite, x + 21, y, 2, h);
  R(ctx, C.steelDark, x - 3, y + h + 3, w + 6, 1);
}

function whiteboard(ctx, s) {
  const x = 66, y = 20, w = 58, h = 34;
  R(ctx, C.steelDark, x - 1, y - 1, w + 2, h + 2);
  R(ctx, '#f7f7f2', x, y, w, h);
  R(ctx, C.steel, x + 4, y + h + 1, w - 8, 2);
  drawText(ctx, 'FUNDS', x + 3, y + 3, '#30415f');
  // Sparkline of the lab account, in marker.
  const hist = s.history.slice(-36);
  if (hist.length > 1) {
    const max = Math.max(...hist, 1);
    const min = Math.min(...hist, 0);
    const gx = x + 4, gy = y + 10, gw = w - 8, gh = 13;
    if (min < 0) {
      const zero = gy + gh - ((0 - min) / (max - min || 1)) * gh;
      ctx.fillStyle = '#c9c9c2';
      for (let i = 0; i < gw; i += 3) ctx.fillRect(gx + i, zero | 0, 2, 1);
    }
    let prev = null;
    for (let i = 0; i < hist.length; i++) {
      const px = gx + (i / (hist.length - 1)) * gw;
      const py = gy + gh - ((hist[i] - min) / (max - min || 1)) * gh;
      if (prev) line(ctx, prev[0], prev[1], px, py, hist[i] < hist[Math.max(0, i - 1)] ? '#d1495b' : '#2f9e6e');
      prev = [px, py];
    }
  }
  const foci = { bench: 'DO SCIENCE', write: 'WRITE!!', grants: 'AIMS DUE', mentor: 'LAB MTG', rest: 'OUT' };
  drawText(ctx, foci[s.focus] || '', x + w - 3 - textWidth(foci[s.focus] || ''), y + h - 8, '#d1495b');
}

function line(ctx, x0, y0, x1, y1, color) {
  ctx.fillStyle = color;
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) ctx.fillRect((x0 + ((x1 - x0) * i) / n) | 0, (y0 + ((y1 - y0) * i) / n) | 0, 1, 1);
}

function corkboard(ctx, s, t, flash) {
  const x = 132, y = 18, w = 64, h = 38;
  drawText(ctx, 'REJECTIONS', x + 1, y - 8, '#8fa2c4');
  R(ctx, C.wood, x - 2, y - 2, w + 4, h + 4);
  R(ctx, flash > 0 && ((t / 90) | 0) % 2 ? '#c85b4a' : C.cork, x, y, w, h);
  const n = Math.min(s.stats.rejections, 40);
  for (let i = 0; i < n; i++) {
    const px = x + 2 + (i % 10) * 6 + ((i * 7) % 2);
    const py = y + 2 + ((i / 10) | 0) * 9 + ((i * 5) % 2);
    R(ctx, '#f2efe6', px, py, 5, 7);
    R(ctx, '#b9b4a6', px + 1, py + 2, 3, 1);
    R(ctx, '#b9b4a6', px + 1, py + 4, 3, 1);
    R(ctx, C.red, px + 2, py, 1, 1);
  }
  if (s.stats.rejections > 40) drawText(ctx, `+${s.stats.rejections - 40}`, x + w - 14, y + h - 7, '#f2efe6');
}

function frames(ctx, s) {
  const x = 206, y = 18;
  drawText(ctx, 'PAPERS', x, y - 8, '#8fa2c4');
  const pubs = s.papers.filter((p) => p.stage === 'published').slice(-10);
  for (let i = 0; i < pubs.length; i++) {
    const px = x + (i % 5) * 11;
    const py = y + ((i / 5) | 0) * 13;
    const glam = pubs[i].tier === 'glam';
    const pred = pubs[i].tier === 'pred';
    R(ctx, glam ? C.gold : pred ? '#7d7f86' : C.woodLite, px, py, 9, 11);
    R(ctx, pred ? '#d8d2c0' : '#fbfaf4', px + 1, py + 1, 7, 9);
    R(ctx, glam ? '#d1495b' : '#6c8ead', px + 2, py + 2, 5, 3);
    R(ctx, '#b9b4a6', px + 2, py + 6, 5, 1);
    R(ctx, '#b9b4a6', px + 2, py + 8, 4, 1);
  }
  if (!pubs.length) drawText(ctx, '(NONE YET)', x, y + 3, '#52648a');
}

function sign(ctx, s, t) {
  const x = 264, y = 16, w = 52, h = 19;
  R(ctx, '#0c1018', x, y, w, h);
  R(ctx, '#2a3246', x, y, w, 1);
  const since = s.lastRejection < 0 ? s.month : s.month - s.lastRejection;
  drawText(ctx, 'REJECT-FREE', x + 4, y + 3, '#ff9d3c');
  const blink = since === 0 && ((t / 300) | 0) % 2;
  drawText(ctx, `${String(since).padStart(2, '0')} MONTHS`, x + 8, y + 11, blink ? '#5a2a10' : C.red);
}

function door(ctx) {
  const x = 270, y = 48;
  R(ctx, '#1b2438', x - 2, y - 2, 28, 62);
  R(ctx, '#7d8fa8', x, y, 24, 60);
  R(ctx, '#6b7c94', x + 2, y + 30, 20, 26);
  R(ctx, '#bfe3f2', x + 6, y + 6, 12, 14);
  R(ctx, '#d8f1fa', x + 7, y + 7, 3, 12);
  R(ctx, C.gold, x + 19, y + 32, 2, 3);
  drawText(ctx, 'B014', x + 4, y + 23, '#1b2438');
}

function freezer(ctx, s, t) {
  const x = 236, y = 60;
  const broken = s.broken.minus80 > 0;
  R(ctx, '#d9dee6', x, y, 22, 48);
  R(ctx, '#bfc6d1', x + 20, y, 2, 48);
  R(ctx, '#aab2bf', x, y + 23, 22, 1);
  R(ctx, C.steelDark, x + 17, y + 6, 2, 12);
  R(ctx, C.steelDark, x + 17, y + 28, 2, 12);
  R(ctx, '#10141c', x + 3, y + 3, 13, 7);
  const alarm = broken && ((t / 250) | 0) % 2;
  drawText(ctx, broken ? '-61' : '-80', x + 4, y + 4, alarm ? '#5a1a1a' : broken ? C.red : '#6fe3ff');
  R(ctx, '#8a93a1', x + 2, y + 46, 18, 2);
}

function cages(ctx, s, t) {
  const x = 204, y = 70;
  R(ctx, C.steelDark, x, y, 28, 38);
  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      const cx = x + 2 + c * 13, cy = y + 2 + r * 12;
      R(ctx, '#dfe8ee', cx, cy, 11, 9);
      R(ctx, '#c7a875', cx, cy + 6, 11, 3);
      const k = r * 2 + c;
      if (s.staff.length > (k % 3)) {
        const mx = cx + 1 + ((((t / 420) | 0) + k * 3) % 7);
        R(ctx, '#f7f7f7', mx, cy + 4, 3, 2);
        R(ctx, '#f0a8b8', mx + (k % 2 ? 3 : -1), cy + 5, 1, 1);
      }
      R(ctx, '#4aa3df', cx + 9, cy + 1, 1, 3);
    }
  }
}

function coffee(ctx, s, t) {
  const x = 298, y = 96;
  R(ctx, C.benchTop, x, y, 20, 3);
  R(ctx, C.benchFront, x + 1, y + 3, 18, 9);
  if (!s.gear.coffee) return;
  R(ctx, '#30343f', x + 4, y - 13, 11, 13);
  R(ctx, '#c0392b', x + 5, y - 12, 9, 3);
  R(ctx, '#111318', x + 6, y - 7, 7, 5);
  R(ctx, C.white, x + 8, y - 4, 3, 3);
  R(ctx, ((t / 500) | 0) % 2 ? C.green : '#2e6b3a', x + 13, y - 11, 1, 1);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  const f = ((t / 260) | 0) % 4;
  ctx.fillRect(x + 9 + (f % 2), y - 6 - f, 1, 1);
}

function bench(ctx, x, y, w) {
  R(ctx, 'rgba(0,0,0,0.18)', x + 2, y + 18, w, 3);
  R(ctx, C.benchTop, x, y, w, 5);
  R(ctx, C.benchEdge, x, y + 4, w, 1);
  R(ctx, C.benchFront, x + 1, y + 5, w - 2, 13);
  for (let i = x + 4; i < x + w - 20; i += 24) {
    R(ctx, C.benchDark, i, y + 7, 20, 9);
    R(ctx, C.steel, i + 8, y + 9, 4, 1);
  }
}

function led(ctx, x, y, on, color = C.green) {
  R(ctx, on ? color : '#26303c', x, y, 1, 1);
}

/** Bench-top instruments. Each is drawn with its base on the bench surface at `by`. */
const GEAR_ART = {
  pcr(ctx, t, down) {
    const x = 62, by = 113;
    R(ctx, '#e3e6ec', x, by - 9, 14, 9);
    R(ctx, '#b9bfca', x, by - 11, 14, 3);
    R(ctx, '#17202b', x + 2, by - 7, 6, 4);
    if (!down) drawText(ctx, ((t / 800) | 0) % 2 ? '94' : '72', x + 2, by - 7, '#7dffb0');
    led(ctx, x + 11, by - 6, !down && ((t / 300) | 0) % 2);
    led(ctx, x + 11, by - 4, down, C.red);
  },
  seq(ctx, t, down) {
    const x = 104, by = 113;
    R(ctx, '#2b3445', x, by - 13, 20, 13);
    R(ctx, '#3d4960', x + 1, by - 12, 18, 3);
    R(ctx, '#0e1420', x + 2, by - 8, 10, 6);
    if (!down) {
      const cols = ['#ff5d5d', '#7bd88f', '#6fb6ff', '#ffd166'];
      for (let i = 0; i < 8; i++) R(ctx, cols[(i + ((t / 200) | 0)) % 4], x + 3 + i, by - 7 + ((i * 3) % 4), 1, 2);
    }
    led(ctx, x + 15, by - 7, !down, C.teal);
    led(ctx, x + 17, by - 7, down, C.red);
  },
  flow(ctx, t, down) {
    const x = 176, by = 113;
    R(ctx, '#dfe3ea', x, by - 12, 24, 12);
    R(ctx, '#4b6cb7', x, by - 14, 24, 3);
    R(ctx, '#141b28', x + 2, by - 9, 11, 7);
    if (!down) {
      ctx.fillStyle = '#ff7ad9';
      for (let i = 0; i < 6; i++) ctx.fillRect(x + 3 + ((i * 5 + ((t / 400) | 0)) % 9), by - 8 + ((i * 3) % 5), 1, 1);
      ctx.fillStyle = '#6fe3ff';
      for (let i = 0; i < 4; i++) ctx.fillRect(x + 4 + ((i * 3) % 8), by - 5 + (i % 2), 1, 1);
    }
    R(ctx, '#8ad0e8', x + 17, by - 8, 3, 6);
    led(ctx, x + 21, by - 3, down, C.red);
  },
  robot(ctx, t, down) {
    const x = 72, by = 151;
    R(ctx, '#39445a', x, by - 3, 22, 3);
    R(ctx, '#aeb8c6', x + 1, by - 17, 2, 14);
    R(ctx, '#aeb8c6', x + 19, by - 17, 2, 14);
    R(ctx, '#8893a3', x, by - 18, 22, 2);
    const hx = down ? 9 : 3 + Math.round(6 + 6 * Math.sin(t / 500));
    R(ctx, '#e8a23c', x + hx, by - 16, 4, 5);
    R(ctx, '#d7dde6', x + hx + 1, by - 11, 1, down ? 2 : 3 + (((t / 250) | 0) % 2));
    for (let i = 0; i < 6; i++) R(ctx, i % 2 ? '#6fb6ff' : '#bfe3f2', x + 4 + i * 2, by - 5, 1, 2);
    led(ctx, x + 20, by - 20, down, C.red);
  },
  scope(ctx, t, down) {
    const x = 146, by = 151;
    R(ctx, '#20283a', x, by - 3, 15, 3);
    R(ctx, '#2f3a52', x + 9, by - 19, 4, 16);
    R(ctx, '#2f3a52', x + 3, by - 19, 9, 4);
    R(ctx, '#151b29', x + 3, by - 15, 3, 6);
    R(ctx, '#cfd6e2', x + 2, by - 7, 9, 1);
    R(ctx, down ? '#3a2a2a' : ((t / 350) | 0) % 2 ? '#7dff9a' : '#48d66c', x + 4, by - 9, 1, 2);
    R(ctx, '#151b29', x + 5, by - 23, 3, 4);
  },
};

function plant(ctx, s) {
  const x = 300, y = 150;
  const m = s.staff.length ? avgMorale(s) : 60;
  R(ctx, '#b5553c', x + 2, y + 16, 10, 9);
  R(ctx, '#9c4530', x + 1, y + 15, 12, 2);
  if (m >= 55) {
    R(ctx, '#3f9b57', x + 6, y + 2, 2, 14);
    R(ctx, '#57b86d', x + 1, y + 4, 6, 3);
    R(ctx, '#57b86d', x + 7, y + 1, 6, 3);
    R(ctx, '#3f9b57', x + 2, y + 9, 5, 3);
    R(ctx, '#57b86d', x + 8, y + 8, 5, 3);
    R(ctx, '#7fd68f', x + 5, y - 1, 3, 3);
  } else if (m >= 30) {
    R(ctx, '#6f8f45', x + 6, y + 6, 2, 10);
    R(ctx, '#8aa653', x + 1, y + 9, 5, 2);
    R(ctx, '#8aa653', x + 8, y + 7, 5, 2);
    R(ctx, '#8aa653', x + 11, y + 9, 2, 4);
    R(ctx, '#8aa653', x, y + 11, 2, 3);
  } else {
    R(ctx, '#7a5c3a', x + 6, y + 9, 2, 7);
    R(ctx, '#7a5c3a', x + 8, y + 11, 4, 1);
    R(ctx, '#7a5c3a', x + 11, y + 12, 1, 3);
    R(ctx, '#8a6b45', x + 3, y + 23, 2, 1);
    R(ctx, '#8a6b45', x + 13, y + 24, 2, 1);
  }
}

function desk(ctx, s, t) {
  const x = 4, y = 158;
  R(ctx, 'rgba(0,0,0,0.18)', x + 2, y + 18, 60, 3);
  R(ctx, C.woodLite, x, y, 60, 4);
  R(ctx, C.wood, x + 1, y + 4, 58, 14);
  R(ctx, '#684428', x + 38, y + 6, 18, 10);
  R(ctx, C.gold, x + 46, y + 10, 2, 1);
  // Monitor.
  const mx = x + 41;
  R(ctx, '#20283a', mx, y - 13, 16, 11);
  R(ctx, '#20283a', mx + 6, y - 2, 4, 2);
  const typing = s.focus === 'write' || s.focus === 'grants';
  R(ctx, typing ? '#f4f6fa' : '#27405f', mx + 1, y - 12, 14, 9);
  if (typing) {
    const lines = 1 + (((t / 300) | 0) % 4);
    for (let i = 0; i < lines; i++) R(ctx, s.focus === 'grants' ? '#d1495b' : '#4b5d7a', mx + 2, y - 11 + i * 2, 5 + ((i * 5) % 7), 1);
  } else {
    R(ctx, '#6fb6ff', mx + 3, y - 9, 4, 3);
  }
  // The AI assistant is a second, friendlier screen.
  if (s.gear.copilot) {
    const ax = x + 27;
    R(ctx, '#20283a', ax, y - 11, 12, 9);
    R(ctx, '#1a1230', ax + 1, y - 10, 10, 7);
    const blink = t % 2600 < 160;
    R(ctx, '#b69cff', ax + 3, y - 8, 1, blink ? 1 : 2);
    R(ctx, '#b69cff', ax + 8, y - 8, 1, blink ? 1 : 2);
    R(ctx, '#b69cff', ax + 4, y - 5, 4, 1);
    R(ctx, '#20283a', ax + 5, y - 2, 2, 2);
  }
  // Coffee cups accumulate as sanity goes.
  const cups = Math.min(6, Math.floor((100 - s.sanity) / 14));
  for (let i = 0; i < cups; i++) {
    R(ctx, C.white, x + 2 + i * 4, y - 3 - (i % 2), 3, 3 + (i % 2));
    R(ctx, '#6b4a2e', x + 2 + i * 4, y - 3 - (i % 2), 3, 1);
  }
  if (s.focus === 'rest') {
    R(ctx, '#ffe58a', x + 5, y + 6, 22, 9);
    drawText(ctx, 'BRB', x + 10, y + 8, '#5b4030');
  }
}

// ───────────────────────────── the scene

function bubble(ctx, text, cx, top) {
  const w = textWidth(text) + 6;
  let x = Math.round(cx - w / 2);
  x = Math.max(2, Math.min(W - w - 2, x));
  const y = Math.max(2, top - 12);
  R(ctx, C.ink, x - 1, y, w + 2, 9);
  R(ctx, C.ink, x, y - 1, w, 11);
  R(ctx, '#fffdf2', x, y, w, 9);
  R(ctx, C.ink, Math.round(cx), y + 10, 2, 1);
  R(ctx, '#fffdf2', Math.round(cx), y + 9, 2, 1);
  drawText(ctx, text, x + 3, y + 2, C.ink);
}

export function createScene(canvas) {
  const view = canvas.getContext('2d');
  const buf = document.createElement('canvas');
  buf.width = W;
  buf.height = H;
  const ctx = buf.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  const ents = new Map();
  let pi = { x: PI_AT.desk.x, y: PI_AT.desk.y, frame: 0 };
  let talk = null;
  let nextTalk = 1500;
  let nextStroll = 4000;
  let particles = [];
  let flashReject = 0;
  let last = 0;
  let lastMonth = -1;

  const spotOf = (p) => SPOTS[(p.spot >= 0 ? p.spot : 0) % SPOTS.length];

  /** Waypoints from a bench spot out to the coffee machine. */
  function pathOut(sp) {
    return sp.y < 100
      ? [{ x: 206, y: 90 }, COFFEE]
      : [{ x: 262, y: 128 }, { x: 266, y: 104 }, COFFEE];
  }

  function sync(s) {
    for (const p of s.staff) {
      if (ents.has(p.id)) continue;
      const sp = spotOf(p);
      const fresh = lastMonth >= 0 && p.joined >= s.month - 1;
      ents.set(p.id, {
        x: fresh ? DOOR.x : sp.x,
        y: fresh ? DOOR.y : sp.y,
        path: fresh ? [...pathOut(sp)].reverse().concat([sp]) : [],
        wait: 0,
        home: true,
      });
    }
    const alive = new Set(s.staff.map((p) => p.id));
    for (const id of [...ents.keys()]) if (!alive.has(id)) ents.delete(id);
    lastMonth = s.month;
  }

  function moveEnt(e, dt, speed = 26) {
    if (!e.path.length) return false;
    if (e.wait > 0) {
      e.wait -= dt;
      return true;
    }
    const to = e.path[0];
    const dx = to.x - e.x, dy = to.y - e.y;
    const d = Math.hypot(dx, dy);
    const step = (speed * dt) / 1000;
    if (d <= step) {
      e.x = to.x;
      e.y = to.y;
      e.path.shift();
      if (to === COFFEE) e.wait = 1400;
    } else {
      e.x += (dx / d) * step;
      e.y += (dy / d) * step;
    }
    return true;
  }

  function update(s, dt, t) {
    sync(s);
    // Somebody wanders off for coffee now and then.
    nextStroll -= dt;
    if (nextStroll <= 0) {
      nextStroll = 5000 + Math.random() * 6000;
      const idle = s.staff.filter((p) => p.burnout <= 0 && ents.get(p.id) && !ents.get(p.id).path.length);
      if (idle.length) {
        const p = idle[(Math.random() * idle.length) | 0];
        const out = pathOut(spotOf(p));
        ents.get(p.id).path = [...out, ...[...out].reverse().slice(1), spotOf(p)];
      }
    }
    for (const e of ents.values()) e.moving = moveEnt(e, dt);

    // The PI goes where the focus is.
    const target = s.focus === 'bench' ? PI_AT.bench : s.focus === 'mentor' ? PI_AT.mentor : PI_AT.desk;
    const dx = target.x - pi.x, dy = target.y - pi.y;
    const d = Math.hypot(dx, dy);
    pi.moving = d > 0.5;
    if (pi.moving) {
      const step = Math.min(d, (60 * dt) / 1000);
      pi.x += (dx / d) * step;
      pi.y += (dy / d) * step;
    }

    // Speech bubbles.
    nextTalk -= dt;
    if (talk) {
      talk.left -= dt;
      if (talk.left <= 0) talk = null;
    }
    if (nextTalk <= 0 && !talk) {
      nextTalk = 2600 + Math.random() * 2600;
      const roll = Math.random();
      const piLines = QUIPS.pi[s.focus] || [];
      if (roll < 0.22 && piLines.length && s.focus !== 'rest') {
        talk = { who: 'pi', text: piLines[(Math.random() * piLines.length) | 0], left: 2300 };
      } else if (s.staff.length) {
        const p = s.staff[(Math.random() * s.staff.length) | 0];
        const pool = p.burnout > 0 || p.morale < 30 ? QUIPS.sad : p.morale > 82 && Math.random() < 0.4 ? QUIPS.happy : QUIPS.work;
        talk = { who: p.id, text: pool[(Math.random() * pool.length) | 0], left: 2300 };
      }
    }
    if (flashReject > 0) flashReject -= dt;
    for (const q of particles) {
      q.x += (q.vx * dt) / 1000;
      q.y += (q.vy * dt) / 1000;
      q.vy += (q.g * dt) / 1000;
      q.life -= dt;
    }
    particles = particles.filter((q) => q.life > 0 && q.y < H + 4);
  }

  function mood(x, y, t) {
    R(ctx, '#7d8797', x + 6, y - 7, 9, 3);
    R(ctx, '#7d8797', x + 8, y - 9, 5, 2);
    if (((t / 300) | 0) % 2) R(ctx, '#6fb6ff', x + 8, y - 3, 1, 2);
    else R(ctx, '#6fb6ff', x + 12, y - 3, 1, 2);
  }

  function drawEnt(s, p, t) {
    const e = ents.get(p.id);
    if (!e) return;
    const x = Math.round(e.x), y = Math.round(e.y);
    const f = ((t / 260 + p.id * 3) | 0) % 2;
    if (p.burnout > 0 && !e.moving) {
      // Head down on the bench.
      drawPerson(ctx, x, y + 10, p.look, 'stand', 0, { rows: 12 });
      const k = ((t / 500) | 0) % 3;
      drawText(ctx, 'Z', x + 17 + k, y + 4 - k * 3, '#cfe3ff');
      return;
    }
    if (e.moving && e.wait <= 0) drawPerson(ctx, x, y, p.look, 'walk', ((t / 150) | 0) % 2);
    else drawPerson(ctx, x, y, p.look, 'work', f);
    if (p.morale < 30 && !e.moving) mood(x, y, t);
  }

  function drawPI(s, t) {
    if (s.focus === 'rest' && !pi.moving) return;
    const grey = Math.min(1, s.month / 80 + (100 - s.sanity) / 160);
    const hair = grey > 0.75 ? '#c9ccd2' : grey > 0.45 ? '#8d8f96' : '#3a2a20';
    const look = { hair: 0, skin: 1, style: 3, shirt: 1 };
    const opts = { hair, coat: '#51607f', coatShade: '#414e69', shirt: '#f1e7c8', pen: C.gold };
    const x = Math.round(pi.x), y = Math.round(pi.y);
    if (pi.moving) drawPerson(ctx, x, y, look, 'walk', ((t / 150) | 0) % 2, opts);
    else drawPerson(ctx, x, y, look, 'work', ((t / (s.focus === 'grants' ? 140 : 280)) | 0) % 2, opts);
    if (s.focus === 'grants' && !pi.moving && ((t / 400) | 0) % 2) R(ctx, '#6fb6ff', x + 18, y + 5, 1, 3);
    if (s.sanity < 25 && !pi.moving) mood(x, y, t);
  }

  function draw(s, t) {
    const dark = s.funds < 0;
    // Wall and floor.
    R(ctx, C.wall, 0, 0, W, 108);
    R(ctx, C.wallLo, 0, 84, W, 24);
    R(ctx, C.trim, 0, 0, W, 6);
    R(ctx, C.trim, 0, 106, W, 2);
    for (let y = 108; y < H; y += 12) {
      for (let x = 0; x < W; x += 16) R(ctx, ((x / 16 + y / 12) | 0) % 2 ? C.floorA : C.floorB, x, y, 16, 12);
    }
    // Strip lights. They flicker when the account is overdrawn.
    const on = !dark || ((t / 120) | 0) % 7 !== 0;
    R(ctx, on ? '#eaf6ff' : '#586480', 76, 6, 44, 2);
    R(ctx, on ? '#eaf6ff' : '#586480', 196, 6, 44, 2);

    sky(ctx, s, t);
    whiteboard(ctx, s);
    corkboard(ctx, s, t, flashReject);
    frames(ctx, s);
    sign(ctx, s, t);
    door(ctx);
    if (s.gear.minus80) freezer(ctx, s, t);
    cages(ctx, s, t);
    coffee(ctx, s, t);

    const back = [], lane = [], front = [];
    for (const p of s.staff) {
      const e = ents.get(p.id);
      if (!e) continue;
      (e.y <= 92 ? back : e.y < 126 ? lane : front).push(p);
    }
    const piLayer = pi.x <= 60 ? 'desk' : pi.y <= 92 ? 'back' : pi.y < 126 ? 'lane' : 'front';
    for (const p of back) drawEnt(s, p, t);
    if (piLayer === 'back') drawPI(s, t);
    bench(ctx, 58, 112, 146);
    for (const id of ['pcr', 'seq', 'flow']) if (s.gear[id]) GEAR_ART[id](ctx, t, s.broken[id] > 0);
    // Glassware, so an empty bench still looks like a lab.
    R(ctx, '#bfe3f2', 100, 106, 3, 6);
    R(ctx, C.teal, 100, 109, 3, 3);
    R(ctx, '#bfe3f2', 173, 107, 3, 5);
    R(ctx, '#ff9bd0', 173, 110, 3, 2);

    lane.sort((a, b) => ents.get(a.id).y - ents.get(b.id).y);
    for (const p of lane) drawEnt(s, p, t);
    if (piLayer === 'lane') drawPI(s, t);
    for (const p of front) drawEnt(s, p, t);
    if (piLayer === 'front') drawPI(s, t);
    bench(ctx, 68, 150, 192);
    for (const id of ['robot', 'scope']) if (s.gear[id]) GEAR_ART[id](ctx, t, s.broken[id] > 0);
    R(ctx, '#bfe3f2', 95, 145, 3, 5);
    R(ctx, C.gold, 95, 148, 3, 2);
    R(ctx, '#bfe3f2', 162, 144, 3, 6);
    R(ctx, '#8ad0e8', 162, 147, 3, 3);
    R(ctx, '#d7dde6', 210, 147, 3, 3);

    if (piLayer === 'desk') drawPI(s, t);
    desk(ctx, s, t);
    plant(ctx, s);

    if (talk) {
      if (talk.who === 'pi') {
        if (s.focus !== 'rest') bubble(ctx, talk.text, pi.x + 10, pi.y);
      } else {
        const e = ents.get(talk.who);
        if (e) bubble(ctx, talk.text, e.x + 10, e.y);
      }
    }
    for (const q of particles) R(ctx, q.c, q.x, q.y, q.s, q.s);

    if (dark) R(ctx, 'rgba(8,10,20,0.35)', 0, 0, W, H);
    if (s.over && s.over.ending !== 'tenure') R(ctx, 'rgba(8,10,20,0.45)', 0, 0, W, H);
  }

  return {
    /** Draw one frame. `now` is a millisecond timestamp. */
    render(s, now) {
      const dt = last ? Math.min(100, now - last) : 16;
      last = now;
      update(s, dt, now);
      draw(s, now);
      view.imageSmoothingEnabled = false;
      view.drawImage(buf, 0, 0, canvas.width, canvas.height);
    },
    /** Celebrate or mourn. */
    cue(kind) {
      if (kind === 'reject') flashReject = 900;
      if (kind === 'accept' || kind === 'funded') {
        const cols = kind === 'funded' ? ['#7bd88f', '#ffd166', '#bff3c8'] : ['#ffd166', '#ff7ad9', '#6fe3ff', '#ffffff'];
        for (let i = 0; i < 70; i++) {
          particles.push({
            x: Math.random() * W, y: -Math.random() * 30, vx: (Math.random() - 0.5) * 24,
            vy: 30 + Math.random() * 50, g: 30, s: Math.random() < 0.3 ? 2 : 1,
            c: cols[(Math.random() * cols.length) | 0], life: 3200,
          });
        }
      }
    },
    reset() {
      ents.clear();
      particles = [];
      talk = null;
      lastMonth = -1;
      pi = { x: PI_AT.desk.x, y: PI_AT.desk.y };
    },
    /**
     * Pick the largest whole number of screen pixels per art pixel that fits
     * `width` CSS pixels. `zoom` is any CSS scale applied to the page around us.
     */
    fit(width, maxHeight = 1e9, zoom = 1) {
      const dpr = (window.devicePixelRatio || 1) * zoom;
      const k = Math.max(1, Math.floor(Math.min((width * dpr) / W, (maxHeight * dpr) / H)));
      if (canvas.width !== W * k) {
        canvas.width = W * k;
        canvas.height = H * k;
      }
      canvas.style.width = `${(W * k) / dpr}px`;
      canvas.style.height = `${(H * k) / dpr}px`;
    },
  };
}

export { CFG, gearWorks };
