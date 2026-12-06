/* Namnklapp — skriv ett namn, klappa ihop det i färgade brickor.
   En vuxen skriver ett barns namn ( eller trycker på en namnbricka ); appen delar namnet i
   slag och visar varje del som en färgad bricka. Först klappar Kotten: ett slag per bricka,
   brickorna tänds i takt och namnet sägs. Sedan klappar barnet självt — varje slå på trumman
   tänds nästa bricka. När alla brickor lyser finns det ingen tid kvar, inga missade slag
   och inget fel: bara stjärna, konfetti och " Två slag! ". Sex? tre namn → fest.
   Tränar: stavelsemedvetenhet i barnets eget namn ("Beats in My Name") — förstaposten i
   trappan före rim och första ljud (Lundberg 2007).
   Lgr22: språk och kommunikation (språklig medvetenhet).
   Ingen text att läsa för barnet, ingen mikrofon, ingen tidspress. Allt i canvas. */
'use strict';

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

const COL = {
  ink: '#3f3a34', dim: '#7d766c', cream: '#fffaf3', paper: '#fffdf7',
  sky1: '#bfe3ef', sky2: '#e6f3e4', grass: '#a8cf8e', grassD: '#8bbb74',
  pine: '#5f8f5b', pineD: '#47713f', trunk: '#9a7038',
  wood: '#d8a866', woodD: '#a87b3f', woodL: '#f0d5aa',
  mint: '#7bcbb6', mintD: '#4fae94', coral: '#ef8064', coralD: '#c9553f',
  star: '#f7c948', starD: '#dfa616', sun: '#ffd75e',
  skin: '#fff4dc', skinD: '#e8d3ad', blush: '#f19a86'
};
const FARG = [COL.mintD, COL.coral, '#e8a33d', '#6fa8dc', COL.pine];

const SESSION = 3;                       // tre namn → fest
const BEAT = 0.66;                       // sekunder mellan Kottens slag (lyssnafasen)
const LEAD = 1.1;                        // innan första slaget (namnet hinner sägas)

const ROST = {
  intro: 'Namnklapp!',
  hint: 'Skriv ett namn. Sen klappar vi det!',
  lyssna: 'Lyssna först!',
  klappa: 'Nu klappar du!',
  omkapp: 'Klappa ett slag till!',
  fest: 'Tre namn! Nu är det fest!',
  fler: 'Fler namn!',
  bra: 'Bra klappat!'
};
const TALORD = ['', 'Ett slag!', 'Två slag!', 'Tre slag!', 'Fyra slag!', 'Fem slag!', 'Sex slag!'];

/* ---------------- stavelsedelning ----------------
   En vokal = en kärna. Mellan två kärnor läggs gränsen där det som blir den andra
   syvllabens begynnelse är ett möjligt svenskt inledningsljud ("ls" går inte → el|sa;
   "rt" går inte → mar|tin; "c" går → lu|cy). Två likadana konsonanter delas alltid på
   mitten (mar|re, kot|te). Saknas syvlar räcker ett slag — aldrig ett fel. */
const VOW = 'aeiouyåäöéü';
const ONSET2 = ['bl','br','dr','fr','gl','gr','kl','kr','pl','pr','sl','sm','sn','sp','st',
  'tr','sk','sj','sch','ch','tj','kn','gn','hj','vj','rj','lj','mj','qu','skr','str'];
function onsetOK(rest) {
  if (rest.length <= 1) return true;
  if (rest.length === 2) return ONSET2.indexOf(rest.toLowerCase()) >= 0;
  return false; /* trestavelseslängder: sällan i namn, gränsen faller isär av sig själv */
}
function stavelser(namn) {
  const raa = String(namn || '');
  /* skiljevinklar (bindestreck, blanksteg, apostrov) är alltid en gräns i sig:
     "Lars-Erik" blir två namn som klappas var för sig, aldrig "sErik". */
  const delar = raa.split(/[^\u00C0-\u024Fa-zåäöéüA-ZÅÄÖÉÜ]+/).filter(Boolean);
  if (!delar.length) return [];
  if (delar.length > 1) {
    let ut = [];
    for (const d of delar) ut = ut.concat(stavelser(d));
    return ut;
  }
  const s = delar[0];
  const low = s.toLowerCase();
  const vok = [];
  for (let i = 0; i < low.length; i++) if (VOW.indexOf(low[i]) >= 0) vok.push(i);
  if (vok.length <= 1) return [s];
  const starts = [0];
  for (let k = 0; k < vok.length - 1; k++) {
    const a = vok[k], b = vok[k + 1];
    const run = low.slice(a + 1, b);
    if (!run) { starts.push(b); continue; }
    let val = run.length;                 /* standard: tomt inledningsljud, allt hänger kvar */
    for (let j = 0; j < run.length; j++) { if (onsetOK(run.slice(j))) { val = j; break; } }
    starts.push(a + 1 + val);
  }
  const ut = [];
  for (let k = 0; k < starts.length; k++) {
    const from = starts[k], to = (k + 1 < starts.length) ? starts[k + 1] : s.length;
    if (to > from) ut.push(s.slice(from, to));
  }
  return ut.length ? ut : [s];
}

/* ---------------- tillstånd ---------------- */
let W = 0, H = 0, DPR = 1, T0 = performance.now();
const L = { portrait: true, bricks: [], brickBot: 0 };
const G = {
  screen: 'intro', phase: 'vila',
  namn: '', stav: [], hits: [], fired: [], hitA: [],
  beats: [], t0: 0, stars: 0, namnKlara: [],
  drum: 0, mallet: 0, bob: 0, pop: -9, until: 0,
  paunnat: false, ptil: 0, vu: 0,
  conf: [], t: 0, hits_: [], free: -9, demoVisas: 0
};
window.__errs = [];

/* Skolappar's snippet (index.html): one name clapped is a round, for a teacher's class mode */
const report = (name, value) => window.skolappar?.event(name, value);

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function now() { return (performance.now() - T0) / 1000; }

/* ---------------- canvas och layout ---------------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.max(300, window.innerWidth || 300);
  H = Math.max(300, window.innerHeight || 300);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
}

function layout() {
  L.portrait = H >= W;
  L.top = Math.max(42, H * (L.portrait ? 0.062 : 0.070));
  L.titleFs = clamp(Math.min(W * 0.036, H * 0.030), 13, 22);
  L.startX = W * 0.045;

  /* trumma + Kotten (samma mått som syskonspelet Ramsa i takt) */
  L.drumW = L.portrait ? Math.min(W * 0.78, H * 0.42, 520) : Math.min(W * 0.46, H * 0.46, 540);
  L.drumH = L.drumW * 0.34;
  L.drumCX = W / 2;
  L.drumCY = L.portrait ? H * 0.775 : H * 0.775;
  L.skinCY = L.drumCY - L.drumH * 0.30;
  L.skinRX = L.drumW / 2;
  L.skinRY = L.drumW * 0.125;
  L.kW = clamp(Math.min(W * 0.42, H * 0.30, 260), 84, 260);
  L.kX = L.drumCX - L.drumW * 0.46;
  L.kFeet = L.drumCY + L.drumH * 0.52;

  /* stjärnraden uppe till höger */
  L.medR = clamp(Math.min(W, H) * 0.021, 7, 14);
  L.medGap = L.medR * 2.35;
}

/* ---------------- små hjälpare ---------------- */
function rr(x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(x, y, rx, ry, fill) {
  ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function tri(a, b, c, fill) {
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
  ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); }
}
function setFont(fs) { ctx.font = 'bold ' + fs.toFixed(1) + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif'; }
function mw(str, fs) { setFont(fs); return ctx.measureText(str).width; }
function text(str, x, y, fs, col, align) {
  setFont(fs);
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col || COL.ink;
  ctx.fillText(str, x, y);
}
function fitFont(str, fs, maxW, min) {
  let f = fs;
  while (mw(str, f) > maxW && f > min) f -= 0.5;
  return f;
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = actx; if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SND = {
  tick: () => { tone(1150, 0.045, 'square', 0.022); tone(180, 0.10, 'sine', 0.05); },
  hit: () => { tone(1400, 0.05, 'triangle', 0.05); tone(320, 0.13, 'sine', 0.06); },
  extra: () => { tone(600, 0.05, 'sine', 0.02); },
  tryck: () => { tone(520, 0.06, 'sine', 0.026); },
  pling: () => { tone(784, 0.11, 'triangle', 0.045); tone(1046, 0.13, 'triangle', 0.035, 0.06); },
  stopp: () => { tone(420, 0.12, 'sine', 0.024); },
  win: () => { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.1)); }
};

/* ---------------- röst ---------------- */

function speak(str, nu) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}

/* ---------------- bakgrund, Kotten, trumma ---------------- */
function drawBg(sol) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.sky2); g.addColorStop(0.55, '#e9f4e1'); g.addColorStop(1, COL.grass);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (sol !== false) {
    el(W * 0.88, H * 0.10, Math.min(W, H) * 0.065, Math.min(W, H) * 0.065, 'rgba(255,231,150,.80)');
    el(W * 0.88, H * 0.10, Math.min(W, H) * 0.045, Math.min(W, H) * 0.045, 'rgba(255,244,200,.9)');
  }
  const hy = H * 0.70;
  for (let i = 0; i < 7; i++) {
    const x = (i * 0.17 + 0.03) * W;
    const s = 0.05 + ((i * 37) % 13) / 200;
    tri([x, hy - H * s * 1.7], [x - H * s * 0.8, hy], [x + H * s * 0.8, hy], COL.pine);
    tri([x, hy - H * s * 1.7], [x - H * s * 0.45, hy - H * s * 0.6], [x + H * s * 0.45, hy - H * s * 0.6], COL.pineD);
  }
  ctx.fillStyle = COL.grassD;
  ctx.fillRect(0, hy, W, H - hy);
}

function drawKotten(x, feet, size, wave, bob) {
  if (!window.KOTTEN) return;
  ctx.save();
  el(x, feet - size * 0.02, size * 0.24, size * 0.05, 'rgba(60,80,50,.20)');
  KOTTEN.drawAtFeet(ctx, x, feet - (bob || 0), size, { wave: !!wave });
  ctx.restore();
}

function drawDrum() {
  const cx = L.drumCX, w = L.drumW, h = L.drumH;
  const cy = L.skinCY, rx = L.skinRX, ry = L.skinRY, bot = cy + h;

  el(cx, bot + h * 0.10, w * 0.52, h * 0.16, 'rgba(60,80,50,.16)');
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy);
  ctx.lineTo(cx - rx, bot - h * 0.22);
  ctx.quadraticCurveTo(cx - rx, bot, cx, bot);
  ctx.quadraticCurveTo(cx + rx, bot, cx + rx, bot - h * 0.22);
  ctx.lineTo(cx + rx, cy);
  ctx.closePath();
  const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
  g.addColorStop(0, COL.woodD); g.addColorStop(0.35, COL.wood); g.addColorStop(0.72, COL.woodL); g.addColorStop(1, COL.woodD);
  ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,82,36,.55)'; ctx.stroke();

  ctx.strokeStyle = 'rgba(120,82,36,.28)'; ctx.lineWidth = 2;
  for (let i = 1; i < 6; i++) {
    const x = cx - rx + (2 * rx) * (i / 6);
    ctx.beginPath(); ctx.moveTo(x, cy + ry * 0.5); ctx.lineTo(x, bot - h * 0.16); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(120,82,36,.5)'; ctx.lineWidth = Math.max(3, h * 0.07);
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy + h * 0.34); ctx.quadraticCurveTo(cx, cy + h * 0.46, cx + rx, cy + h * 0.34);
  ctx.stroke();

  el(cx, cy, rx, ry, COL.skinD);
  el(cx, cy - ry * 0.10, rx * 0.97, ry * 0.86, COL.skin);
  ctx.strokeStyle = 'rgba(168,123,63,.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();

  /* slaget: ring som vidgar sig */
  if (G.drum > 0) {
    const p = 1 - G.drum;
    ctx.strokeStyle = 'rgba(255,255,255,' + (0.65 * G.drum).toFixed(2) + ')';
    ctx.lineWidth = 6 * G.drum + 1;
    ctx.beginPath(); ctx.ellipse(cx, cy, rx * (0.3 + 0.6 * p), ry * (0.3 + 0.6 * p), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  /* trumpinnarna */
  const sw = G.mallet;
  const handY = cy - h * 0.42;
  const tipY = cy - ry * 0.15 + (1 - sw) * -h * 0.26;
  for (const s of [-1, 1]) {
    const hx = cx + s * (rx * 1.02), hy = handY - (1 - sw) * h * 0.12;
    const tx2 = cx + s * rx * 0.42, ty2 = tipY;
    ctx.strokeStyle = COL.woodD; ctx.lineWidth = Math.max(5, w * 0.012); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx2, ty2); ctx.stroke();
    el(tx2, ty2, Math.max(5, w * 0.016), Math.max(5, w * 0.016), '#c9553f');
  }
}

/* ---------------- stjärnrad ---------------- */
function drawMedaljer() {
  const n = SESSION;
  const totalW = (n - 1) * L.medGap;
  const x0 = W - 14 - L.medR - totalW;
  const y = L.top;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * L.medGap;
    const klar = i < G.stars;
    starPath(x, y, L.medR * (klar ? 1 : 0.86));
    ctx.fillStyle = klar ? COL.star : 'rgba(120,110,95,.16)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = klar ? COL.starD : 'rgba(95,85,70,.30)';
    ctx.stroke();
  }
}

/* ---------------- färgade namnbrickor ----------------
   Varje del av namnet blir en bricka. Omkretsen räknas om varje bildruta (namnet ändras
   när en ny vuxen skrivit ett nytt) och L.brickar används av pillen, konfettin och
   testkroken på samma ställe. */
function raknaBricks() {
  const n = G.stav.length;
  L.bricks = [];
  if (!n) { L.brickBot = 0; return; }
  const pad = 9;
  const maxRowW = W - 36;
  const Gron = L.portrait ? Math.min(W * 0.105, H * 0.075) : Math.min(W * 0.07, H * 0.115);
  let rows = 1;
  if (n > 4) rows = 2;
  const perRow = Math.ceil(n / rows);
  let fs = clamp(Gron, 16, 54);
  const fx = (piece, f) => mw(piece, f) + pad * 2;
  function rowWidth(f, from0, till) {
    let wsum = 0;
    for (let i = from0; i < till; i++) wsum += fx(G.stav[i], f) + 10;
    return wsum - 10;
  }
  /* krymp tills den bredaste raden får plats */
  while (fs > 17) {
    let ok = true;
    for (let r = 0; r < rows; r++) {
      const from0 = r * perRow, till = Math.min(n, (r + 1) * perRow);
      if (till > from0 && rowWidth(fs, from0, till) > maxRowW) { ok = false; break; }
    }
    if (ok) break;
    fs -= 1;
  }
  const h = Math.max(60, fs * 1.85);
  const y0 = Math.max(L.top + L.titleFs * 3.0, H * (L.portrait ? 0.155 : 0.175));
  const rowH = h + 12;
  for (let r = 0; r < rows; r++) {
    const from0 = r * perRow, till = Math.min(n, (r + 1) * perRow);
    if (till <= from0) continue;
    const wRow = rowWidth(fs, from0, till);
    let x = W / 2 - wRow / 2;
    for (let i = from0; i < till; i++) {
      const piece = G.stav[i];
      const w = fx(piece, fs);
      L.bricks.push({ i: i, piece: piece, x: x + w / 2, y: y0 + r * rowH, w: w, h: h, fs: fs });
      x += w + 10;
    }
  }
  const rowsUsed = Math.ceil(n / perRow);
  L.brickBot = y0 + (rowsUsed - 1) * rowH + h / 2;
}

function drawBricks(t) {
  raknaBricks();
  for (const b of L.bricks) {
    const tänd = !!G.hits[b.i];
    const demo = G.phase === 'lyssna' && G.fired[b.i];
    const a = G.hitA[b.i] || 0;
    const sq = 1 + a * 0.14;
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.scale(sq, sq);
    rr(-b.w / 2, -b.h / 2, b.w, b.h, b.h * 0.24);
    if (tänd) {
      ctx.fillStyle = FARG[b.i % FARG.length];
      ctx.shadowColor = 'rgba(250,200,60,.55)'; ctx.shadowBlur = 14 + a * 20;
    } else if (demo) {
      ctx.fillStyle = COL.star;
      ctx.shadowColor = 'rgba(250,200,60,.4)'; ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = 'rgba(120,110,95,.14)';
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = G.phase === 'lyssna' && !demo && !tänd ? 0.75 : 1;
    ctx.fill();
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0;
    ctx.lineWidth = 3;
    ctx.strokeStyle = tänd ? 'rgba(63,58,52,.35)' : 'rgba(95,85,70,.30)';
    ctx.stroke();
    const fsF = fitFont(b.piece, b.fs, b.w - 16, 12);
    text(b.piece, 0, 2, fsF, tänd || demo ? '#fffaf3' : COL.dim, 'center');
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

/* ---------------- meddelandepill ---------------- */
function drawPill(msg, kraft) {
  const fs = clamp(Math.min(W, H) * 0.037, 14, 26);
  const pw = mw(msg, fs) + fs * 1.7;
  const py = Math.min(L.brickBot + Math.max(34, fs * 1.6), H * 0.62);
  rr(W / 2 - pw / 2, py - fs * 0.85, pw, fs * 1.7, fs * 0.85);
  ctx.fillStyle = kraft ? 'rgba(255,255,255,.92)' : 'rgba(255,255,255,.72)';
  ctx.fill();
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(95,85,70,.22)'; ctx.stroke();
  text(msg, W / 2, py + 1, fs, kraft ? COL.mintD : COL.dim, 'center');
  return { id: 'pill', x: W / 2, y: py, w: pw, h: fs * 1.7 };
}

/* ---------------- vidare-knapp ---------------- */
function drawVidare(cx, cy, r, typ, tint) {
  const p = 1 + 0.035 * Math.sin(G.t * 6.2);
  el(cx, cy + r * 0.10, r * 1.02, r * 0.98, 'rgba(60,80,50,.16)');
  el(cx, cy, r * p, r * p, tint || COL.mint);
  el(cx, cy, r * p * 0.88, r * p * 0.88, 'rgba(255,255,255,.22)');
  if (typ === 'play') {
    tri([cx - r * 0.22, cy - r * 0.34], [cx - r * 0.22, cy + r * 0.34], [cx + r * 0.40, cy], '#fffaf3');
  } else {
    const r0 = r * 0.44, a0 = 0.95, a1 = Math.PI * 2 - 0.10;
    ctx.strokeStyle = '#fffaf3'; ctx.lineWidth = r * 0.15; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r0, a0, a1); ctx.stroke();
    const ex = cx + Math.cos(a1) * r0, ey = cy + Math.sin(a1) * r0;
    const tx2 = -Math.sin(a1), ty2 = Math.cos(a1);
    const nx = Math.cos(a1), ny = Math.sin(a1);
    const hs = r * 0.30;
    tri([ex + tx2 * hs * 1.05, ey + ty2 * hs * 1.05],
      [ex - nx * hs * 0.85, ey - ny * hs * 0.85],
      [ex + nx * hs * 0.85, ey + ny * hs * 0.85], '#fffaf3');
  }
  return { id: typ === 'play' ? 'start' : 'igen', x: cx, y: cy, r: r * p + 10 };
}

/* ---------------- skärmar ---------------- */
const skrivEl = document.getElementById('skriv');
const namnIn = document.getElementById('namnIn');
function synnaSkriv() { if (skrivEl) skrivEl.hidden = (G.screen !== 'intro'); }

function drawIntro() {
  drawBg();
  const titleFs = clamp(Math.min(W * 0.070, H * 0.070), 22, 44);
  text('Namnklapp', W / 2, H * (L.portrait ? 0.085 : 0.095), titleFs, COL.ink, 'center');
  text('Klappa ihop ett namn med Kotten', W / 2, H * (L.portrait ? 0.085 : 0.095) + titleFs * 0.95,
    clamp(titleFs * 0.34, 12, 18), COL.dim, 'center');

  /* två tända exempelbrickor som visar vad som händer: Mar · re */
  const demo = ['Mar', 're'];
  let fs = clamp(Math.min(W * 0.075, H * 0.075), 20, 44);
  const pad = 9;
  let total = -10;
  for (const p of demo) total += mw(p, fs) + pad * 2 + 10;
  if (total > W - 60) { fs = 18; total = -10; for (const p of demo) total += mw(p, fs) + pad * 2 + 10; }
  const h = Math.max(52, fs * 1.85);
  const y = H * (L.portrait ? 0.615 : 0.64);
  let x = W / 2 - total / 2;
  demo.forEach((p, i) => {
    const w = mw(p, fs) + pad * 2;
    rr(x, y - h / 2, w, h, h * 0.24);
    ctx.fillStyle = FARG[i % FARG.length]; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(63,58,52,.35)'; ctx.stroke();
    text(p, x + w / 2, y + 2, fs, '#fffaf3', 'center');
    x += w + 10;
  });
  el(x - 5 + h * 0.9, y, h * 0.30, h * 0.30, COL.star);
  starPath(x - 5 + h * 0.9, y, h * 0.22);
  ctx.fillStyle = COL.starD; ctx.fill();

  drawKotten(W * 0.155, H * 0.985, clamp(Math.min(W * 0.26, H * 0.26), 90, 210), true, 0);
  /* en liten trumma nere till höger, provslag var fjärde sekund */
  const dw = clamp(Math.min(W * 0.34, H * 0.20), 90, 220);
  el(W * 0.84, H * 0.90, dw * 0.5, dw * 0.16, 'rgba(60,80,50,.14)');
  el(W * 0.84, H * 0.87, dw * 0.44, dw * 0.13, COL.woodL);
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(120,82,36,.5)';
  ctx.beginPath(); ctx.ellipse(W * 0.84, H * 0.87, dw * 0.44, dw * 0.13, 0, 0, Math.PI * 2); ctx.stroke();

  G.hits_ = [{ id: 'hit', x: W / 2, y: H / 2, w: W, h: 0 }];
}

function drawSpel() {
  drawBg(false);
  text('Namnklapp', Math.max(L.startX, 78), L.top, L.titleFs, COL.dim, 'left');
  drawMedaljer();
  drawBricks();

  let msg = '', kraft = false;
  if (G.phase === 'lyssna') { msg = 'Lyssna!'; }
  else if (G.phase === 'klappa') { msg = 'Nu klappar du!'; kraft = true; }
  else if (G.phase === 'klart') {
    const tal = TALORD[G.stav.length];
    msg = tal || 'Bra klappat!';
    kraft = true;
  }
  if (msg) drawPill(msg, kraft);

  drawDrum();
  drawKotten(L.kX, L.kFeet, L.kW, G.phase === 'lyssna', G.bob * 6);
}

function drawFest() {
  drawBg();
  text('Tre namn!', W / 2, H * 0.075, clamp(Math.min(W * 0.058, H * 0.055), 20, 36), COL.ink, 'center');

  const names = G.namnKlara.length ? G.namnKlara : [G.namn];
  const portrait = L.portrait;
  const cols = portrait ? 1 : 3;
  const rows = Math.ceil(names.length / cols);
  const availW = W * 0.86, availH = H * 0.50;
  const cw = Math.min(availW / cols - 14, 340);
  const chh = Math.min(availH / rows - 14, portrait ? 150 : 240);
  const gapX = 14, gapY = 14;
  const totalW = cols * cw + (cols - 1) * gapX;
  const totalH = rows * chh + (rows - 1) * gapY;
  const x0 = W / 2 - totalW / 2 + cw / 2;
  const y0 = Math.max(H * 0.14, H * 0.44 - totalH / 2 + chh / 2);

  G.hits_ = [];
  names.forEach((namn, i) => {
    const c = i % cols, r2 = Math.floor(i / cols);
    const x = x0 + c * (cw + gapX), y = y0 + r2 * (chh + gapY);
    const bob = Math.sin(G.t * 2.2 + i) * 2;
    rr(x - cw / 2, y - chh / 2 + bob, cw, chh, cw * 0.10);
    ctx.fillStyle = COL.paper; ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = G.free === i ? COL.mintD : 'rgba(150,113,70,.35)';
    ctx.stroke();
    const stav = stavelser(namn);
    const fs = fitFont(namn, chh * 0.30, cw - 28, 14);
    text(namn, x, y - chh * 0.14 + bob, fs, COL.ink, 'center');
    /* antalet slag som färgade prickar */
    let pr = Math.min(cw * 0.035, 12);
    const gap = pr * 2.6;
    const tw = (stav.length - 1) * gap;
    for (let k = 0; k < stav.length; k++) {
      el(x - tw / 2 + k * gap, y + chh * 0.22 + bob, pr, pr, FARG[k % FARG.length]);
    }
    const nFs = clamp(chh * 0.13, 11, 15);
    text(TALORD[stav.length] || 'Bra!', x, y + chh * 0.42 + bob, nFs, COL.dim, 'center');
    G.hits_.push({ id: 'fest:' + i, x: x, y: y, w: cw * 1.04, h: chh * 1.04 });
  });

  const r = clamp(Math.min(W, H) * (portrait ? 0.068 : 0.075), 28, 54);
  const by = H - r - 22;
  G.hits_.push(drawVidare(W * (portrait ? 0.5 : 0.86), by, r, 'igen', COL.coral));
  if (portrait) drawKotten(W * 0.84, H * 0.985, clamp(Math.min(W * 0.24, H * 0.22), 80, 180), true, 0);
  else drawKotten(W * 0.075, H * 0.985, L.kW * 0.85, true, 0);
}

/* ---------------- spel ---------------- */
function startNamn(namn) {
  const st = stavelser(namn);
  if (!st.length) { SND.tryck(); return; }
  G.namn = namn;
  G.stav = st;
  G.screen = 'spel';
  G.phase = 'lyssna';
  G.hits = st.map(() => false);
  G.hitA = st.map(() => 0);
  G.fired = st.map(() => false);
  G.pop = 0;
  G.until = 0;
  G.t0 = now() + LEAD;
  G.beats = [];
  for (let i = 0; i < st.length; i++) G.beats.push(G.t0 + i * BEAT);
  G.demoVisas = 0;
  synnaSkriv();
  report('round_start');
  speak(namn, true);
}

function borjaKlappa() {
  if (G.phase === 'klappa') return;
  G.phase = 'klappa';
  G.fired = G.fired.map(() => false);
  speak(ROST.klappa, true);
}

function barnetsSlag() {
  if (G.phase === 'lyssna') { /* otålmodigt barn: hoppa till sin egen tur */
    borjaKlappa();
    G.mallet = 1;
    return;
  }
  if (G.phase !== 'klappa') { G.mallet = 1; SND.extra(); return; }
  let i = -1;
  for (let k = 0; k < G.hits.length; k++) if (!G.hits[k]) { i = k; break; }
  if (i < 0) { G.mallet = 1; SND.extra(); return; }
  G.hits[i] = true;
  G.hitA[i] = 1;
  G.mallet = 1;
  G.drum = 1;
  G.vu = 0;
  SND.hit();
  if (L.bricks[i]) konfetti(L.bricks[i].x, L.bricks[i].y, 6);
  if (G.hits.every(Boolean)) klarat();
}

function klarat() {
  G.phase = 'klart';
  report('round_done', 100);   // no wrong claps: the name clapped is the task done
  G.stars = Math.min(SESSION, G.stars + 1);
  G.namnKlara.push(G.namn);
  SND.win();
  konfetti(W / 2, L.brickBot || H * 0.4, 24);
  const tal = TALORD[G.stav.length];
  speak(tal && tal !== '' ? tal : ROST.bra, true);
  G.until = now() + 2.6;
}

function nastaSteg() {
  if (G.stars >= SESSION) {
    G.screen = 'fest';
    G.phase = 'vila';
    G.free = -9;
    speak(ROST.fest, true);
    SND.win();
    for (let i = 0; i < 40; i++) setTimeout(() => konfetti(W * Math.random(), H * 0.2 + Math.random() * H * 0.3, 1), i * 60);
    return;
  }
  tillIntro();
}

function tillIntro() {
  G.screen = 'intro';
  G.phase = 'vila';
  G.until = 0;
  G.namn = ''; G.stav = []; G.hits = []; G.fired = []; G.hitA = []; G.beats = [];
  raknaBricks();
  synnaSkriv();
  if (namnIn) { namnIn.value = ''; try { namnIn.blur(); } catch (e) {} }
}

function nollstall() {
  G.stars = 0; G.namnKlara = [];
}

function konfetti(x, y, n) {
  for (let i = 0; i < n; i++) {
    G.conf.push({
      x: x, y: y, vx: (Math.random() - 0.5) * 320, vy: -120 - Math.random() * 220,
      s: 5 + Math.random() * 7, a: Math.random() * 6.3, va: (Math.random() - 0.5) * 8,
      liv: 1.0 + Math.random() * 0.5,
      col: [COL.star, COL.mint, COL.coral, '#fffaf3', COL.sun][i % 5]
    });
  }
}

/* ---------------- uppdatering ---------------- */
function update(dt) {
  G.t = now();
  if (G.pop > -8) G.pop += dt;
  G.mallet = Math.max(0, G.mallet - dt * 5.5);
  G.drum = Math.max(0, G.drum - dt * 3.2);
  G.bob = Math.max(0, G.bob - dt * 4.5);
  for (let i = 0; i < G.hitA.length; i++) G.hitA[i] = Math.max(0, (G.hitA[i] || 0) - dt * 3);

  if (G.screen === 'spel' && G.phase === 'lyssna') {
    for (let i = 0; i < G.beats.length; i++) {
      if (!G.fired[i] && G.t >= G.beats[i]) {
        G.fired[i] = true; G.mallet = 1; G.bob = 1; G.demoVisas = i + 1; SND.tick();
      }
    }
    const sista = G.beats.length ? G.beats[G.beats.length - 1] : 0;
    if (G.t > sista + 0.6) borjaKlappa();
  }
  if (G.screen === 'spel' && G.phase === 'klappa') {
    G.vu += dt;
    if (G.vu > 7 && !G.paunnat) { G.paunnat = true; speak(ROST.omkapp); G.vu = 0; }
    if (G.vu > 10) G.vu = 0;
  } else { G.paunnat = false; }

  if (G.screen === 'spel' && G.phase === 'vila' && G.until && G.t > G.until) {
    G.until = 0;
    nastaSteg();
  }
  if (G.screen === 'spel' && G.phase === 'klart' && G.until && G.t > G.until) {
    G.until = 0;
    nastaSteg();
  }

  for (const c of G.conf) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 420 * dt; c.a += c.va * dt; c.liv -= dt;
  }
  G.conf = G.conf.filter(c => c.liv > 0 && c.y < H + 40);
}

/* ---------------- pek ---------------- */
function hitAt(x, y) {
  const list = (G.screen === 'spel') ? [] : G.hits_;
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i];
    if (h.r != null) {
      if ((x - h.x) ** 2 + (y - h.y) ** 2 <= h.r * h.r) return h;
    } else if (Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= h.h / 2) return h;
  }
  return null;
}

function onDown(x, y) {
  audio();
  if (G.screen === 'spel') {
    if (G.phase === 'klart') { if (G.until) G.until = G.t - 0.01; return; }
    barnetsSlag();
    return;
  }
  const h = hitAt(x, y);
  if (!h) return;
  const id = String(h.id);
  if (id === 'start' || id === 'igen') {
    SND.tryck(); nollstall();
    if (id === 'igen') { speak(ROST.fler, true); }
    tillIntro();
    return;
  }
  if (id.indexOf('fest:') === 0) {
    const i = +id.split(':')[1];
    const namn = G.namnKlara[i];
    if (namn) { SND.tryck(); G.free = i; speak(namn, true); }
  }
}

cv.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  const r = cv.getBoundingClientRect();
  onDown(e.clientX - r.left, e.clientY - r.top);
});
cv.addEventListener('pointerup', (e) => { e.preventDefault(); });
cv.addEventListener('pointercancel', () => {});
cv.addEventListener('contextmenu', (e) => e.preventDefault());
cv.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

/* ---------------- startsidans textfält ---------------- */
function skicka() {
  audio();
  const namn = (namnIn && namnIn.value || '').trim();
  if (!namn) { SND.tryck(); try { namnIn.focus(); } catch (e) {} return; }
  SND.tryck();
  if (namnIn) { try { namnIn.blur(); } catch (e) {} }
  startNamn(namn);
}
if (document.getElementById('skicka')) document.getElementById('skicka').addEventListener('click', skicka);
if (namnIn) {
  namnIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); skicka(); } });
  namnIn.addEventListener('focus', () => { audio(); });
}
const chiprad = document.getElementById('chiprad');
if (chiprad) {
  chiprad.addEventListener('click', (e) => {
    const b = e.target.closest('[data-namn]');
    if (!b) return;
    audio();
    SND.tryck();
    startNamn(b.getAttribute('data-namn'));
  });
}

/* ---------------- loop ---------------- */
let last = performance.now();
function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - last) / 1000);
  last = nowMs;
  try {
    if (W !== window.innerWidth || H !== window.innerHeight) resize();
    update(dt);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (G.screen === 'intro') drawIntro();
    else if (G.screen === 'spel') drawSpel();
    else drawFest();

    for (const c of G.conf) {
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.a);
      ctx.fillStyle = c.col;
      ctx.globalAlpha = Math.min(1, c.liv);
      ctx.fillRect(-c.s / 2, -c.s / 2, c.s, c.s * 0.6);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  } catch (e) {
    window.__errs.push(e.message);
  }
  requestAnimationFrame(frame);
}

/* ---------------- start ---------------- */
resize();
synnaSkriv();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
T0 = performance.now();

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
requestAnimationFrame(frame);

/* ---------------- testkrok ---------------- */
window.__nk = {
  state() {
    return {
      screen: G.screen, fase: G.phase, namn: G.namn, stav: G.stav.slice(),
      hits: G.hits.map(Boolean), fired: G.fired.map(Boolean),
      stars: G.stars, namnKlara: G.namnKlara.slice(),
      bricks: L.bricks.map(b => ({ i: b.i, x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.w) })),
      t: +G.t.toFixed(2), errs: window.__errs.slice(), size: [W, H]
    };
  },
  syll(s) { return stavelser(s); },
  start(n) { startNamn(n || 'Marre'); return this.state(); },
  hoppa() { borjaKlappa(); return this.state(); },
  slag() { barnetsSlag(); return this.state(); },
  klar() { /* kör klart rundan via riktiga slag utan att vänta */ barnetsSlag(); return this.state(); },
  allaklappa() { let guard = 0; while (G.phase === 'klappa' && guard++ < 12) barnetsSlag(); return this.state(); },
  vidare() { if (G.until) G.until = G.t - 0.01; return this.state(); },
  fest() { G.stars = SESSION; G.screen = 'fest'; G.phase = 'vila'; G.hits_ = []; return this.state(); },
  nollstall() { nollstall(); return this.state(); },
  tick(n) { /* spola lyssnfasen */ for (let i = 0; i < n; i++) update(0.2); return this.state(); },
  layout() { return JSON.parse(JSON.stringify(L)); }
};