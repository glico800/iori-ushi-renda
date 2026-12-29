{
// ===== ここを かえると あそびかたが かわる =====
const TAPS = 100;        // 何回タップで いっぱいになるか
const HERD = 60;         // いっぱいのときの牛の数
const ADULT_AT = .5;     // 全体のどこで大人になるか（.5 = 半分の50回）
const SLOW = .12, FAST = 2.3;   // 最初と最後の走る速さ
const CRY_FIRST = [1.2, 3], CRY_NEXT = [7, 13];   // 2回目から：最初の「ギャー！」までの秒数、次までの秒数
const SUPER = 8, SUPER_SPEED = 2;               // スーパーモードの秒数、何倍速か
const DANCE = [2.5, 4.7];                       // 「ギャー！」から何秒後に踊り始めて、終わるか
const DAY = [15, 28], NIGHT = [10, 15];          // 昼の長さ、夜の長さ（秒。毎回この間で変わる）
const COATS = [['#ffffff','#4b3a38'],['#ffffff','#4b3a38'],['#fff4e0','#d08a4e'],['#e0a068','#fff4e0']];

const $ = id => document.getElementById(id);
const cv = $('cv'), g = cv.getContext('2d'), stage = $('stage');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, t) => a + (b - a) * t;
const lim = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ease = t => { t = lim(t); return t * t * (3 - 2 * t); };
const INK = '#4a302a';

let W, H, S, dpr, scene;
let cows = [], bits = [], taps = 0, boost = 0, grown = 0, state = 'run', clock = 0, stageNo = 0, hero = null, round = 0, talk = null, cryIn = 0, superT = 0, sayTimer;
let nightScene, isNight = false, dark = 0, turnIn = rnd(...DAY);   // dark：0=昼 〜 1=夜
const plants = Array.from({ length: 46 }, () => [Math.random(), Math.random()]);
const stars = Array.from({ length: 90 }, () => [Math.random(), Math.random(), Math.random()]);   // hero：空で1回転して赤ちゃんになる牛

function resize() {
  W = stage.clientWidth; H = stage.clientHeight;
  if (!W || !H) return;
  S = Math.sqrt(W * H);
  dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = W * dpr; cv.height = H * dpr;
  scene = paintScene(false); nightScene = paintScene(true);
}

// ---- 背景：上半分が天空、下半分が牧場。1回だけ描いておく ----
function paintScene(night) {
  const scene = document.createElement('canvas');
  scene.width = W * dpr; scene.height = 2 * H * dpr;
  const q = scene.getContext('2d'); q.scale(dpr, dpr);
  const oval = (x, y, a, b, c) => { q.fillStyle = c; q.beginPath(); q.ellipse(x, y, a, b, 0, 0, 7); q.fill(); };
  const sky = q.createLinearGradient(0, 0, 0, H * 1.45);
  sky.addColorStop(0, '#2f7fd6'); sky.addColorStop(.6, '#6cc4f0'); sky.addColorStop(1, '#d4f1fb');
  q.fillStyle = sky; q.fillRect(0, 0, W, 2 * H);
  if (!night) oval(W * .8, H * .24, S * .17, S * .17, '#ffe89a'), oval(W * .8, H * .24, S * .12, S * .12, '#ffd23f');
  const cloud = (x, y, s) => {
    for (const [dx, dy, r] of [[-1, .1, .55], [-.3, -.3, .75], [.5, -.12, .62], [1.1, .15, .45]]) oval(x + dx * s, y + dy * s + s * .13, r * s, r * s * .8, '#cfe6f7');
    for (const [dx, dy, r] of [[-1, .1, .55], [-.3, -.3, .75], [.5, -.12, .62], [1.1, .15, .45]]) oval(x + dx * s, y + dy * s, r * s, r * s * .8, '#fff');
  };
  cloud(W * .2, H * .16, S * .1); cloud(W * .3, H * .55, S * .15); cloud(W * .85, H * .7, S * .11);
  cloud(W * .1, H * .88, S * .08); cloud(W * .72, H * 1.2, S * .07);
  const hill = (y, amp, c, k) => {
    q.fillStyle = c; q.beginPath(); q.moveTo(0, 2 * H);
    for (let x = 0; x <= W + 8; x += 8) q.lineTo(x, y + Math.sin(x / W * 5 + k) * amp);
    q.lineTo(W, 2 * H); q.fill();
  };
  hill(H * 1.3, H * .03, '#b9e3d4', 2.4); hill(H * 1.335, H * .032, '#c3ea9d', 1); hill(H * 1.34, H * .032, '#a3da80', 1);
  const tree = (x, y, s) => {
    q.fillStyle = '#8a5a3a'; q.fillRect(x - s * .09, y - s * .5, s * .18, s * .5);
    for (const [c, k] of [['#4c9a45', 0], ['#6bb857', -.09]]) for (const [dx, dy, a] of [[-.28, -.62, .34], [.28, -.62, .34], [0, -.95, .4]]) oval(x + (dx + k) * s, y + (dy + k) * s, a * s * (k ? .74 : 1), a * s * (k ? .74 : 1), c);
  };
  const ground = H * 1.385;
  tree(W * .06, ground, S * .11); tree(W * .17, ground, S * .085); tree(W * .93, ground, S * .12);
  // なや（赤い小屋）
  const bx = W * .7, bw = S * .17, bh = S * .1, poly = (c, ...p) => { q.fillStyle = c; q.beginPath(); p.forEach(([x, y]) => q.lineTo(bx + x * bw, ground - y * bh)); q.fill(); };
  poly('#d9483b', [-.5, 0], [-.5, .9], [-.32, 1.4], [0, 1.7], [.32, 1.4], [.5, .9], [.5, 0]);
  poly('#b93a31', [.18, 0], [.18, 1.53], [.32, 1.4], [.5, .9], [.5, 0]);
  q.strokeStyle = '#7d4a3a'; q.lineWidth = S * .013; q.lineJoin = q.lineCap = 'round';
  q.beginPath(); [[-.58, .82], [-.35, 1.44], [0, 1.78], [.35, 1.44], [.58, .82]].forEach(([x, y]) => q.lineTo(bx + x * bw, ground - y * bh)); q.stroke();
  poly('#fff', [-.24, 0], [-.24, .82], [.24, .82], [.24, 0]); poly('#a8332b', [-.2, 0], [-.2, .75], [.2, .75], [.2, 0]);
  q.strokeStyle = '#fff'; q.lineWidth = S * .005; q.beginPath(); for (const d of [-1, 1]) { q.moveTo(bx - d * .2 * bw, ground); q.lineTo(bx + d * .2 * bw, ground - .75 * bh); } q.stroke();
  const barnWindow = c => { poly('#fff', [-.12, 1.03], [-.12, 1.36], [.12, 1.36], [.12, 1.03]); poly(c, [-.085, 1.08], [-.085, 1.31], [.085, 1.31], [.085, 1.08]); };
  barnWindow('#6d3a35');
  hill(H * 1.388, H * .008, '#86cd62', 3.6);
  // さく
  const fy = H * 1.405, fh = S * .055;
  for (const [c, d] of [['#c9b8a4', S * .004], ['#fffaf0', 0]]) {
    q.fillStyle = c; q.fillRect(0, fy - fh * .72 + d, W, S * .011); q.fillRect(0, fy - fh * .28 + d, W, S * .011);
    for (let x = S * .02; x < W; x += S * .1) { q.beginPath(); q.moveTo(x + d, fy + fh * .4); q.lineTo(x + d, fy - fh * .85); q.lineTo(x + d + S * .01, fy - fh * 1.05); q.lineTo(x + d + S * .02, fy - fh * .85); q.lineTo(x + d + S * .02, fy + fh * .4); q.fill(); }
  }
  const grass = q.createLinearGradient(0, H * 1.42, 0, 2 * H);
  grass.addColorStop(0, '#95d765'); grass.addColorStop(1, '#5bb548');
  q.fillStyle = grass; q.fillRect(0, H * 1.415, W, H);
  for (let i = 0; i < 4; i++) {            // 草地の ゆるい しま
    const y = H * (1.46 + i * i * .04 + i * .06), t = H * (.022 + i * .013);
    q.fillStyle = 'rgba(255,255,190,.16)'; q.beginPath(); q.moveTo(0, y);
    for (let x = 0; x <= W + 8; x += 8) q.lineTo(x, y + Math.sin(x / W * 4 + i * 1.7) * H * .012);
    for (let x = W + 8; x >= 0; x -= 8) q.lineTo(x, y + t + Math.sin(x / W * 4 + i * 1.7 + .6) * H * .012);
    q.fill();
  }
  for (let i = 0; i < 46; i++) {
    const x = plants[i][0] * W, d = plants[i][1], y = H * (1.44 + d * .55), s = S * mix(.006, .014, d);
    if (i % 3) { q.strokeStyle = '#4a9f3c'; q.lineWidth = s * .5; q.lineCap = 'round'; q.beginPath(); for (const k of [-1, 0, 1]) { q.moveTo(x, y); q.lineTo(x + k * s, y - s * 1.8); } q.stroke(); }
    else { for (let k = 0; k < 5; k++) oval(x + Math.cos(k * 1.257) * s, y + Math.sin(k * 1.257) * s * .8, s * .6, s * .5, i % 2 ? '#fff' : '#ff9ec4'); oval(x, y, s * .5, s * .42, '#ffd23f'); }
  }
  for (let x = 0, i = 0; x < W + S * .03; x += S * .022, i++) {   // 手前の草
    const h = S * (.035 + .025 * plants[i % 46][0]), lean = (plants[i % 46][1] - .5) * S * .03;
    q.fillStyle = i % 2 ? '#3f9a3a' : '#4fae45'; q.beginPath(); q.moveTo(x - S * .014, 2 * H); q.quadraticCurveTo(x, 2 * H - h * .5, x + lean, 2 * H - h); q.quadraticCurveTo(x + S * .008, 2 * H - h * .5, x + S * .014, 2 * H); q.fill();
  }
  if (night) {                             // 昼の絵を青く暗くして、星と三日月を足す
    q.globalCompositeOperation = 'multiply'; q.fillStyle = '#6480c8'; q.fillRect(0, 0, W, 2 * H);
    q.globalCompositeOperation = 'source-over';
    barnWindow('#ffdf70');
    for (const [a, b, c] of stars) { q.globalAlpha = .5 + c * .5; oval(a * W, b * H * 1.26, S * mix(.002, .005, c), S * mix(.002, .005, c), '#fff6cf'); }
    q.globalAlpha = 1;
    const mx = W * .17, my = H * 1.145, m = S * .05;
    oval(mx, my, m * 1.5, m * 1.5, 'rgba(255,240,170,.16)');
    q.fillStyle = '#ffe98f'; q.beginPath(); q.arc(mx, my, m, .5, 4.2); q.quadraticCurveTo(mx - m * .05, my + m * .1, mx + m * Math.cos(.5), my + m * Math.sin(.5)); q.fill();
  }
  return scene;
}

// ---- 牛を描く。a は 0=赤ちゃん 〜 1=大人。足もとが (x,y) ----
function drawCow(c, x, y, s, a, wing) {
  const [base, spot] = c.coat;
  const L = mix(.6, 1, a), B = mix(.4, .56, a), leg = mix(.24, .32, a), hr = mix(.235, .215, a);
  const bob = Math.abs(Math.sin(c.phase)) * .07, cy = -(leg + B * .42) - bob;
  g.save(); g.translate(x, y); g.scale(s, s);
  g.lineCap = g.lineJoin = 'round'; g.strokeStyle = INK;
  const oval = (px, py, rx, ry, col, line, rot = 0) => { g.beginPath(); g.ellipse(px, py, rx, ry, rot, 0, 7); g.fillStyle = col; g.fill(); if (line) { g.lineWidth = .03; g.stroke(); } };
  if (!wing) { g.globalAlpha = .2; oval(0, 0, L * .6, .07, '#12380c'); g.globalAlpha = 1; }
  const limb = (px, off, col) => {
    const sw = Math.sin(c.phase + off) * (wing ? .25 : .62), ex = px + Math.sin(sw) * leg * 1.25, ey = cy + B * .3 + Math.cos(sw) * leg * 1.12;
    for (const [w, k] of [[.17, INK], [.115, col]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(px, cy + B * .25); g.lineTo(ex, ey); g.stroke(); }
    g.strokeStyle = '#5b463d'; g.lineWidth = .115; g.beginPath(); g.moveTo(ex, ey); g.lineTo(ex + .01, ey - .01); g.stroke(); g.strokeStyle = INK;
  };
  const far = '#d9c9bd';
  limb(-L * .3, 2.2, far); limb(L * .32, .9, far);
  // しっぽ
  const ty = cy - B * .15 + Math.sin(c.phase) * .1;
  g.lineWidth = .05; g.beginPath(); g.moveTo(-L * .48, cy - B * .2); g.quadraticCurveTo(-L * .7, cy - B * .45, -L * .5 - .24, ty); g.stroke();
  oval(-L * .5 - .25, ty, .06, .05, spot, true);
  if (a > .7) oval(-L * .1, cy + B * .47, .13, .1, '#ff9fb2', true);
  // からだ
  g.beginPath(); g.ellipse(0, cy, L * .53, B * .53, 0, 0, 7); g.fillStyle = base; g.fill();
  g.save(); g.clip();
  oval(-L * .27, cy - B * .25, L * .2, B * .33, spot); oval(L * .14, cy - B * .42, L * .19, B * .25, spot); oval(L * .05, cy + B * .4, L * .14, B * .2, spot);
  g.fillStyle = 'rgba(120,70,110,.16)'; g.beginPath(); g.rect(-1, -2, 2, 3); g.ellipse(-L * .03, cy - B * .16, L * .6, B * .52, 0, 0, 7, true); g.fill();
  oval(-L * .05, cy - B * .4, L * .28, B * .05, 'rgba(255,255,255,.45)');
  g.restore();
  g.lineWidth = .035; g.beginPath(); g.ellipse(0, cy, L * .53, B * .53, 0, 0, 7); g.stroke();
  limb(-L * .36, 0, base); limb(L * .26, 2.9, base);
  // はね
  if (wing) {
    const f = Math.sin(clock * 13 + c.seed) * .55;
    g.save(); g.translate(0, cy - B * .3); g.scale(wing, wing); g.rotate(-.5 + f);
    oval(-.3, -.12, .34, .14, '#fff', true, .25); oval(-.24, -.02, .26, .12, '#fff', true, .05); oval(-.16, .06, .18, .09, '#fff', true, -.15);
    g.restore();
  }
  // あたま
  const hx = L * .5 + .06, hy = cy - B * .42 - .04 + Math.sin(c.phase + 1) * .03, horn = lim((a - .55) * 2.4);
  if (horn) for (const d of [-1, 1]) { g.fillStyle = '#ffe7b0'; g.lineWidth = .028; g.beginPath(); g.moveTo(hx + d * .05, hy - hr * .7); g.quadraticCurveTo(hx + d * .24 * horn, hy - hr * .8, hx + d * .2, hy - hr * .8 - .2 * horn); g.quadraticCurveTo(hx + d * .1, hy - hr * .95, hx + d * .14, hy - hr * .55); g.fill(); g.stroke(); }
  oval(hx - hr * 1.12, hy - hr * .3, .12, .065, spot, true, .35); oval(hx + hr * 1.08, hy - hr * .3, .1, .06, spot, true, -.35);
  if (!horn) { oval(hx + .02, hy - hr * .98, .07, .06, base, true); }
  oval(hx - hr * .3, hy + hr * 1.12, .065, .07, '#ffd23f', true); oval(hx - hr * .3, hy + hr * 1.3, .018, .018, INK);   // すず
  oval(hx, hy, hr, hr * 1.02, base, true);
  g.save(); g.beginPath(); g.ellipse(hx, hy, hr * .96, hr * .98, 0, 0, 7); g.clip(); oval(hx - hr * .6, hy - hr * .45, hr * .55, hr * .7, spot); g.restore();
  oval(hx + hr * .18, hy + hr * .56, hr * .8, hr * .5, '#ffb3bf', true);
  oval(hx - hr * .08, hy + hr * .5, .02, .028, INK); oval(hx + hr * .45, hy + hr * .5, .02, .028, INK);
  const e = mix(1.45, 1.15, a);
  oval(hx - hr * .62, hy + hr * .22, .05, .035, 'rgba(255,120,140,.6)');
  if (c.cry) {                             // ギャー！の顔
    oval(hx + hr * .18, hy + hr * .66, hr * .42, hr * .36, '#8c1f33', true);
    g.lineWidth = .04; g.beginPath();
    for (const [d, k] of [[-.32, 1], [.5, -1]]) { const ex = hx + hr * d, ey = hy - hr * .16; g.moveTo(ex - .05 * k, ey - .05); g.lineTo(ex + .04 * k, ey); g.lineTo(ex - .05 * k, ey + .05); }
    g.stroke();
    oval(hx - hr * .72, hy + hr * .1, .035, .055, '#5cc3f5', true); oval(hx + hr * .98, hy + hr * .1, .035, .055, '#5cc3f5', true);
  } else for (const d of [-.32, .5]) { oval(hx + hr * d, hy - hr * .16, .052 * e, .064 * e, '#fff'); oval(hx + hr * d + .008, hy - hr * .14, .036 * e, .048 * e, INK); oval(hx + hr * d + .02, hy - hr * .24, .017, .019, '#fff'); }
  g.restore();
}

// ---- 2回目から：「ギャー！」→ だれかが「どうしたの？」----
function drawFriend(kind, x, y, s) {       // 画面の下から顔を出す：0ひよこ 1ぶた 2うさぎ
  const col = ['#ffd84a', '#ffb0bf', '#ffffff'][kind];
  g.save(); g.translate(x, y); g.scale(s, s); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = .035;
  const oval = (px, py, rx, ry, c, line, rot = 0) => { g.beginPath(); g.ellipse(px, py, rx, ry, rot, 0, 7); g.fillStyle = c; g.fill(); if (line) g.stroke(); };
  if (kind === 0) { oval(-.07, -.5, .06, .13, col, true, -.5); oval(.06, -.52, .06, .13, col, true, .4); }
  if (kind === 1) for (const d of [-1, 1]) { g.beginPath(); g.moveTo(d * .15, -.4); g.lineTo(d * .4, -.58); g.lineTo(d * .42, -.2); g.closePath(); g.fillStyle = '#f58ba0'; g.fill(); g.stroke(); }
  if (kind === 2) for (const d of [-1, 1]) { oval(d * .17, -.66, .1, .33, col, true, d * .14); oval(d * .17, -.64, .045, .22, '#ffb0c4', false, d * .14); }
  oval(0, .55, .42, .5, col, true); oval(0, 0, .5, .45, col, true);
  for (const d of [-1, 1]) { oval(d * .2, -.07, .06, .08, INK); oval(d * .2 + .02, -.1, .02, .025, '#fff'); oval(d * .34, .1, .075, .045, '#ff8fa3'); }
  if (kind === 0) { g.beginPath(); g.moveTo(-.1, .05); g.lineTo(.1, .05); g.lineTo(0, .18); g.closePath(); g.fillStyle = '#ff8a1f'; g.fill(); g.stroke(); }
  if (kind === 1) { oval(0, .1, .16, .11, '#f58ba0', true); oval(-.055, .1, .025, .04, INK); oval(.055, .1, .025, .04, INK); }
  if (kind === 2) { oval(0, .05, .045, .03, '#f2708c'); g.beginPath(); g.moveTo(0, .08); g.lineTo(0, .14); g.moveTo(-.08, .15); g.quadraticCurveTo(-.04, .2, 0, .14); g.quadraticCurveTo(.04, .2, .08, .15); g.stroke(); }
  g.restore();
}

function bubble(text, x, y, px, spiky, k) { // ふきだし。(x,y) は しっぽの先
  g.save(); g.font = `${px}px "Mochiy Pop One",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = g.measureText(text).width / 2 + px * (spiky ? .75 : .8), h = px * (spiky ? 1.05 : .95);
  const cx = lim(x, w * (spiky ? 1.24 : 1) + 10, W - w * (spiky ? 1.24 : 1) - 10);
  g.translate(x, y); g.scale(k, k); g.translate(cx - x, -h - px * .7);
  g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = '#fff'; g.lineWidth = px * .22;
  const tail = lim(x - cx, -w * .6, w * .6), shape = () => {
    g.beginPath();
    if (spiky) for (let i = 0; i < 32; i++) { const a = i / 32 * 2 * Math.PI, q = i % 2 ? 1 : 1.24; g.lineTo(Math.cos(a) * w * q, Math.sin(a) * h * q); }
    else g.ellipse(0, 0, w, h, 0, 0, 7);
    g.closePath(); g.moveTo(tail + px * .4, h * .7); g.lineTo(x - cx, h + px * .7); g.lineTo(tail - px * .4, h * .7); g.closePath();
  };
  shape(); g.stroke(); shape(); g.fill('nonzero');
  g.fillStyle = spiky ? '#d3202f' : INK; g.fillText(text, 0, px * .04); g.restore();
}

const dancing = c => !!talk && talk.c === c && talk.t > DANCE[0] && talk.t < DANCE[1];

function talkStep(dt) {
  if (state !== 'run' || round < 2) { talk = null; superT = 0; return; }
  if (superT > 0) {
    superT -= dt;
    if (!calm && bits.length < 150 && Math.random() < dt * 14) { const c = cows[Math.random() * cows.length | 0]; bits.push({ kind: 'star', x: c.x + rnd(-.5, .5) * size(c), y: c.y * H - rnd(.1, 1) * size(c), vx: -S * .2, vy: -S * .1, a: 0, r: S * rnd(.006, .014) }); }
    return;
  }
  if (!talk) {
    if (stageNo === 2 || (cryIn -= dt) > 0) return;       // 大人になったら さけばない
    const seen = cows.filter(c => c.x > W * .12 && c.x < W * .88);
    if (!seen.length) return;                            // 画面の中に いるときだけ
    const c = seen[Math.random() * seen.length | 0];
    talk = { c, t: 0, who: Math.random() * 3 | 0, left: c.x > W / 2 };
    c.cry = true; c.hop = 1;
  }
  talk.t += dt;
  if (talk.t > 1.5) talk.c.cry = false;
  if (dancing(talk.c) && Math.random() < dt * 5) bits.push({ kind: 'moo', text: '♪', x: talk.c.x + rnd(-.8, .8) * size(talk.c), y: talk.c.y * H - size(talk.c) * rnd(.7, 1.2), vx: rnd(-.1, .1) * S, vy: -S * .15, a: 0 });
  if (talk.t > DANCE[1]) { talk = null; cryIn = rnd(...CRY_NEXT); superT = SUPER; say('スーパーモード！', 1600); }
}

function talkDraw() {
  if (!talk) return;
  const { c, t, who, left } = talk, px = lim(S * .056, 20, 38), out = u => { u = lim(u); return u * (1 + .5 * Math.sin(u * Math.PI)); };
  if (t < 1.5) bubble('ギャー！', lim(c.x + size(c) * .4, 20, W - 20), c.y * H - size(c) * 1.05, px * 1.25, true, out(t * 6));
  if (t > .9) {
    const up = ease((t - .9) * 3.5) * (1 - ease((t - 4.35) * 3)), s = S * .24, x = W * (left ? .2 : .8), y = H + s - up * s * 1.25;
    drawFriend(who, x, y - (t > DANCE[0] ? Math.abs(Math.sin(t * 9)) * s * .16 : 0), s);
    if (t > 1.2 && t < 2.7) bubble('どうしたの？', x, y - s * [.62, .6, 1][who], px, false, out((t - 1.2) * 6));
  }
}

// ---- あそびの ながれ ----
const lane = () => rnd(.5, .97);
function addCow(x, y) {
  cows.push({ x, y, coat: COATS[Math.random() * COATS.length | 0], phase: rnd(0, 6), pace: rnd(.82, 1.2), pop: 0, hop: 0, seed: rnd(0, 6), wait: rnd(0, .9) });
  cows.sort((a, b) => a.y - b.y);
  $('num').textContent = cows.length;
}
function say(text, ms) {
  clearTimeout(sayTimer);
  $('say').innerHTML = '';
  if (!text) return;
  const e = document.createElement('span'); e.textContent = text; $('say').append(e);
  if (ms) sayTimer = setTimeout(() => say(''), ms);
}
function begin(from) {
  state = 'run'; clock = 0; taps = 0; boost = 0; grown = 0; stageNo = 0; cows = []; bits = [];
  $('age').textContent = 'あかちゃん';
  addCow(from ? from.x : W * .3, .72);
  if (from) Object.assign(cows[0], { coat: from.coat, phase: from.phase, seed: from.seed, pop: 1, land: 1 });
  hero = null; talk = null; superT = 0; round++; cryIn = rnd(...CRY_FIRST);
  say('うしを れんだ！');
}

function tap(x, y) {
  if (state !== 'run') return;
  if (!taps) say('');
  taps++;
  boost = Math.min(.5, boost + .12);
  let near = cows[0], best = 1e9;
  for (const c of cows) { const d = Math.hypot(c.x - x, c.y * H - S * .08 - y); if (d < best) { best = d; near = c; } }
  near.hop = 1;
  for (let i = 0; i < 6; i++) bits.push({ kind: 'star', x, y, vx: rnd(-1, 1) * S * .5, vy: rnd(-1, .3) * S * .5, a: 0, r: S * rnd(.008, .018) });
  if (taps % 5 === 1) bits.push({ kind: 'moo', x: lim(near.x, S * .12, W - S * .12), y: near.y * H - size(near) * 1.35, vx: 0, vy: -S * .12, a: 0 });
  const want = 1 + Math.round((HERD - 1) * (taps / TAPS) ** 1.25);
  while (cows.length < want) addCow(lim(near.x + rnd(-.3, .3) * W, 0, W), lane());
  const no = taps >= TAPS * ADULT_AT ? 2 : taps >= TAPS * ADULT_AT / 2 ? 1 : 0;
  if (no !== stageNo) {
    stageNo = no;
    $('age').textContent = ['あかちゃん', 'こども', 'おとな'][no];
    say(['', 'おおきく なった！', 'おとなに なった！'][no], 1000);
  }
  if (taps >= TAPS) {
    state = 'fly'; clock = 0;
    const off = c => Math.abs(c.x / W - .5) + Math.abs(c.y - .72);
    for (const c of cows) c.cry = false;
    hero = cows.reduce((a, b) => off(b) < off(a) ? b : a); hero.wait = 0;
    say('そらへ とびたて！', 2600);
  }
}

const SPIN = 1.1, LAND = 1.75;           // 1回転する秒数、着地までの秒数
function dive() {                        // 空に残った1頭が くるっと回って 地上へジャンプ
  state = 'dive'; clock = 0; taps = 0; stageNo = 0; cows = [hero];
  $('num').textContent = 1;
}

const size = c => S * mix(.13, .235, grown) * mix(.8, 1.12, (c.y - .5) / .47);
const speed = () => S * (mix(SLOW, FAST, (taps / TAPS) ** 1.3) + boost) * (superT > 0 ? SUPER_SPEED : 1);

function step(dt) {
  clock += dt;
  boost *= Math.exp(-2.5 * dt);
  if (state === 'dive') grown = 1 - ease((clock - .15) / SPIN);
  else grown += (lim(taps / (TAPS * ADULT_AT)) - grown) * Math.min(1, dt * 6);
  const v = speed() * (state === 'fly' ? Math.max(.03, 1 - clock * 1.1) : state === 'dive' ? 0 : 1);
  for (const c of cows) {
    const s = size(c), edge = s * .95;
    if (!talk || talk.c !== c) c.x += v * c.pace * dt;
    if (c.x > W + edge) c.x -= W + 2 * edge;
    if (c === hero && state === 'fly') c.x += (W * .48 - c.x) * Math.min(1, dt * 1.8);
    c.land = Math.max(0, (c.land || 0) - dt * 2.5);
    c.phase += Math.min(30, 3.5 + v / s * 2.6) * dt * (state === 'fly' ? .35 : 1);
    c.pop = Math.min(1, c.pop + dt * 5); c.hop = Math.max(0, c.hop - dt * 3.5);
    if (state === 'run' && !calm && v > S * .5 && bits.length < 150 && Math.random() < dt * 5) bits.push({ kind: 'dust', x: c.x - s * .5, y: c.y * H, vx: -S * .1, vy: -S * .05, a: 0, r: s * rnd(.035, .075) });
  }
  for (const b of bits) { b.a += dt * (b.kind === 'moo' ? 1.2 : 2.4); b.x += b.vx * dt; b.y += b.vy * dt; }
  bits = bits.filter(b => b.a < 1);
  talkStep(dt);
  if ((turnIn -= dt) <= 0) { isNight = !isNight; turnIn = rnd(...(isNight ? NIGHT : DAY)); }
  dark = lim(dark + (isNight ? dt : -dt) / 1.8);
  if (state === 'fly' && clock > 4.8) dive();
  if (state === 'dive') {
    if (clock > .7) $('age').textContent = 'あかちゃん';
    if (clock >= LAND) {
      const h = hero;
      begin(h);
      for (let i = 0; i < 14; i++) bits.push({ kind: 'dust', x: h.x, y: H * .72, vx: rnd(-1, 1) * S * .45, vy: -rnd(0, .14) * S, a: 0, r: S * rnd(.012, .026) });
    }
  }
}

function draw() {
  let cam = 0;
  if (state === 'fly') cam = H * ease((clock - .9) / 1.8);
  if (state === 'dive') cam = H * (1 - ease((clock - .75) / (LAND - .75)));
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.drawImage(scene, 0, -H + cam, W, 2 * H);
  if (dark) { g.globalAlpha = dark; g.drawImage(nightScene, 0, -H + cam, W, 2 * H); g.globalAlpha = 1; }
  const v = speed();
  if (state === 'run' && !calm && v > S * 1.1) {      // はやいときの 線
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = S * .006; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 12; i++) { const x = W * 1.4 - ((clock * v * 1.3 + i * 211) % (W * 1.8)), y = H * (.46 + (i * .618 % 1) * .5); g.moveTo(x, y); g.lineTo(x + S * .22, y); }
    g.stroke();
  }
  for (const b of bits) if (b.kind === 'dust') { g.globalAlpha = .75 * (1 - b.a); g.fillStyle = '#fff8e2'; g.beginPath(); g.arc(b.x, b.y + cam, b.r * (1 + b.a), 0, 7); g.fill(); }
  g.globalAlpha = 1;
  const order = talk ? [...cows.filter(c => c !== talk.c), talk.c] : cows;   // 話している牛は 一番手前
  for (const c of order) {
    let y = c.y * H, wing = 0;
    if (state === 'fly') {
      const t = clock - .3 - c.wait;
      wing = lim(t * 2.5 + .6);
      if (t > 0) y -= H * (.98 * ease(t / 2.3) + (c === hero ? 0 : .9 * Math.max(0, t - 2.3) ** 2)) - Math.sin(clock * 5 + c.seed) * S * .012;
    }
    let turn = 0;
    if (state === 'dive') {
      const k = lim((clock - .75) / (LAND - .75));
      wing = Math.max(.01, 1 - clock * 1.6);
      y = H * (mix(c.y - .98, .72, k * k) - .1 * Math.sin(lim(clock / 1.3) * Math.PI));
      turn = 2 * Math.PI * ease((clock - .15) / SPIN);
    }
    y += cam - Math.sin(c.hop * Math.PI) * S * .07;
    const s = size(c) * (c.pop < 1 ? c.pop * (1 + .5 * Math.sin(c.pop * Math.PI)) : 1);
    if (s > 1 && y > -s && y < H + 2 * s) {
      g.save();
      g.translate(c.x, y);
      if (turn) { g.translate(0, -s * .45); g.rotate(turn); g.translate(0, s * .45); }
      if (c.land && !calm) { const q = .38 * c.land * Math.cos((1 - c.land) * 9); g.scale(1 + q, 1 - q); }
      if (superT > 0 && !wing) {            // スーパーモードの 虹
        const long = s * 1.5 * Math.min(1, superT * 1.5, (SUPER - superT) * 4), mid = -s * (.24 + .32 * grown * .7 + .12);
        ['#f2453d', '#ff9426', '#ffd23f', '#3fbf6a', '#3b8df0', '#9a62e6'].forEach((k, i) => { g.fillStyle = k; g.fillRect(-long, mid + (i - 3) * s * .07 + Math.sin(clock * 18 + c.seed) * s * .02, long, s * .075); });
      }
      if (dancing(c)) {                     // ダンス
        const t = talk.t * 9;
        g.translate(0, -Math.abs(Math.sin(t)) * s * .3); g.rotate(Math.sin(t) * .3);
        if (Math.sin(t / 2) < 0) g.scale(-1, 1);
      }
      drawCow(c, 0, 0, s, grown, wing);
      g.restore();
    }
  }
  if (dark) { g.fillStyle = `rgba(20,28,90,${.1 * dark})`; g.fillRect(0, 0, W, H); }
  talkDraw();
  for (const b of bits) {
    if (b.kind === 'dust') continue;
    g.globalAlpha = 1 - b.a;
    if (b.kind === 'moo') {
      g.font = `${S * .055}px "Mochiy Pop One",sans-serif`; g.textAlign = 'center'; g.lineJoin = 'round';
      g.lineWidth = S * .014; g.strokeStyle = '#fff'; g.strokeText(b.text || 'モー！', b.x, b.y + cam); g.fillStyle = INK; g.fillText(b.text || 'モー！', b.x, b.y + cam);
    } else { const q = b.r * 1.5; g.fillStyle = '#ffe14d'; g.strokeStyle = '#fff'; g.lineWidth = b.r * .7; g.lineJoin = 'round'; g.beginPath();
      for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2 + b.a * 3, k = i % 2 ? q * .5 : q; g.lineTo(b.x + Math.cos(a) * k, b.y + cam + Math.sin(a) * k); }
      g.closePath(); g.stroke(); g.fill(); }
  }
  g.globalAlpha = 1;
}

stage.addEventListener('pointerdown', e => { const q = cv.getBoundingClientRect(); tap(e.clientX - q.left, e.clientY - q.top); });
addEventListener('keydown', e => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); const c = cows[cows.length - 1]; if (c) tap(c.x, c.y * H); } });

let prev = 0;
function loop(now) {
  const dt = Math.min(.05, (now - prev) / 1000 || 0);
  prev = now;
  if (W && H) { step(dt); draw(); }
  requestAnimationFrame(loop);
}
resize();
const stageRO = new ResizeObserver(resize);
stageRO.observe(stage);
begin();
requestAnimationFrame(loop);
}
