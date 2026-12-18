// All artwork for Lantern Duel is drawn here from vector shapes —
// no image files, no fonts, nothing fetched. Cards, portraits, the
// festival-night backdrop and every creature motif live in this module.

import { SUITS, KEYWORDS } from './cards.js';

export const W = 1280;
export const H = 720;
export const SERIF = 'Georgia, "Times New Roman", serif';
export const SANS = '"Segoe UI", system-ui, -apple-system, sans-serif';

export function rr(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function text(ctx, str, x, y, { font = `16px ${SANS}`, colour = '#fff', align = 'left',
  baseline = 'alphabetic', shadow = null, alpha = 1 } = {}) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = baseline;
  if (shadow) { ctx.shadowColor = shadow; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2; }
  ctx.fillStyle = colour;
  ctx.fillText(str, x, y);
  ctx.restore();
}

function wrap(ctx, str, x, y, maxWidth, lineHeight, maxLines) {
  const words = str.split(' ');
  let line = '';
  let lines = 0;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, y + lines * lineHeight);
      lines++;
      if (lines >= maxLines) return;
      line = word;
    } else line = trial;
  }
  if (line && lines < maxLines) ctx.fillText(line, x, y + lines * lineHeight);
}

// Deterministic star field so every frame (and screenshot) matches.
const STARS = Array.from({ length: 130 }, (_, i) => ({
  x: ((i * 373) % 1280) + ((i * 91) % 37),
  y: ((i * 197) % 330) + 6,
  r: 0.8 + ((i * 53) % 10) / 6,
  tw: (i % 7) / 7,
}));

export function drawBackdrop(ctx, t, { table = false } = {}) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#141a45');
  sky.addColorStop(0.45, '#1d2158');
  sky.addColorStop(0.75, '#33204f');
  sky.addColorStop(1, '#241536');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  for (const s of STARS) {
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.7 + s.tw * 6.28));
    ctx.fillStyle = '#ffeecb';
    ctx.beginPath(); ctx.arc(s.x % W, s.y, s.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Moon with a soft halo, top right.
  const halo = ctx.createRadialGradient(1145, 84, 10, 1145, 84, 130);
  halo.addColorStop(0, 'rgba(255,240,200,0.5)');
  halo.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(1000, -60, 300, 300);
  ctx.fillStyle = '#fdf3d0';
  ctx.beginPath(); ctx.arc(1145, 84, 34, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(220,195,150,0.55)';
  for (const [dx, dy, r] of [[-11, -6, 7], [9, 10, 5], [13, -13, 4]]) {
    ctx.beginPath(); ctx.arc(1145 + dx, 84 + dy, r, 0, 6.29); ctx.fill();
  }

  // Rooftop silhouettes along the horizon.
  ctx.fillStyle = '#120f2e';
  ctx.beginPath();
  ctx.moveTo(0, 720);
  const roofs = [[0, 560], [90, 560], [130, 520], [230, 520], [270, 565], [400, 565], [450, 515],
    [560, 515], [610, 560], [760, 560], [810, 510], [930, 510], [980, 558], [1120, 558],
    [1170, 518], [1280, 518], [1280, 720]];
  for (const [x, y] of roofs) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,190,90,0.85)';
  for (let i = 0; i < 42; i++) {
    const x = (i * 149) % 1260 + 12;
    const y = 545 + ((i * 67) % 130);
    if ((i * 31) % 3) ctx.fillRect(x, y, 7, 10);
  }

  // Two strings of swaying festival lanterns.
  drawLanternString(ctx, t, -40, 26, 660, 118, 1320, 30, 9, 0);
  drawLanternString(ctx, t, -40, 96, 640, 168, 1320, 92, 8, 2.1);

  if (table) {
    // The duelling table: a deep teal felt ellipse with a gilt rim.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 40;
    ctx.shadowOffsetY = 18;
    const felt = ctx.createRadialGradient(640, 330, 120, 640, 360, 640);
    felt.addColorStop(0, '#1d5c55');
    felt.addColorStop(0.65, '#14453f');
    felt.addColorStop(1, '#0c2f2c');
    ctx.fillStyle = felt;
    ctx.beginPath(); ctx.ellipse(640, 372, 618, 318, 0, 0, 6.29); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,205,120,0.75)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.ellipse(640, 372, 618, 318, 0, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,120,0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(640, 372, 592, 296, 0, 0, 6.29); ctx.stroke();
  }
}

const LANTERN_COLOURS = ['#ff9d45', '#ff6b57', '#ffd166', '#7be0c3', '#8ecbff', '#ff9ecb'];

export function drawLantern(ctx, x, y, r, colour, glow = 0.55) {
  const halo = ctx.createRadialGradient(x, y, r * 0.3, x, y, r * 3.1);
  halo.addColorStop(0, colour + 'cc');
  halo.addColorStop(1, colour + '00');
  ctx.save();
  ctx.globalAlpha = glow;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(x, y, r * 3.1, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.ellipse(x, y, r * 0.82, r, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(90,40,10,0.45)';
  ctx.lineWidth = Math.max(1, r * 0.07);
  for (const k of [-0.5, 0, 0.5]) {
    ctx.beginPath(); ctx.ellipse(x, y, Math.abs(r * 0.82 * (k === 0 ? 0.35 : 0.8)), r, 0, 0, 6.29); ctx.stroke();
  }
  ctx.fillStyle = '#5a3410';
  ctx.fillRect(x - r * 0.34, y - r * 1.16, r * 0.68, r * 0.2);
  ctx.fillRect(x - r * 0.34, y + r * 0.98, r * 0.68, r * 0.2);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.beginPath(); ctx.moveTo(x, y + r * 1.18); ctx.lineTo(x, y + r * 1.55); ctx.stroke();
}

function drawLanternString(ctx, t, x0, y0, cx, cy, x1, y1, count, phase) {
  ctx.strokeStyle = 'rgba(20,14,40,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const x = (1 - u) * (1 - u) * x0 + 2 * (1 - u) * u * cx + u * u * x1;
    const y = (1 - u) * (1 - u) * y0 + 2 * (1 - u) * u * cy + u * u * y1;
    const sway = Math.sin(t * 1.1 + phase + i * 0.9) * 4;
    const r = 13 + ((i * 7) % 5);
    ctx.strokeStyle = 'rgba(20,14,40,0.8)';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sway, y + 12); ctx.stroke();
    drawLantern(ctx, x + sway, y + 12 + r, r, LANTERN_COLOURS[(i + (phase > 1 ? 3 : 0)) % LANTERN_COLOURS.length], 0.4);
  }
}

// The suit glyph: flame / wave / spiral / diamond, colour + shape coded.
export function drawSuitGlyph(ctx, suit, x, y, r, colour) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = colour;
  ctx.strokeStyle = colour;
  if (suit === 'ember') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.bezierCurveTo(r * 0.75, -r * 0.25, r * 0.8, r * 0.35, r * 0.45, r * 0.8);
    ctx.bezierCurveTo(r * 0.2, r * 1.05, -r * 0.2, r * 1.05, -r * 0.45, r * 0.8);
    ctx.bezierCurveTo(-r * 0.85, r * 0.3, -r * 0.55, -r * 0.35, 0, -r);
    ctx.fill();
  } else if (suit === 'tide') {
    ctx.lineWidth = r * 0.42;
    ctx.lineCap = 'round';
    for (const dy of [-0.42, 0.38]) {
      ctx.beginPath();
      ctx.moveTo(-r, r * dy);
      ctx.bezierCurveTo(-r * 0.45, r * (dy - 0.62), -r * 0.1, r * (dy + 0.62), r * 0.35, r * dy);
      ctx.bezierCurveTo(r * 0.62, r * (dy - 0.42), r * 0.85, r * (dy - 0.3), r, r * dy);
      ctx.stroke();
    }
  } else if (suit === 'gale') {
    ctx.lineWidth = r * 0.34;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let a = 0; a <= Math.PI * 3.4; a += 0.18) {
      const rad = r * (0.12 + (a / (Math.PI * 3.4)) * 0.85);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.72, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.72, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -r); ctx.lineTo(r * 0.72, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// Creature / object motifs for card art windows. Drawn centred at (x, y)
// inside radius r, in the suit palette.
function drawMotif(ctx, icon, x, y, r, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const { main, soft, ink } = pal;
  const eye = (ex, ey, er = r * 0.07) => {
    ctx.fillStyle = '#221533';
    ctx.beginPath(); ctx.arc(ex, ey, er, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(ex + er * 0.35, ey - er * 0.35, er * 0.4, 0, 6.29); ctx.fill();
  };
  switch (icon) {
    case 'flame': case 'serpent': {
      if (icon === 'serpent') {
        ctx.strokeStyle = main; ctx.lineWidth = r * 0.42;
        ctx.beginPath();
        ctx.moveTo(-r * 0.8, r * 0.75);
        ctx.bezierCurveTo(-r * 0.1, r * 0.9, -r * 0.7, r * 0.05, 0, -r * 0.1);
        ctx.bezierCurveTo(r * 0.65, -r * 0.25, r * 0.35, -r * 0.8, r * 0.72, -r * 0.72);
        ctx.stroke();
        ctx.fillStyle = soft;
        ctx.beginPath(); ctx.ellipse(r * 0.78, -r * 0.72, r * 0.3, r * 0.24, -0.4, 0, 6.29); ctx.fill();
        eye(r * 0.85, -r * 0.8);
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = r * 0.08;
        ctx.beginPath(); ctx.moveTo(r * 1.02, -r * 0.62); ctx.lineTo(r * 1.22, -r * 0.5); ctx.stroke();
      } else {
        drawSuitGlyph(ctx, 'ember', 0, 0, r * 0.95, main);
        drawSuitGlyph(ctx, 'ember', 0, r * 0.22, r * 0.55, '#ffd166');
        eye(-r * 0.16, r * 0.3); eye(r * 0.16, r * 0.3);
      }
      break;
    }
    case 'fox': {
      ctx.fillStyle = main;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.28, -r * 0.45); ctx.lineTo(s * r * 0.72, -r * 1.0); ctx.lineTo(s * r * 0.78, -r * 0.3);
        ctx.closePath(); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.72, r * 0.66, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, r * 0.18); ctx.quadraticCurveTo(0, r * 1.05, r * 0.55, r * 0.18);
      ctx.quadraticCurveTo(0, r * 0.45, -r * 0.55, r * 0.18); ctx.fill();
      eye(-r * 0.3, -r * 0.12); eye(r * 0.3, -r * 0.12);
      ctx.fillStyle = '#221533';
      ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.11, r * 0.08, 0, 0, 6.29); ctx.fill();
      drawLantern(ctx, r * 0.85, r * 0.55, r * 0.22, '#ffd166', 0.7);
      break;
    }
    case 'drum': {
      ctx.fillStyle = main;
      rr(ctx, -r * 0.72, -r * 0.35, r * 1.44, r * 0.95, r * 0.18); ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.35, r * 0.72, r * 0.2, 0, 0, 6.29); ctx.fill();
      ctx.strokeStyle = soft; ctx.lineWidth = r * 0.1;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(s * r * 0.85, -r * 0.95); ctx.lineTo(s * r * 0.3, -r * 0.42); ctx.stroke();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(s * r * 0.88, -r * 0.98, r * 0.13, 0, 6.29); ctx.fill();
      }
      drawSuitGlyph(ctx, 'ember', 0, r * 0.14, r * 0.3, '#ffd166');
      break;
    }
    case 'kite': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.68, -r * 0.1); ctx.lineTo(0, r * 0.62); ctx.lineTo(-r * 0.68, -r * 0.1);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = soft;
      ctx.beginPath();
      ctx.moveTo(0, -r); ctx.lineTo(r * 0.68, -r * 0.1); ctx.lineTo(0, -r * 0.1); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.07;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.62);
      ctx.bezierCurveTo(-r * 0.4, r * 0.85, r * 0.35, r * 0.95, -r * 0.1, r * 1.15);
      ctx.stroke();
      for (const [bx, by] of [[-r * 0.22, r * 0.82], [r * 0.12, r * 1.0]]) {
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - r * 0.16, by + r * 0.12); ctx.lineTo(bx + r * 0.16, by + r * 0.12);
        ctx.closePath(); ctx.fill();
      }
      eye(-r * 0.16, -r * 0.28); eye(r * 0.16, -r * 0.28);
      break;
    }
    case 'mask': {
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.66, r * 0.88, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = soft;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.45, r * 0.5, r * 0.3, 0, 0, 6.29); ctx.fill();
      for (const s of [-1, 1]) {
        ctx.fillStyle = '#221533';
        ctx.beginPath(); ctx.ellipse(s * r * 0.3, -r * 0.12, r * 0.16, r * 0.09, s * -0.35, 0, 6.29); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.beginPath(); ctx.arc(s * r * 0.3, -r * 0.12, r * 0.045, 0, 6.29); ctx.fill();
      }
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = r * 0.09;
      ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.32, 0.25, Math.PI - 0.25); ctx.stroke();
      drawSuitGlyph(ctx, 'ember', 0, -r * 0.62, r * 0.2, '#ffd166');
      break;
    }
    case 'drop': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.bezierCurveTo(r * 0.7, -r * 0.05, r * 0.72, r * 0.4, r * 0.45, r * 0.72);
      ctx.bezierCurveTo(r * 0.2, r * 0.98, -r * 0.2, r * 0.98, -r * 0.45, r * 0.72);
      ctx.bezierCurveTo(-r * 0.72, r * 0.4, -r * 0.7, -r * 0.05, 0, -r);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.beginPath(); ctx.ellipse(-r * 0.28, r * 0.28, r * 0.14, r * 0.3, 0.4, 0, 6.29); ctx.fill();
      eye(-r * 0.18, r * 0.38); eye(r * 0.18, r * 0.38);
      break;
    }
    case 'crane': case 'bird': {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.72, r * 0.42, -0.25, 0, 6.29); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.24;
      ctx.beginPath();
      ctx.moveTo(r * 0.45, r * 0.05);
      ctx.quadraticCurveTo(r * 0.85, -r * 0.45, r * 0.62, -r * 0.78);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.arc(r * 0.62, -r * 0.8, r * 0.2, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffb03a';
      ctx.beginPath();
      ctx.moveTo(r * 0.78, -r * 0.85); ctx.lineTo(r * 1.12, -r * 0.72); ctx.lineTo(r * 0.76, -r * 0.66);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r * 0.15, r * 0.1);
      ctx.quadraticCurveTo(-r * 0.85, -r * 0.75, -r * 0.95, -r * 0.85);
      ctx.quadraticCurveTo(-r * 0.35, -r * 0.25, r * 0.25, r * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffb03a'; ctx.lineWidth = r * 0.08;
      for (const s of [-0.15, 0.2]) {
        ctx.beginPath(); ctx.moveTo(r * s, r * 0.62); ctx.lineTo(r * s, r * 0.95); ctx.stroke();
      }
      eye(r * 0.66, -r * 0.84, r * 0.055);
      break;
    }
    case 'bell': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r * 0.62, r * 0.55);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.55, 0, -r * 0.72);
      ctx.quadraticCurveTo(r * 0.6, -r * 0.55, r * 0.62, r * 0.55);
      ctx.lineTo(r * 0.78, r * 0.72); ctx.lineTo(-r * 0.78, r * 0.72);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = soft;
      ctx.fillRect(-r * 0.66, r * 0.28, r * 1.32, r * 0.14);
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, r * 0.88, r * 0.16, 0, 6.29); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.1;
      ctx.beginPath(); ctx.arc(0, -r * 0.82, r * 0.16, 0, 6.29); ctx.stroke();
      drawSuitGlyph(ctx, 'tide', 0, -r * 0.08, r * 0.3, ink);
      break;
    }
    case 'boat': {
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.35); ctx.lineTo(r * 0.95, r * 0.35);
      ctx.lineTo(r * 0.62, r * 0.78); ctx.lineTo(-r * 0.55, r * 0.78);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.09;
      ctx.beginPath(); ctx.moveTo(0, r * 0.35); ctx.lineTo(0, -r * 0.95); ctx.stroke();
      ctx.fillStyle = soft;
      ctx.beginPath();
      ctx.moveTo(r * 0.06, -r * 0.92);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.35, r * 0.06, r * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r * 0.06, -r * 0.7);
      ctx.quadraticCurveTo(-r * 0.6, -r * 0.3, -r * 0.06, r * 0.28);
      ctx.closePath(); ctx.fill();
      drawLantern(ctx, r * 0.72, -r * 0.05, r * 0.2, '#ffd166', 0.7);
      drawSuitGlyph(ctx, 'tide', 0, r * 0.95, r * 0.32, soft);
      break;
    }
    case 'wave': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.85);
      ctx.bezierCurveTo(-r * 0.95, -r * 0.2, -r * 0.25, -r * 0.95, r * 0.45, -r * 0.8);
      ctx.bezierCurveTo(r * 0.05, -r * 0.45, r * 0.15, -r * 0.1, r * 0.6, r * 0.1);
      ctx.bezierCurveTo(r * 0.95, r * 0.3, r * 0.95, r * 0.6, r, r * 0.85);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = ink;
      for (const [fx, fy, fr] of [[0.42, -0.78, 0.17], [0.08, -0.62, 0.13], [0.68, -0.55, 0.11], [-0.3, -0.5, 0.1]]) {
        ctx.beginPath(); ctx.arc(r * fx, r * fy, r * fr, 0, 6.29); ctx.fill();
      }
      eye(-r * 0.25, r * 0.35); eye(r * 0.15, r * 0.35);
      break;
    }
    case 'lantern': {
      drawLantern(ctx, 0, -r * 0.05, r * 0.72, main === '#c98a1d' ? '#ffd98a' : soft, 0.8);
      eye(-r * 0.2, -r * 0.05); eye(r * 0.2, -r * 0.05);
      ctx.strokeStyle = '#221533'; ctx.lineWidth = r * 0.06;
      ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.18, 0.3, Math.PI - 0.3); ctx.stroke();
      break;
    }
    case 'chime': {
      ctx.strokeStyle = ink; ctx.lineWidth = r * 0.07;
      ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, -r * 0.55); ctx.stroke();
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.ellipse(0, -r * 0.45, r * 0.55, r * 0.16, 0, 0, 6.29); ctx.fill();
      const tubes = [[-0.42, 0.55], [-0.14, 0.85], [0.14, 0.7], [0.42, 0.45]];
      for (const [tx, len] of tubes) {
        ctx.strokeStyle = ink;
        ctx.beginPath(); ctx.moveTo(r * tx, -r * 0.4); ctx.lineTo(r * tx, -r * 0.4 + r * len * 0.4); ctx.stroke();
        const grad = ctx.createLinearGradient(r * tx - r * 0.1, 0, r * tx + r * 0.1, 0);
        grad.addColorStop(0, soft); grad.addColorStop(0.5, ink); grad.addColorStop(1, main);
        ctx.fillStyle = grad;
        rr(ctx, r * tx - r * 0.1, -r * 0.4 + r * len * 0.4, r * 0.2, r * len * 0.75, r * 0.06); ctx.fill();
      }
      break;
    }
    case 'spiral': {
      drawSuitGlyph(ctx, 'gale', 0, 0, r * 0.9, main);
      drawSuitGlyph(ctx, 'gale', 0, 0, r * 0.55, soft);
      eye(-r * 0.14, -r * 0.05); eye(r * 0.2, -r * 0.05);
      break;
    }
    case 'whale': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r * 0.95, r * 0.1);
      ctx.bezierCurveTo(-r * 0.7, -r * 0.65, r * 0.45, -r * 0.8, r * 0.85, -r * 0.25);
      ctx.bezierCurveTo(r * 1.0, 0, r * 0.8, r * 0.45, r * 0.35, r * 0.55);
      ctx.bezierCurveTo(-r * 0.3, r * 0.7, -r * 0.85, r * 0.55, -r * 0.95, r * 0.1);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.05); ctx.lineTo(-r * 1.15, -r * 0.42); ctx.lineTo(-r * 0.62, -r * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(r * 0.15, r * 0.42, r * 0.62, r * 0.24, -0.08, 0, 6.29); ctx.fill();
      ctx.fillStyle = soft;
      ctx.beginPath(); ctx.ellipse(r * 0.05, r * 0.55, r * 0.34, r * 0.14, 0.6, 0, 6.29); ctx.fill();
      for (const [bx, by] of [[0.55, -0.95], [0.8, -0.8], [0.35, -0.82]]) {
        ctx.strokeStyle = soft; ctx.lineWidth = r * 0.06;
        ctx.beginPath(); ctx.arc(r * bx, r * by, r * 0.1, 0, 6.29); ctx.stroke();
      }
      eye(r * 0.62, -r * 0.12);
      break;
    }
    case 'pup': {
      ctx.fillStyle = main;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.ellipse(s * r * 0.62, -r * 0.25, r * 0.24, r * 0.45, s * 0.5, 0, 6.29); ctx.fill();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.68, r * 0.6, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = soft;
      ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.38, r * 0.28, 0, 0, 6.29); ctx.fill();
      eye(-r * 0.28, -r * 0.15); eye(r * 0.28, -r * 0.15);
      ctx.fillStyle = '#221533';
      ctx.beginPath(); ctx.ellipse(0, r * 0.18, r * 0.13, r * 0.09, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ff9ecb';
      rr(ctx, -r * 0.1, r * 0.38, r * 0.2, r * 0.28, r * 0.09); ctx.fill();
      break;
    }
    case 'monk': {
      ctx.fillStyle = '#e8b48f';
      ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 0.42, 0, 6.29); ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r * 0.75, r * 0.9);
      ctx.quadraticCurveTo(-r * 0.7, -r * 0.05, 0, -r * 0.02);
      ctx.quadraticCurveTo(r * 0.7, -r * 0.05, r * 0.75, r * 0.9);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = soft; ctx.lineWidth = r * 0.12;
      ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.15); ctx.lineTo(r * 0.3, r * 0.75); ctx.stroke();
      ctx.strokeStyle = '#221533'; ctx.lineWidth = r * 0.06;
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.arc(s * r * 0.17, -r * 0.38, r * 0.1, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, -r * 0.18, r * 0.14, 0.25, Math.PI - 0.25); ctx.stroke();
      drawLantern(ctx, r * 0.72, r * 0.45, r * 0.2, '#ffd166', 0.7);
      break;
    }
    case 'turtle': {
      ctx.fillStyle = '#8a6a3b';
      ctx.beginPath(); ctx.ellipse(-r * 0.1, r * 0.15, r * 0.78, r * 0.58, 0, Math.PI, 0); ctx.fill();
      ctx.fillRect(-r * 0.88, r * 0.12, r * 1.56, r * 0.1);
      ctx.strokeStyle = 'rgba(60,40,15,0.6)'; ctx.lineWidth = r * 0.06;
      for (const [hx, hy, hr] of [[-0.35, -0.15, 0.24], [0.15, -0.28, 0.27], [0.42, 0.02, 0.2], [-0.05, 0.05, 0.22]]) {
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * Math.PI * 2;
          const px = r * hx + Math.cos(a) * r * hr;
          const py = r * hy + Math.sin(a) * r * hr * 0.8;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.stroke();
      }
      ctx.fillStyle = main;
      ctx.beginPath(); ctx.arc(r * 0.82, r * 0.12, r * 0.26, 0, 6.29); ctx.fill();
      for (const s of [-0.55, 0.45]) {
        ctx.beginPath(); ctx.ellipse(r * s, r * 0.42, r * 0.2, r * 0.13, 0, 0, 6.29); ctx.fill();
      }
      eye(r * 0.88, r * 0.05);
      drawLantern(ctx, -r * 0.15, -r * 0.72, r * 0.2, '#ffd166', 0.7);
      break;
    }
    case 'golem': {
      ctx.fillStyle = main;
      rr(ctx, -r * 0.55, -r * 0.15, r * 1.1, r * 0.95, r * 0.16); ctx.fill();
      rr(ctx, -r * 0.38, -r * 0.85, r * 0.76, r * 0.62, r * 0.14); ctx.fill();
      for (const s of [-1, 1]) {
        rr(ctx, s * r * 0.95 - r * 0.17, -r * 0.1, r * 0.34, r * 0.85, r * 0.15); ctx.fill();
        rr(ctx, s * r * 0.32 - r * 0.16, r * 0.78, r * 0.32, r * 0.3, r * 0.08); ctx.fill();
      }
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.22, 0, 6.29); ctx.fill();
      ctx.fillStyle = 'rgba(255,209,102,0.35)';
      ctx.beginPath(); ctx.arc(0, r * 0.28, r * 0.38, 0, 6.29); ctx.fill();
      eye(-r * 0.17, -r * 0.52); eye(r * 0.17, -r * 0.52);
      break;
    }
    case 'mountain': {
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.moveTo(-r, r * 0.85); ctx.lineTo(-r * 0.25, -r * 0.75); ctx.lineTo(r * 0.18, -r * 0.15);
      ctx.lineTo(r * 0.45, -r * 0.55); ctx.lineTo(r, r * 0.85);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(-r * 0.25, -r * 0.75); ctx.lineTo(-r * 0.02, -r * 0.32); ctx.lineTo(-r * 0.18, -r * 0.42);
      ctx.lineTo(-r * 0.3, -r * 0.28); ctx.lineTo(-r * 0.45, -r * 0.4);
      ctx.closePath(); ctx.fill();
      eye(-r * 0.28, r * 0.18); eye(r * 0.22, r * 0.18);
      ctx.strokeStyle = '#221533'; ctx.lineWidth = r * 0.06;
      ctx.beginPath(); ctx.arc(-r * 0.03, r * 0.34, r * 0.16, 0.3, Math.PI - 0.3); ctx.stroke();
      drawLantern(ctx, r * 0.68, -r * 0.72, r * 0.18, '#ffd166', 0.7);
      break;
    }
    default: {
      drawSuitGlyph(ctx, 'ember', 0, 0, r, main);
    }
  }
  ctx.restore();
}

const RARITY_FRAME = { common: '#c8cede', rare: '#ffc94d', epic: '#c99aff' };

// Draw a face-up card. `view` is { def, atk, hp, shieldUp } where atk/hp
// are current values (buffs and damage already applied).
export function drawCard(ctx, view, x, y, w, h, opts = {}) {
  const { def } = view;
  const pal = SUITS[def.suit];
  const s = w / 128;
  ctx.save();
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.rotate) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.rotate);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  // Drop shadow + rarity glow.
  ctx.shadowColor = opts.glow ? pal.main : 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = opts.glow ? 26 : 12;
  ctx.shadowOffsetY = 6;
  const frame = ctx.createLinearGradient(x, y, x, y + h);
  frame.addColorStop(0, pal.main);
  frame.addColorStop(1, pal.deep);
  ctx.fillStyle = frame;
  rr(ctx, x, y, w, h, 12 * s); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = opts.selected ? '#ffe27a' : RARITY_FRAME[def.rarity];
  ctx.lineWidth = (opts.selected ? 4 : 2.4) * s;
  rr(ctx, x + 1.5 * s, y + 1.5 * s, w - 3 * s, h - 3 * s, 11 * s); ctx.stroke();
  if (def.rarity === 'epic') {
    ctx.strokeStyle = 'rgba(255,226,122,0.8)';
    ctx.lineWidth = 1.2 * s;
    rr(ctx, x + 5 * s, y + 5 * s, w - 10 * s, h - 10 * s, 9 * s); ctx.stroke();
  }

  // Name banner, shrunk to fit between the cost lantern and the edge.
  let nameSize = 15.5;
  ctx.font = `bold ${nameSize * s}px ${SERIF}`;
  while (ctx.measureText(def.name).width > w - 46 * s && nameSize > 9) {
    nameSize -= 0.5;
    ctx.font = `bold ${nameSize * s}px ${SERIF}`;
  }
  text(ctx, def.name, x + w / 2 + 11 * s, y + 21 * s, {
    font: `bold ${nameSize * s}px ${SERIF}`, colour: '#fff', align: 'center', shadow: 'rgba(0,0,0,0.5)',
  });

  // Art window.
  const ax = x + 8 * s, ay = y + 30 * s, aw = w - 16 * s, ah = h * 0.34;
  const skyGrad = ctx.createLinearGradient(ax, ay, ax, ay + ah);
  skyGrad.addColorStop(0, '#232a63');
  skyGrad.addColorStop(1, pal.deep);
  ctx.fillStyle = skyGrad;
  rr(ctx, ax, ay, aw, ah, 8 * s); ctx.fill();
  ctx.save();
  rr(ctx, ax, ay, aw, ah, 8 * s); ctx.clip();
  ctx.fillStyle = 'rgba(255,238,203,0.8)';
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.arc(ax + ((i * 47) % 100) / 100 * aw, ay + ((i * 29) % 60) / 100 * ah, 1.3 * s, 0, 6.29);
    ctx.fill();
  }
  const glowGrad = ctx.createRadialGradient(ax + aw / 2, ay + ah / 2, 4, ax + aw / 2, ay + ah / 2, aw * 0.62);
  glowGrad.addColorStop(0, pal.main + '66');
  glowGrad.addColorStop(1, pal.main + '00');
  ctx.fillStyle = glowGrad;
  ctx.fillRect(ax, ay, aw, ah);
  drawMotif(ctx, def.icon, ax + aw / 2, ay + ah / 2 + 2 * s, Math.min(aw, ah) * 0.36, pal);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.2 * s;
  rr(ctx, ax, ay, aw, ah, 8 * s); ctx.stroke();
  // Suit glyph chip on the art window corner.
  ctx.fillStyle = 'rgba(16,12,38,0.75)';
  ctx.beginPath(); ctx.arc(ax + aw - 13 * s, ay + 13 * s, 10.5 * s, 0, 6.29); ctx.fill();
  drawSuitGlyph(ctx, def.suit, ax + aw - 13 * s, ay + 13 * s, 6.5 * s, pal.soft);

  // Text panel.
  const ty = ay + ah + 6 * s;
  ctx.fillStyle = '#fff6e3';
  rr(ctx, x + 8 * s, ty, w - 16 * s, y + h - ty - 8 * s, 8 * s); ctx.fill();
  const kw = KEYWORDS[def.keyword];
  // Keyword pill.
  ctx.font = `bold ${11.5 * s}px ${SANS}`;
  const pillW = ctx.measureText(kw.name.toUpperCase()).width + 16 * s;
  ctx.fillStyle = pal.main;
  rr(ctx, x + w / 2 - pillW / 2, ty + 5 * s, pillW, 17 * s, 8.5 * s); ctx.fill();
  text(ctx, kw.name.toUpperCase(), x + w / 2, ty + 17.5 * s, {
    font: `bold ${11.5 * s}px ${SANS}`, colour: '#fff', align: 'center',
  });
  ctx.fillStyle = '#3d2c1c';
  ctx.font = `${11 * s}px ${SANS}`;
  ctx.textAlign = 'center';
  wrap(ctx, kw.text, x + w / 2, ty + 37 * s, w - 34 * s, 13 * s, 2);
  if (w >= 148) {
    // Flavour only on the large gallery cards, along the panel's foot.
    ctx.fillStyle = '#8a7355';
    ctx.font = `italic ${9.5 * s}px ${SERIF}`;
    wrap(ctx, def.flavour, x + w / 2, y + h - 14 * s, w - 76 * s, 11.5 * s, 1);
  }

  // Cost lantern, top-left, overlapping the frame.
  const cx = x + 15 * s, cy = y + 15 * s;
  drawLantern(ctx, cx, cy, 13.5 * s, '#ffb03a', 0.75);
  text(ctx, String(def.cost), cx, cy + 6 * s, {
    font: `bold ${17 * s}px ${SANS}`, colour: '#4a2405', align: 'center',
  });

  // Attack badge (bottom-left) and health badge (bottom-right).
  const badge = (bx, by, value, colour, glyph) => {
    ctx.fillStyle = colour;
    ctx.strokeStyle = '#fff6e3';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath(); ctx.arc(bx, by, 15 * s, 0, 6.29); ctx.fill(); ctx.stroke();
    text(ctx, String(value), bx, by + 6.5 * s, {
      font: `bold ${18 * s}px ${SANS}`, colour: '#fff', align: 'center', shadow: 'rgba(0,0,0,0.45)',
    });
    void glyph;
  };
  const atkColour = view.atk > def.atk ? '#d98a16' : '#c9331f';
  const hpColour = view.hp < def.hp ? '#c9331f' : '#1e8a4c';
  badge(x + 15 * s, y + h - 15 * s, view.atk, atkColour, 'ATK');
  badge(x + w - 15 * s, y + h - 15 * s, view.hp, hpColour, 'HP');
  if (view.shieldUp) {
    // Little shield bubble over the health badge.
    ctx.fillStyle = 'rgba(140,210,255,0.9)';
    ctx.strokeStyle = '#eaf6ff';
    ctx.lineWidth = 1.6 * s;
    const sx = x + 17 * s, sy = y + 52 * s;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 11 * s);
    ctx.quadraticCurveTo(sx + 10 * s, sy - 8 * s, sx + 9 * s, sy + 1 * s);
    ctx.quadraticCurveTo(sx + 8 * s, sy + 9 * s, sx, sy + 13 * s);
    ctx.quadraticCurveTo(sx - 8 * s, sy + 9 * s, sx - 9 * s, sy + 1 * s);
    ctx.quadraticCurveTo(sx - 10 * s, sy - 8 * s, sx, sy - 11 * s);
    ctx.fill(); ctx.stroke();
  }
  if (opts.dim) {
    ctx.fillStyle = 'rgba(10,10,28,0.52)';
    rr(ctx, x, y, w, h, 12 * s); ctx.fill();
  }
  ctx.restore();
}

export function drawCardBack(ctx, x, y, w, h, opts = {}) {
  const s = w / 128;
  ctx.save();
  if (opts.rotate) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(opts.rotate);
    ctx.translate(-w / 2, -h / 2);
    x = 0; y = 0;
  }
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 5;
  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, '#3a2a72');
  grad.addColorStop(1, '#1c1445');
  ctx.fillStyle = grad;
  rr(ctx, x, y, w, h, 12 * s); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#ffc94d';
  ctx.lineWidth = 2.4 * s;
  rr(ctx, x + 2 * s, y + 2 * s, w - 4 * s, h - 4 * s, 10 * s); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,201,77,0.4)';
  ctx.lineWidth = 1.2 * s;
  rr(ctx, x + 8 * s, y + 8 * s, w - 16 * s, h - 16 * s, 8 * s); ctx.stroke();
  drawLantern(ctx, x + w / 2, y + h / 2 - 6 * s, 26 * s, '#ffb03a', 0.8);
  const suits = ['ember', 'tide', 'gale', 'stone'];
  suits.forEach((suit, i) => {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    drawSuitGlyph(ctx, suit, x + w / 2 + Math.cos(a) * 40 * s, y + h / 2 - 6 * s + Math.sin(a) * 46 * s,
      9 * s, SUITS[suit].soft);
  });
  text(ctx, 'LANTERN DUEL', x + w / 2, y + h - 16 * s, {
    font: `bold ${11 * s}px ${SERIF}`, colour: '#ffd98a', align: 'center',
  });
  ctx.restore();
}

// A rival (or hero) portrait: face, hat variant, suit-coloured collar.
export function drawPortrait(ctx, x, y, r, colours, hat) {
  const [main, soft, skin] = colours;
  ctx.save();
  ctx.translate(x, y);
  // Shoulders / collar.
  ctx.fillStyle = main;
  ctx.beginPath();
  ctx.moveTo(-r * 0.95, r * 1.05);
  ctx.quadraticCurveTo(-r * 0.9, r * 0.35, 0, r * 0.3);
  ctx.quadraticCurveTo(r * 0.9, r * 0.35, r * 0.95, r * 1.05);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = soft;
  ctx.beginPath();
  ctx.moveTo(-r * 0.34, r * 0.34); ctx.lineTo(0, r * 0.78); ctx.lineTo(r * 0.34, r * 0.34);
  ctx.lineTo(r * 0.18, r * 0.3); ctx.lineTo(0, r * 0.58); ctx.lineTo(-r * 0.18, r * 0.3);
  ctx.closePath(); ctx.fill();
  // Face.
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.ellipse(0, -r * 0.18, r * 0.52, r * 0.6, 0, 0, 6.29); ctx.fill();
  // Hair sides.
  ctx.fillStyle = '#33241d';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * r * 0.5, -r * 0.2, r * 0.16, r * 0.48, s * 0.12, 0, 6.29); ctx.fill();
  }
  // Eyes, brows, smile, blush.
  ctx.fillStyle = '#221533';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * r * 0.2, -r * 0.2, r * 0.055, r * 0.085, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#33241d';
    ctx.lineWidth = r * 0.045;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(s * r * 0.3, -r * 0.38); ctx.quadraticCurveTo(s * r * 0.2, -r * 0.44, s * r * 0.1, -r * 0.38);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a4a3b';
  ctx.lineWidth = r * 0.05;
  ctx.beginPath(); ctx.arc(0, -r * 0.02, r * 0.17, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.fillStyle = 'rgba(255,140,140,0.45)';
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * r * 0.36, -r * 0.02, r * 0.1, r * 0.06, 0, 0, 6.29); ctx.fill();
  }
  // Hats.
  if (hat === 'cap') {
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.62, r * 0.58, r * 0.34, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-r * 0.58, -r * 0.66, r * 1.16, r * 0.1);
    drawLantern(ctx, r * 0.52, -r * 0.78, r * 0.14, '#ffd166', 0.6);
  } else if (hat === 'hood') {
    ctx.strokeStyle = main;
    ctx.lineWidth = r * 0.3;
    ctx.beginPath(); ctx.arc(0, -r * 0.22, r * 0.62, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    drawSuitGlyph(ctx, 'tide', 0, -r * 0.92, r * 0.16, soft);
  } else if (hat === 'helm') {
    ctx.fillStyle = '#8a8fa3';
    ctx.beginPath(); ctx.ellipse(0, -r * 0.55, r * 0.6, r * 0.42, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(-r * 0.62, -r * 0.6, r * 1.24, r * 0.12);
    ctx.fillStyle = main;
    ctx.beginPath(); ctx.ellipse(0, -r * 0.98, r * 0.14, r * 0.2, 0, 0, 6.29); ctx.fill();
  } else if (hat === 'mask') {
    ctx.fillStyle = main;
    ctx.beginPath();
    ctx.moveTo(-r * 0.52, -r * 0.42);
    ctx.quadraticCurveTo(0, -r * 0.62, r * 0.52, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.05, 0, -r * 0.16);
    ctx.quadraticCurveTo(-r * 0.45, -r * 0.05, -r * 0.52, -r * 0.42);
    ctx.fill();
    ctx.fillStyle = '#fff';
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.ellipse(s * r * 0.2, -r * 0.3, r * 0.09, r * 0.05, s * -0.3, 0, 6.29); ctx.fill();
    }
    drawSuitGlyph(ctx, 'ember', 0, -r * 0.78, r * 0.17, '#ffb37a');
  } else if (hat === 'crown') {
    ctx.fillStyle = '#ffc94d';
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.58);
    ctx.lineTo(-r * 0.5, -r * 0.95); ctx.lineTo(-r * 0.25, -r * 0.7);
    ctx.lineTo(0, -r * 1.05); ctx.lineTo(r * 0.25, -r * 0.7);
    ctx.lineTo(r * 0.5, -r * 0.95); ctx.lineTo(r * 0.5, -r * 0.58);
    ctx.closePath(); ctx.fill();
    const suits = ['ember', 'tide', 'gale', 'stone'];
    suits.forEach((suit, i) => {
      drawSuitGlyph(ctx, suit, -r * 0.36 + i * r * 0.24, -r * 0.68, r * 0.07, SUITS[suit].main);
    });
  } else { // hero: teal festival hood with a lantern pin
    ctx.strokeStyle = '#159a7c';
    ctx.lineWidth = r * 0.28;
    ctx.beginPath(); ctx.arc(0, -r * 0.22, r * 0.62, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    drawLantern(ctx, r * 0.55, -r * 0.72, r * 0.15, '#ffd166', 0.6);
  }
  ctx.restore();
}
