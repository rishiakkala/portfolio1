/* One set of blocks, rebuilt into every scene. One WebGL renderer draws every
   scene and copies each picture into that scene's own <canvas>.
   Written against three.js r147, pinned in package.json: later versions change
   color output, light units and instanced buffer updates. */
import * as THREE from 'three';

var MAX = 2400;
var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
var smooth = function (v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
var easeOut = function (v) { v = clamp(v, 0, 1); return 1 - Math.pow(1 - v, 4); };
var backOut = function (v) { v = clamp(v, 0, 1) - 1; return 1 + 2.2 * v * v * v + 1.2 * v * v; };
var noise = function (i) { var s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
var NOISE = new Float64Array(MAX + 100); for (var ni = 0; ni < NOISE.length; ni++) NOISE[ni] = noise(ni);
var rnd = function (i) { return i < NOISE.length ? NOISE[i] : noise(i); };
var lin = function (hex) {
  var n = parseInt(hex.replace('#', ''), 16);
  return [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); });
};
var W = lin('#ffffff'), K = lin('#14202b'), S = lin('#a9d6f2'), O = lin('#ef6f2e'), D = lin('#b8420f'), M = lin('#33485a'), P = lin('#d3e6f1'), Q = lin('#5b7387');

/* ---------- shapes: lists of blocks ---------- */
function Shape(o) { this.b = []; this.view = 30; this.rot = [.3, -.5]; this.sway = .22; for (var k in o) this[k] = o[k]; }
Shape.prototype.add = function (x, y, z, sx, sy, sz, c, tag, u, v) {
  this.b.push({ x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, c: c, tag: tag || 0, u: u || 0, v: v || 0 }); return this;
};
Shape.prototype.sorted = function () { this.b.sort(function (a, b) { return (a.y - b.y) || (a.x - b.x); }); return this; };

/* a cube that scrambles, then solves itself. Solved, each face is a picture of the work */
var FACE = {
  agents: ['##......##', '##......##', '..#....#..', '...####...', '...####...', '...####...', '...####...', '..#....#..', '##......##', '##......##'],
  aircraft: ['..........', '....##....', '....##....', '...####...', '.########.', '.########.', '....##....', '....##....', '...####...', '..........'],
  bars: ['..........', '.......##.', '.......##.', '....##.##.', '....##.##.', '.##.##.##.', '.##.##.##.', '.##.##.##.', '.########.', '..........'],
  prompt: ['..........', '..........', '.##.......', '..##......', '...##.....', '..##......', '.##..####.', '.....####.', '..........', '..........'],
  vision: ['..........', '...####...', '.##....##.', '#...##...#', '#..####..#', '#..####..#', '#...##...#', '.##....##.', '...####...', '..........'],
  links: ['..........', '.####.....', '.#..#.....', '.#.####...', '.####.#...', '...#.####.', '...####.#.', '.....#..#.', '.....####.', '..........']
};
function cube() {
  var G = 6, s = new Shape({ view: 104, rot: [.5, -.72], sway: 0, hero: true }), N = 10, i, j, k, V = '#2c6f9e';
  var at = function (n) { return (n - 4.5) * G; }, body = lin('#22323f');
  for (i = 0; i < N; i++) for (j = 0; j < N; j++) for (k = 0; k < N; k++)
    if (i % 9 === 0 || j % 9 === 0 || k % 9 === 0) s.add(at(i), at(j), at(k), G * .98, G * .98, G * .98, body);
  // [picture, ground, ink, normal axis, side]
  [['agents', '#ffffff', '#ef6f2e', 2, 1], ['aircraft', '#ef6f2e', '#ffffff', 0, 1], ['bars', '#14202b', '#a9d6f2', 1, 1], ['prompt', V, '#ffffff', 2, -1], ['vision', '#f7b733', '#14202b', 0, -1], ['links', '#ffffff', V, 1, -1]].forEach(function (f) {
    for (var r = 0; r < N; r++) for (var c = 0; c < N; c++) {
      var on = FACE[f[0]][r][c] === '#', th = on ? 2.8 : 1, p = [0, 0, 0], z = [G * .92, G * .92, G * .92], ax = f[3];
      z[ax] = th; p[ax] = f[4] * (5 * G + th / 2);
      if (ax === 1) { p[0] = at(c); p[2] = f[4] * -at(9 - r); } else { p[1] = at(9 - r); p[ax === 2 ? 0 : 2] = at(c) * (ax === 2 ? f[4] : -f[4]); }
      s.add(p[0], p[1], p[2], z[0], z[1], z[2], lin(on ? f[2] : f[1]));
    }
  });
  var B = s.b, HOLD = 3.4, MOVES = 11, FAST = .27, REST = .55, SLOW = .46, LOOP = HOLD + MOVES * FAST + REST + MOVES * SLOW, state = -1, live = null;
  B.forEach(function (b) { b.h = [b.x, b.y, b.z]; b.p = b.h.slice(); b.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; });
  function plan(cy) { var a = [], last = -1; for (var n = 0; n < MOVES; n++) { var ax = Math.floor(rnd(cy * 31 + n * 3 + 1) * 3); if (ax === last) ax = (ax + 1) % 3; last = ax; a.push([ax, Math.floor(rnd(cy * 17 + n * 5 + 2) * 5), rnd(cy * 13 + n * 7 + 3) > .5 ? 1 : -1]); } return a; }
  function inSlab(b, mv) { return clamp(Math.floor((b.p[mv[0]] / G + 5) / 2), 0, 4) === mv[1]; }
  function turn(v, o3, ax, cs, sn) { var u = (ax + 1) % 3, w = (ax + 2) % 3, a = v[o3 + u], b = v[o3 + w]; v[o3 + u] = a * cs - b * sn; v[o3 + w] = a * sn + b * cs; }
  function apply(mv, back) { var d = back ? -mv[2] : mv[2]; B.forEach(function (b) { if (!inSlab(b, mv)) return; turn(b.p, 0, mv[0], 0, d); turn(b.m, 0, mv[0], 0, d); turn(b.m, 3, mv[0], 0, d); turn(b.m, 6, mv[0], 0, d); }); }
  var list = [], cyc = null, done = 0;
  s.pre = function (t) {
    t = Math.max(0, t); var cy = Math.floor(t / LOOP), u = t - cy * LOOP - HOLD, n = 0, a = 0, slow = false;
    if (u > 0) { if (u < MOVES * FAST) { n = Math.floor(u / FAST); a = u / FAST - n; } else if ((u -= MOVES * FAST + REST) < 0) n = MOVES; else { slow = true; n = Math.min(2 * MOVES, MOVES + Math.floor(u / SLOW)); a = (u / SLOW) % 1; } }
    if (cy !== cyc || n < done) { cyc = cy; list = plan(cy); done = 0; B.forEach(function (b) { b.p = b.h.slice(); b.m = [1, 0, 0, 0, 1, 0, 0, 0, 1]; }); }
    while (done < n) { apply(done < MOVES ? list[done] : list[2 * MOVES - 1 - done], done >= MOVES); done++; }
    live = null;
    if (a > 0 && n < 2 * MOVES) { var mv = n < MOVES ? list[n] : list[2 * MOVES - 1 - n], e = slow ? clamp(backOut(a / .86), 0, 1.06) : smooth(a), g = e * Math.PI / 2 * (n < MOVES ? mv[2] : -mv[2]); live = { mv: mv, cs: Math.cos(g), sn: Math.sin(g) }; }
  };
  var tp = [0, 0, 0], tm = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  s.anim = function (b, t, o) {
    for (var q = 0; q < 3; q++) tp[q] = b.p[q]; for (q = 0; q < 9; q++) tm[q] = b.m[q];
    if (live && inSlab(b, live.mv)) { var ax = live.mv[0]; turn(tp, 0, ax, live.cs, live.sn); turn(tm, 0, ax, live.cs, live.sn); turn(tm, 3, ax, live.cs, live.sn); turn(tm, 6, ax, live.cs, live.sn); }
    o.x = tp[0]; o.y = tp[1]; o.z = tp[2]; o.m = tm;
  };
  return s;
}

/* the name, spelled in blocks. The same blocks also build a picture for each
   field. They make way for the pointer and spring back, and a wave flips the
   name over to the next pair of colors */
var GLYPH = {
  R: ['#####.', '##..##', '##..##', '#####.', '##.##.', '##..##', '##..##'],
  I: ['##', '##', '##', '##', '##', '##', '##'],
  S: ['.#####', '##....', '##....', '.####.', '....##', '....##', '#####.'],
  H: ['##..##', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  A: ['.####.', '##..##', '##..##', '######', '##..##', '##..##', '##..##'],
  K: ['##..##', '##.##.', '####..', '###...', '####..', '##.##.', '##..##'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######']
};
// [first name, last name]
var PAIRS = [['#ef6f2e', '#14202b'], ['#14202b', '#2c6f9e'], ['#f7b733', '#ef6f2e'], ['#2c6f9e', '#14202b']].map(function (p) { return p.map(lin); });
function spell(phone) {
  var WIDE = 98, GAP = phone ? 4.5 : 2.6, s = new Shape({ rot: [.05, 0], sway: .1, hero: true, flat: true });
  // Bars keep their thickness when the letters are made taller. Phones: both words fill the width.
  var lines = [{ word: 'RISHI', fine: 2, bar: phone ? 4 : 2, stem: phone ? 3 : 2 }, { word: 'AKKALA', fine: phone ? 1 : 2, bar: 2, stem: phone ? 3 : 2 }];
  var cols = function (l) { return l.word.split('').reduce(function (n, ch) { return n + GLYPH[ch][0].length + 1; }, -1) * l.fine; };
  var tall = 0; lines.forEach(function (l) { l.cols = cols(l); l.rows = l.bar * 3 + l.stem * 4; l.g = WIDE / (phone ? l.cols : cols(lines[1])); tall += l.rows * l.g; }); tall += GAP;
  var top = tall / 2;
  lines.forEach(function (l, k) {
    var left = WIDE / 2 - l.cols * l.g, g = l.g, c0 = 0;
    l.word.split('').forEach(function (ch) {
      var y = 0; GLYPH[ch].forEach(function (row, r) { for (var q = 0; q < (r % 3 ? l.stem : l.bar); q++, y++) for (var x = 0; x < row.length * l.fine; x++)
        if (row[Math.floor(x / l.fine)] === '#') s.add(left + (c0 + x + .5) * g, top - (y + .5) * g, 0, g * .97, g * .97, g * 2, PAIRS[0][k], k); });
      c0 += (GLYPH[ch][0].length + 1) * l.fine;
    });
    top -= l.rows * g + GAP;
  });
  s.wide = WIDE; s.tall = tall; s.view = tall;
  var pics = pictures(phone ? 1.4 : 1, phone ? 0 : 15, phone), spelled = s.b.length;
  // Spare blocks wait inside the name until a picture needs them.
  var N = pics.reduce(function (n, p) { return Math.max(n, p.b.length); }, spelled), i;
  for (i = spelled; i < N; i++) { var twin = s.b[(i * 7) % spelled]; s.add(twin.x, twin.y, 0, .001, .001, .001, twin.c, twin.tag); }
  s.b.forEach(function (b, i) { b.i = i; b.pick = (i * 389) % N; });
  var EVERY = 6, REACH = phone ? 13 : 9, KEEP = 18, BUILD = .95, P, V, S, dt, now, mx, my, shock, pic, fixed;
  var m = [1, 0, 0, 0, 1, 0, 0, 0, 1], shown = [0, 0, 0], base = new Float64Array(6);
  // P: where each block has been pushed to, and its speed. V: how it stands now
  // (place, size, color, turn). S: how it stood when the last change began.
  s.step = function (slot, d, x, y, active, sx, sy, t) {
    var show = slot.show === undefined ? -1 : slot.show;
    if (slot.pushedFor !== s) { slot.pushedFor = s; slot.pushed = new Float32Array(N * 6); slot.stand = new Float32Array(N * KEEP); slot.stood = null; slot.built = show; }
    if (slot.built !== show) { slot.built = show; slot.since = 0; slot.stood = slot.stand.slice(); }
    slot.since = (slot.since || 0) + d; if (!d || slot.since > 2.2) slot.stood = null;
    P = slot.pushed; V = slot.stand; S = slot.stood; now = slot.since; dt = d; fixed = !d; pic = show < 0 ? null : pics[show];
    mx = active ? x : 1e4; my = active ? y : 1e4; shock = sx === undefined ? null : [sx, sy];
    if (pic) pic.start(t, active ? x : null, y);
  };
  function name(b, t) {
    var k = Math.floor(t / EVERY), f = clamp((t % EVERY - EVERY + 2.1 - ((b.x - b.y) / WIDE + .75) * 1.1) / .6, 0, 1);
    o.c = PAIRS[(k + (f > .5 ? 1 : 0)) % PAIRS.length][b.tag];
    if (f > 0 && f < 1) { var a = smooth(f) * Math.PI; m[0] = m[8] = Math.cos(a); m[6] = Math.sin(a); m[2] = -m[6]; o.z += Math.sin(a) * b.sz; }
  }
  s.anim = function (b, t, o) {
    var i = b.i, j = i * 6, l = i * KEEP, q, spin = 0;
    m[0] = m[4] = m[8] = 1; m[1] = m[2] = m[3] = m[5] = m[6] = m[7] = 0; o.a = 0;
    if (!pic) name(b, t);
    else if (b.pick < pic.b.length) pic.place(pic.b[b.pick], t, o, m);
    else { var host = pic.b[b.pick % pic.b.length]; pic.place(host, t, o, m); o.sx = o.sy = o.sz = .001; }
    if (S) {
      // fly over from the last shape, a few at a time
      var u = clamp((now - rnd(i + 3) * .5 - (b.x / WIDE + .5) * .35) / BUILD, 0, 1);
      if (u < 1) {
        var e = smooth(u), g = 1 - e, arc = Math.sin(Math.PI * u), n;
        base[0] = o.x; base[1] = o.y; base[2] = o.z; base[3] = o.sx; base[4] = o.sy; base[5] = o.sz;
        for (q = 0; q < 6; q++) base[q] = S[l + q] * g + base[q] * e;
        o.x = base[0] + (rnd(i + 13) - .5) * 16 * arc; o.y = base[1] + (rnd(i + 23) - .5) * 14 * arc; o.z = base[2] + (4 + rnd(i + 33) * 20) * arc;
        o.sx = base[3]; o.sy = base[4]; o.sz = base[5];
        for (q = 0; q < 3; q++) shown[q] = S[l + 6 + q] * g + o.c[q] * e; o.c = shown;
        for (q = 0; q < 9; q++) m[q] = S[l + 9 + q] * g + m[q] * e;
        for (q = 0; q < 9; q += 3) { n = 1 / (Math.hypot(m[q], m[q + 1], m[q + 2]) || 1); m[q] *= n; m[q + 1] *= n; m[q + 2] *= n; }
        spin = arc * 4 * (rnd(i + 43) - .5);
      }
    }
    V[l] = o.x; V[l + 1] = o.y; V[l + 2] = o.z; V[l + 3] = o.sx; V[l + 4] = o.sy; V[l + 5] = o.sz;
    V[l + 6] = o.c[0]; V[l + 7] = o.c[1]; V[l + 8] = o.c[2]; for (q = 0; q < 9; q++) V[l + 9 + q] = m[q];
    o.m = m;
    if (fixed) return;
    var dx = o.x - mx, dy = o.y - my, d = Math.hypot(dx, dy) || 1, tx = 0, ty = 0, tz = 0;
    if (d < REACH && !(pic && pic.watches)) { var c = 1 - d / REACH, p = (REACH - d) * (.7 + rnd(i) * .7); tx = dx / d * p + (rnd(i + 11) - .5) * 9 * c; ty = dy / d * p + (rnd(i + 21) - .5) * 9 * c; tz = c * (3 + rnd(i + 31) * 14); }
    if (shock) {
      dx = o.x - shock[0]; dy = o.y - shock[1]; d = Math.hypot(dx, dy) || 1; c = Math.exp(-d / 20) * (90 + rnd(i + 41) * 170);
      P[j + 3] += dx / d * c; P[j + 4] += dy / d * c; P[j + 5] += c * (.4 + rnd(i + 51));
    }
    // loose blocks take a little longer
    var stiff = 55 + rnd(i + 61) * 45, drag = Math.exp(-dt * 8.5);
    for (q = 0; q < 3; q++) { P[j + 3 + q] = (P[j + 3 + q] + ((q ? q > 1 ? tz : ty : tx) - P[j + q]) * stiff * dt) * drag; P[j + q] += P[j + 3 + q] * dt; }
    o.x += P[j]; o.y += P[j + 1]; o.z += P[j + 2];
    var off = Math.abs(P[j]) + Math.abs(P[j + 1]) + Math.abs(P[j + 2]); if (off > .02) spin += off * .16 * (rnd(i + 71) > .5 ? 1 : -1);
    o.a = spin;
  };
  return s;
}

/* a picture for each field, in the order of the data: k scales it, cx is its middle */
function pictures(k, cx, phone) {
  var ink = lin('#14202b'), blue = lin('#2c6f9e'), sky = lin('#a9d6f2'), white = lin('#ffffff'), gold = lin('#f7b733'), fire = lin('#ef6f2e');
  // turn a block and its place: forward by a, then sideways by b
  function lean(o, m, ca, sa, cb, sb) {
    var y = o.y, z = o.z, x = o.x; o.y = y * ca - z * sa; z = y * sa + z * ca; o.x = x * cb + z * sb; o.z = z * cb - x * sb;
    for (var q = 0; q < 9; q += 3) { x = m[q]; y = m[q + 1]; z = m[q + 2]; m[q + 1] = y * ca - z * sa; z = y * sa + z * ca; m[q] = x * cb + z * sb; m[q + 2] = z * cb - x * sb; }
  }
  function finish(o, dy) { o.x = o.x * k + cx; o.y = (o.y + (dy || 0)) * k; o.z *= k; o.sx *= k; o.sy *= k; o.sz *= k; }

  // Machine Learning: a ball finds the bottom of a loss landscape
  function landscape() {
    var b = [], X = 30, Z = 20, G = phone ? 2.05 : 1.62, HIGH = phone ? 9 : 7, x, y, z, steps = [ink, blue, white, gold, fire], ball = [0, 0, 0], ca, sa, cb, sb;
    var loss = function (u, v) { return clamp(.95 * (u * u + v * v) + .2 * Math.sin(5 * u + 1) * Math.cos(4 * v) + .12, .02, 1.75); };
    for (x = 0; x < X; x++) for (z = 0; z < Z; z++) b.push({ u: (x + .5) / X * 2 - 1, v: (z + .5) / Z * 2 - 1 });
    for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) for (z = -1; z <= 1; z++) b.push({ ball: true, x: x * 1.25, y: y * 1.25, z: z * 1.25 });
    return { b: b, start: function (t) {
      var q = clamp((t % 4.4) / 3.4, 0, 1), far = .92 * Math.pow(1 - q, 1.5), a = q * 7 + 2.4, u = far * Math.cos(a) - .06, v = far * Math.sin(a);
      ball = [u * X * G / 2, loss(u, v) * HIGH + 2.6 + Math.abs(Math.sin(q * 16)) * (1 - q) * 3, v * Z * G / 2];
      var side = -.35 + Math.sin(t * .5) * .22; ca = Math.cos(.72); sa = Math.sin(.72); cb = Math.cos(side); sb = Math.sin(side);
    }, place: function (e, t, o, m) {
      if (e.ball) { o.x = ball[0] + e.x; o.y = ball[1] + e.y; o.z = ball[2] + e.z; o.sx = o.sy = o.sz = 1.22; o.c = fire; }
      else {
        var h = loss(e.u, e.v), tall = 1.4 + h * HIGH + Math.sin(t * 2 + e.u * 5 + e.v * 4) * .3; o.x = e.u * X * G / 2; o.z = e.v * Z * G / 2; o.y = tall / 2; o.sx = o.sz = G * .95; o.sy = tall;
        o.c = steps[Math.min(4, Math.floor(h * 3.6))];
      }
      o.y -= phone ? 6 : 4; lean(o, m, ca, sa, cb, sb); finish(o, 0);
    } };
  }

  // AI Agents: they circle a core and trade messages with it
  function orbit() {
    var b = [], N = 6, LINK = 11, cols = [fire, blue, gold, white, fire, blue], at = [], a, q, x, y, z, rx = phone ? 25 : 24, ry = phone ? 23 : 12;
    var shell = function (n, g, add) { for (x = 0; x < n; x++) for (y = 0; y < n; y++) for (z = 0; z < n; z++) if (x % (n - 1) === 0 || y % (n - 1) === 0 || z % (n - 1) === 0) add((x - (n - 1) / 2) * g, (y - (n - 1) / 2) * g, (z - (n - 1) / 2) * g); };
    shell(6, 1.9, function (x, y, z) { b.push({ kind: 0, x: x, y: y, z: z }); });
    for (a = 0; a < N; a++) { shell(4, 1.75, function (x, y, z) { b.push({ kind: 1, a: a, x: x, y: y, z: z }); }); for (q = 0; q < LINK; q++) b.push({ kind: 2, a: a, f: (q + .5) / LINK }); }
    return { b: b, start: function (t) {
      for (var a = 0; a < N; a++) { var w = a / N * Math.PI * 2 + t * .45; at[a] = [Math.cos(w) * rx, Math.sin(w) * ry, Math.sin(w + .8) * 11]; }
    }, place: function (e, t, o, m) {
      var p = at[e.a], g, tilt = e.kind === 1 ? t * .9 + e.a : t * .5;
      if (e.kind === 2) {
        g = Math.exp(-Math.pow(((t * .8 + e.a * .37) % 1.3 - (e.a % 2 ? e.f : 1 - e.f)) * 7, 2)); var f = .24 + e.f * .54;
        o.x = p[0] * f; o.y = p[1] * f; o.z = p[2] * f; o.sx = o.sy = o.sz = .75 + g * 1.5; o.c = g > .35 ? fire : ink;
      } else {
        o.x = e.x; o.y = e.y; o.z = e.z; o.sx = o.sy = o.sz = e.kind ? 1.68 : 1.82; o.c = e.kind ? cols[e.a] : ink;
        g = 1 + (e.kind ? .1 * Math.max(0, Math.sin(t * 2.4 + e.a * 2)) : .05 * Math.sin(t * 3)); o.x *= g; o.y *= g; o.z *= g;
        lean(o, m, Math.cos(.45), Math.sin(.45), Math.cos(tilt), Math.sin(tilt)); if (e.kind) { o.x += p[0]; o.y += p[1]; o.z += p[2]; }
      }
      finish(o, 0);
    } };
  }

  // Computer Vision: an eye that watches the pointer, and blinks
  function eye() {
    var b = [], G = 1.5, W = 22, H = 11.5, x, y, lookX = 0, lookY = 0, open = 1;
    for (x = -W; x <= W; x++) { var edge = H * (1 - Math.pow(Math.abs(x) / (W + .5), 1.9)); for (y = -12; y <= 12; y++) if (Math.abs(y) <= edge + .4) b.push({ x: x * G, y: y * G, rim: Math.abs(y) > edge - 1.4 || Math.abs(x) > W - 2 }); }
    return { b: b, watches: true, start: function (t, px, py) {
      var tx = px === null ? Math.sin(t * .9) * 11 : clamp((px - cx) / k * .45, -14, 14), ty = px === null ? Math.sin(t * 1.4) * 3 : clamp(py / k * .4, -5, 5);
      lookX += (tx - lookX) * .14; lookY += (ty - lookY) * .14;
      var c = (t + .6) % 3.1; open = c < .32 ? Math.max(.08, Math.abs(c / .16 - 1)) : 1;
    }, place: function (e, t, o) {
      var d = Math.hypot(e.x - lookX, e.y - lookY), hl = Math.hypot(e.x - lookX - 3, e.y - lookY - 3.4);
      o.x = e.x; o.y = e.y * open; o.sx = G * .97; o.sy = Math.max(.35, G * .97 * open); o.sz = 3; o.z = 0;
      if (e.rim) { o.c = ink; o.z = 1.6; }
      else if (hl < 1.7) { o.c = white; o.z = 5; }
      else if (d < 4.6) { o.c = ink; o.z = 4; }
      else if (d < 10.6) { o.c = d > 9.2 ? ink : (Math.floor(Math.atan2(e.y - lookY, e.x - lookX) * 3.2 + t) & 1) ? blue : sky; o.z = 2.6; }
      else { o.c = white; o.z = Math.sqrt(Math.max(0, 1 - Math.pow(e.x / 34, 2))) * 1.5; }
      finish(o, 0);
    } };
  }

  // Systems: gears that drive each other
  function gears() {
    var b = [], G = 1.5, turn = 0, side = 0, x, y, list = phone ? [[12, 12, -9, 15, fire], [8, 8, 0, 0, ink], [12, 12, 0, 0, blue]] : [[10.5, 12, -21, -3, fire], [7, 8, 0, 0, ink], [10.5, 12, 0, 0, blue]], dir = phone ? [-.75, -1.95] : [.45, -.5];
    // each gear sits against the one before it
    list.forEach(function (g, n) {
      if (n) { var h = list[n - 1], far = h[0] + g[0] + 3.3; g[2] = h[2] + Math.cos(dir[n - 1]) * far; g[3] = h[3] + Math.sin(dir[n - 1]) * far; }
      for (var r = g[0] - .75; r > 2.6; r -= G) { var many = Math.round(2 * Math.PI * r / G); for (var q = 0; q < many; q++) b.push({ g: n, r: r, a: q / many * Math.PI * 2, w: 2 * Math.PI * r / many * .97, c: r < 4.6 ? white : g[4] }); }
      for (q = 0; q < g[1]; q++) for (y = 0; y < 2; y++) for (x = -.5; x <= .5; x++) b.push({ g: n, r: g[0] + .75 + y * G, a: q / g[1] * Math.PI * 2 + x * G / (g[0] + 1), w: y ? G * .8 : G * .97, c: g[4] });
    });
    var mx = 0, my = 0; list.forEach(function (g) { mx += g[2] / 3; my += g[3] / 3; });
    var angle = [0, 0, 0];
    return { b: b, start: function (t) {
      angle[0] = t * .7;
      for (var n = 1; n < 3; n++) { var f = dir[n - 1], T = list[n][1]; angle[n] = f + Math.PI + Math.PI / T - (angle[n - 1] - f) * list[n - 1][1] / T; }
      side = -.38 + Math.sin(t * .6) * .16;
    }, place: function (e, t, o, m) {
      var g = list[e.g], a = e.a + angle[e.g], c = Math.cos(a), n = Math.sin(a);
      o.x = g[2] - mx + c * e.r; o.y = g[3] - my + n * e.r; o.z = 0; o.sx = G * .97; o.sy = e.w; o.sz = 5; o.c = e.c;
      m[0] = c; m[1] = n; m[3] = -n; m[4] = c; lean(o, m, Math.cos(.16), Math.sin(.16), Math.cos(side), Math.sin(side)); finish(o, 0);
    } };
  }
  return [landscape(), orbit(), eye(), gears()];
}

function dotg() {
  var s = new Shape({ view: 31, rot: [.28, -.4], sway: .5 });
  var A = [[-10, 4.5, 2], [-7, -7, -3], [2, 9.5, -2], [9.5, 5, 3], [10, -5, -2], [1.5, -9.5, 4]], cols = [W, S, W, K, S, W];
  var x, y, z, r = 2.6;
  for (x = -2.5; x <= 2.5; x++) for (y = -2.5; y <= 2.5; y++) for (z = -2.5; z <= 2.5; z++)
    if (x * x + y * y + z * z < 12) s.add(x, y, z, .94, .94, .94, K, 1);
  A.forEach(function (a, k) {
    for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) for (z = -1; z <= 1; z++)
      s.b.push({ x: a[0] + x * 1.15, y: a[1] + y * 1.15, z: a[2] + z * 1.15, sx: 1.08, sy: 1.08, sz: 1.08, c: cols[k], tag: 2, u: k, v: 0, a: a, ox: x, oy: y, oz: z });
    var L = Math.hypot(a[0], a[1], a[2]);
    for (var q = 3.7; q < L - 2.2; q += .8) s.add(a[0] / L * q, a[1] / L * q, a[2] / L * q, .36, .36, .36, W, 3, k, q / L);
  });
  // an agent drops out, comes apart, and is put back together
  s.anim = function (b, t, o) {
    var cyc = t / 4.2, k = Math.floor(cyc) % 6, f = cyc % 1, brk = Math.sin(Math.PI * smooth(clamp(f * 1.5 - .15, 0, 1)));
    if (b.tag === 1) { var g = 1 + .05 * Math.sin(t * 3); o.x *= g; o.y *= g; o.z *= g; }
    if (b.tag === 2) {
      var bob = Math.sin(t * 1.1 + b.u * 1.3) * .5; o.y += bob;
      if (b.u === k) { o.x += b.ox * brk * 1.7; o.y += b.oy * brk * 1.7; o.z += b.oz * brk * 1.7; if (brk > .12) o.c = D; }
    }
    if (b.tag === 3) {
      var w = (t * .75 + b.u * .17) % 1.3, e = Math.exp(-Math.pow((w - b.v) * 9, 2)); if (b.u === k && brk > .12) e = 0;
      o.sx = o.sy = o.sz = .36 + e * .62;
    }
  };
  return s;
}

function plane() {
  var s = new Shape({ view: 31, rot: [.42, .62], sway: .22 }), x, y, z;
  for (x = -14; x <= 14; x++) {
    var r = x > 9 ? 2.35 * Math.sqrt(clamp(1 - Math.pow((x - 9) / 5.6, 2), 0, 1)) : x < -7 ? 2.35 - (-7 - x) * .22 : 2.35, up = x < -7 ? (-7 - x) * .16 : 0;
    for (y = -2; y <= 2; y++) for (z = -2; z <= 2; z++) if (y * y + z * z <= r * r + .35) {
      var win = Math.abs(z) === 2 && y === 0 && x > -9 && x < 9 && x % 2 === 0, cock = x >= 11 && x <= 12 && y >= 1;
      s.add(x, y + up, z, .97, .97, .97, win || cock ? K : W, 1);
    }
  }
  for (z = 3; z <= 12; z++) for (var q = -1; q <= 1; q += 2) {
    var c = 2.6 - (z - 2) * .66, hw = 3.1 - z * .15;
    for (x = Math.ceil(c - hw); x <= c + hw; x++) s.add(x, -.6 + (z - 3) * .09, z * q, .97, .6, .97, z > 10 ? K : S, 1);
  }
  for (z = 1; z <= 6; z++) for (q = -1; q <= 1; q += 2) for (x = -14 - Math.floor(z * .35); x <= -12 - Math.floor(z * .25); x++) s.add(x, 1.2, z * q, .97, .5, .97, S, 1);
  for (y = 2; y <= 7; y++) for (x = -14 - Math.floor((y - 2) * .55); x <= -10 - Math.floor((y - 2) * .75); x++) s.add(x, y, 0, .97, .97, .6, K, 1);
  [-6, 6].forEach(function (z) { for (x = 1; x <= 4; x++) for (y = 0; y <= 1; y++) for (var k = 0; k <= 1; k++) s.add(x, -2.3 + y, z + k - .5, .97, .97, .97, K, 1); });
  // 3D bounding box corners
  var X = 16, Y1 = -4.2, Y2 = 8.2, Z = 12.8, T = .42;
  [-X, X].forEach(function (cx) { [Y1, Y2].forEach(function (cy) { [-Z, Z].forEach(function (cz) {
    s.add(cx - Math.sign(cx) * 1.6, cy, cz, 3.2, T, T, K, 2); s.add(cx, cy - (cy > 0 ? 1.2 : -1.2), cz, T, 2.4, T, K, 2); s.add(cx, cy, cz - Math.sign(cz) * 1.6, T, T, 3.2, K, 2);
  }); }); });
  for (var i = 0; i < 26; i++) s.add(0, (rnd(i) - .5) * 15, (rnd(i + 50) - .5) * 34, 2.4 + rnd(i + 9) * 2.5, .18, .18, W, 3, rnd(i + 90), 0);
  s.view = 38;
  s.anim = function (b, t, o) {
    var roll = Math.sin(t * .9) * .16, bob = Math.sin(t * 1.3) * .35;
    if (b.tag === 1) { var y = o.y, z = o.z; o.y = y * Math.cos(roll) - z * Math.sin(roll) + bob; o.z = y * Math.sin(roll) + z * Math.cos(roll); }
    if (b.tag === 2) { var g = 1 + .035 * Math.exp(-(t % 2.2) * 4) * 2; o.x *= g; o.y *= g; o.z *= g; }
    if (b.tag === 3) { var u = (b.u + t * .55) % 1; o.x = 20 - u * 40; var f = Math.sin(Math.PI * u); o.sy = o.sz = .18 * f; }
  };
  return s;
}

function statement() {
  var s = new Shape({ view: 27, rot: [-.12, .5], sway: .28 }), x, y;
  for (x = 0; x < 15; x++) for (y = 0; y < 20; y++) s.add(x - 7, y - 9.5, 0, .985, .985, .8, W, 0);
  s.add(-3.2, 7.6, .75, 6.6, 1, .7, K, 0);
  var rows = [[6, 2.6], [4.4, 3.2], [7, 2.2], [5.2, 2.8], [6.4, 3.4], [4.8, 2]];
  rows.forEach(function (r, i) {
    var yy = 4.6 - i * 2;
    s.add(-6.5 + r[0] / 2, yy, .7, r[0], .72, .6, M, 1, i); s.add(6.5 - r[1] / 2, yy, .7, r[1], .72, .6, O, 2, i);
  });
  s.add(0, -7.1, .65, 13, .24, .5, K, 0); s.add(-4.2, -8.4, .75, 4.6, .9, .7, K, 0); s.add(4.6, -8.4, .75, 3.8, .9, .7, K, 0);
  // each line is lifted off the page, one at a time
  s.anim = function (b, t, o) {
    if (!b.tag) return;
    var c = (t * .8) % 7.5, e = Math.sin(Math.PI * clamp((c - b.u) / 1.7, 0, 1)); e = smooth(e);
    o.z += e * (b.tag === 2 ? 5.2 : 2.4); if (b.tag === 2) { o.sy += e * .5; o.sz += e * .6; }
  };
  return s;
}

function terminal() {
  var s = new Shape({ view: 30, rot: [.1, -.5], sway: .26 }), x, y;
  // one shell per agent, stacked behind each other
  [[6, 2.6, -6, S], [3, 1.3, -3, W]].forEach(function (p) {
    for (x = 0; x < 22; x++) for (y = 0; y < 15; y++) if (x < 1 || x > 20 || y < 1 || y > 12) s.add(x - 12.5 + p[0] * .6, y - 8 + p[1], p[2], .985, .985, .9, p[3], 4, p[2]);
  });
  for (x = 0; x < 22; x++) for (y = 0; y < 15; y++) {
    var bar = y > 12; s.add(x - 12.5, y - 8, 0, .985, .985, .9, bar ? W : K, 0);
  }
  [O, S, K].forEach(function (c, i) { s.add(-11.2 + i * 1.6, 5.6, .7, .95, .95, .7, c, 0); });
  [[0, 0], [1, -1], [0, -2]].forEach(function (p) { s.add(-11 + p[0], 2.6 + p[1], .75, .95, .95, .6, O, 0); });
  var n = 0; [[1.6, 9, W], [-1.4, 5, S], [-1.4, 5, S, 6], [-3.1, 11, S], [-4.8, 7, S], [-4.8, 4, W, 8]].forEach(function (r) {
    for (x = 0; x < r[1]; x++) s.add(-8.4 + x + (r[3] || 0) - (r[0] < 1 ? 2.6 : 0), r[0], .75, .9, .8, .6, r[2], 1, n++);
  });
  s.add(0, 0, .8, .95, 1.5, .6, O, 2);
  s.n = n;
  s.anim = function (b, t, o) {
    var c = (t * 11) % (n + 26);
    if (b.tag === 1 && c < b.u) { o.sx = o.sy = o.sz = .001; }
    if (b.tag === 2) { o.x = -10.8; o.y = -6.4; if (t % 1 > .55) o.sx = o.sy = o.sz = .001; }
    if (b.tag === 4) o.z += Math.sin(t * .9 + b.u) * .5;
  };
  return s;
}

function chain() {
  var s = new Shape({ view: 30, rot: [.35, -.45], sway: .4 }), R = 4.6, cols = [W, K, S];
  [-7.4, 0, 7.4].forEach(function (cx, k) {
    for (var x = -7; x <= 7; x++) for (var a = -7; a <= 7; a++) for (var b = -1; b <= 1; b++) {
      var ex = Math.abs(x) > 1.4 ? x - Math.sign(x) * 1.4 : 0, rr = Math.hypot(ex, a) - R;
      if (rr * rr + b * b < 1.75) s.b.push({ x: cx + x, y: k === 1 ? b : a, z: k === 1 ? a : b, sx: .97, sy: .97, sz: .97, c: cols[k], tag: 1, u: k, v: Math.atan2(a, x), cx: cx, lx: x });
    }
  });
  // behaviour travels link to link; one odd cluster gets flagged
  s.anim = function (b, t, o) {
    var w = (t * 9) % 46 - 23, e = Math.exp(-Math.pow((b.x - w) / 1.6, 2)); o.sx = o.sy = o.sz = .97 + e * .32;
    if (e > .5) o.c = O;
    var y = o.y, z = o.z, r = Math.sin(t * .8 + b.u * 2.1) * .12; o.y = y * Math.cos(r) - z * Math.sin(r); o.z = y * Math.sin(r) + z * Math.cos(r);
  };
  return s;
}

function reel() {
  var s = new Shape({ view: 28, rot: [.1, -.62], sway: .28 }), R = 8.6, x, y, z;
  for (x = -9; x <= 9; x++) for (y = -9; y <= 9; y++) {
    var r = Math.hypot(x, y); if (r > R + .3 || r < .9) continue; var hole = false;
    for (var k = 0; k < 5; k++) { var a = k / 5 * Math.PI * 2 + .3; if (Math.hypot(x - Math.cos(a) * 5.1, y - Math.sin(a) * 5.1) < 2.15) hole = true; }
    if (hole) continue;
    s.add(x, y, 1.9, .985, .985, .8, r < 2.4 ? K : W, 1); s.add(x, y, -1.9, .985, .985, .8, r < 2.4 ? K : S, 1);
  }
  for (k = 0; k < 44; k++) { a = k / 44 * Math.PI * 2; for (z = -1; z <= 1; z++) s.add(Math.cos(a) * 7.2, Math.sin(a) * 7.2, z, .95, .95, .97, K, 1); }
  for (k = 0; k < 20; k++) for (z = -1; z <= 1; z++) s.add(k, 0, z * 1.1, .92, .34, z ? .6 : 1.4, z ? K : k % 4 ? O : W, 2, k);
  s.anim = function (b, t, o) {
    if (b.tag === 1) { var a = -t * .55, x = o.x, y = o.y; o.x = x * Math.cos(a) - y * Math.sin(a) - 3; o.y = x * Math.sin(a) + y * Math.cos(a) + 1; }
    else { var u = ((b.u + t * 4) % 20); o.x = -3 + u * .82; o.y = -8.4 + Math.sin(u * .42 - .6 - t * .8) * u * .055 + u * .03; if (b.tag === 2 && (u < .6 || u > 19.3)) o.sx = o.sy = o.sz = .001; }
  };
  return s;
}

/* small scenes for the three principles */
function retrieve() {
  var s = new Shape({ view: 15.5, rot: [.62, .62], sway: .1 }), n = 0, pick = { 12: 0, 38: 1, 58: 2, 75: 3 };
  for (var x = 0; x < 9; x++) for (var z = 0; z < 9; z++) { var p = pick[n]; s.add((x - 4) * 1.12, -2.2, (z - 4) * 1.12, 1, 1, 1, p === undefined ? (rnd(n) > .72 ? S : P) : O, p === undefined ? 1 : 2, p === undefined ? n : p); n++; }
  s.anim = function (b, t, o) {
    var c = t % 6, sc = c * 5.4 - 9;
    if (b.tag === 1) { var e = Math.exp(-Math.pow((b.x + b.z - sc) / 1.8, 2)); o.y += e * .7; }
    else {
      var e2 = smooth((c - 1.5 - b.u * .22) / .9) * (1 - smooth((c - 5 - b.u * .08) / .7));
      o.x += ((b.u - 1.5) * 1.5 * .78 - b.x) * e2; o.z += (-(b.u - 1.5) * 1.5 * .78 - b.z) * e2; o.y += 5.4 * e2; o.sx = o.sy = o.sz = 1 + .15 * e2;
    }
  };
  return s;
}
function agents() {
  var s = new Shape({ view: 15.5, rot: [.45, .3], sway: 0 }), x, y, z, k, N = 5;
  for (x = -1; x <= 1; x++) for (y = -1; y <= 1; y++) for (z = -1; z <= 1; z++) s.add(x, y, z, .95, .95, .95, K, 1);
  for (k = 0; k < N; k++) { for (x = 0; x < 2; x++) for (y = 0; y < 2; y++) for (z = 0; z < 2; z++) s.b.push({ x: 0, y: 0, z: 0, sx: .98, sy: .98, sz: .98, c: k % 2 ? P : S, tag: 2, u: k, v: 0, ox: x - .5, oy: y - .5, oz: z - .5 });
    for (var q = 0; q < 6; q++) s.add(0, 0, 0, .24, .24, .24, O, 3, k, (q + 1.6) / 7.2); }
  s.anim = function (b, t, o) {
    if (b.tag === 1) return;
    var a = b.u / N * Math.PI * 2 + t * .45, R = 5.1, cx = Math.cos(a) * R, cz = Math.sin(a) * R, cy = Math.sin(a * 2 + 1) * 1.1;
    if (b.tag === 2) { var h = Math.exp(-Math.pow(((t * .9 + b.u * .2) % 1.4 - 1) * 8, 2)) * .18; o.x = cx + b.ox * (1.02 + h); o.y = cy + b.oy * (1.02 + h); o.z = cz + b.oz * (1.02 + h); }
    else { o.x = cx * b.v; o.y = cy * b.v; o.z = cz * b.v; var e = Math.exp(-Math.pow(((t * .9 + b.u * .2) % 1.4 - b.v) * 7, 2)); o.sx = o.sy = o.sz = .24 + e * .5; }
  };
  return s;
}
function failure() {
  var s = new Shape({ view: 14.5, rot: [.22, -.62], sway: .12 }), bad = [[2, 4], [5, 2], [1, 1], [4, 5]];
  for (var x = 0; x < 7; x++) for (var y = 0; y < 7; y++) { var k = -1; bad.forEach(function (b, i) { if (b[0] === x && b[1] === y) k = i; }); s.add((x - 3) * 1.12, (y - 3) * 1.12, 0, 1.06, 1.06, 1.9, k < 0 ? (rnd(x * 7 + y) > .75 ? S : P) : P, k < 0 ? 0 : 1, k); }
  s.anim = function (b, t, o) {
    if (!b.tag) return; var c = (t / 2.3) % 4, f = c - b.u; if (f < 0) f += 4; if (f > 1.25) return;
    var e = smooth(f / .28) * (1 - smooth((f - .95) / .28)); o.z += e * 4.4; if (e > .06) o.c = O; o.sx = o.sy = 1.06 + e * .12;
  };
  return s;
}

/* 100 blocks; the lit ones rise into a picture of the work */
var PIC = {
  agents: ['##......##', '##......##', '..#....#..', '...####...', '...####...', '...####...', '...####...', '..#....#..', '##......##', '##......##'],
  aircraft: ['....##....', '....##....', '....##....', '...####...', '.########.', '##########', '....##....', '....##....', '...####...', '..##..##..'],
  bars: ['..........', '.......##.', '.......##.', '....##.##.', '....##.##.', '.##.##.##.', '.##.##.##.', '.##.##.##.', '##########', '..........']
};
function wall(pic, color) {
  var s = new Shape({ view: 15.6, rot: [.3, -.5], sway: .16 }), p = PIC[pic];
  for (var r = 0; r < 10; r++) for (var x = 0; x < 10; x++) s.add((x - 4.5) * 1.12, (4.5 - r) * 1.12, 0, 1.02, 1.02, 1, M, p[r][x] === '#' ? 1 : 0, x + r);
  s.anim = function (b, t, o, T) {
    var wv = Math.sin(t * 1.5 - (b.x + b.y) * .32);
    if (!b.tag) { o.z = wv * .08; return; }
    var e = backOut((T - .35 - b.u * .07) / .6); if (T < .35 + b.u * .07) e = 0;
    o.sz = 1 + e * 1.3; o.z = e * .85 + wv * .2 * e; if (e > .3) o.c = color;
  };
  return s;
}

/* a few real samples, and the synthetic ones grown around them */
function augment() {
  var s = new Shape({ view: 13.6, rot: [.42, -.55], sway: .3 }), n = 0;
  for (var x = 0; x < 9; x++) for (var y = 0; y < 7; y++) for (var z = 0; z < 7; z++) { var real = rnd(n * 3 + 5) > .9; s.add((x - 4) * 1.14, (y - 3) * 1.14, (z - 3) * 1.14, 1, 1, 1, real ? W : S, real ? 1 : 2, rnd(n)); n++; }
  s.anim = function (b, t, o, T, slot) {
    var c = t % 7.5; if (b.tag === 1) return;
    // grown by hand, from 0 to 1, instead of over time
    if (slot.grow !== undefined) { o.sx = o.sy = o.sz = Math.max(.001, .8 * smooth((slot.grow * 1.25 - b.u) / .25)); return; }
    var e = backOut((c - .9 - b.u * 1.9) / .6) * (1 - smooth((c - 6 - b.u * .6) / .5)); if (c < .9 + b.u * 1.9) e = 0; o.sx = o.sy = o.sz = Math.max(.001, .8 * e);
  };
  return s;
}

var MAKE = { cube: cube, name: function () { return spell(false); }, namePhone: function () { return spell(true); }, dotg: dotg, plane: plane, statement: statement, terminal: terminal, chain: chain, reel: reel, retrieve: retrieve, agents: agents, failure: failure, wallAgents: function () { return wall('agents', W); }, wallAircraft: function () { return wall('aircraft', O); }, wallBars: function () { return wall('bars', S); }, augment: augment };

/* ---------- chamfered block ---------- */
function blockGeometry() {
  var h = .5, i = .425, pos = [], nor = [];
  function tri(a, b, c, n) { var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var d = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2]; if (d < 0) { var q = b; b = c; c = q; }
    pos.push.apply(pos, a.concat(b, c)); for (var k = 0; k < 3; k++) nor.push(n[0], n[1], n[2]); }
  function quad(a, b, c, d, n) { var l = Math.hypot(n[0], n[1], n[2]); n = n.map(function (v) { return v / l; }); tri(a, b, c, n); tri(a, c, d, n); }
  function at(ax, v, b, vb, c, vc) { var p = [0, 0, 0]; p[ax] = v; p[b] = vb; p[c] = vc; return p; }
  for (var ax = 0; ax < 3; ax++) { var b = (ax + 1) % 3, c = (ax + 2) % 3; [-1, 1].forEach(function (s) {
    var n = [0, 0, 0]; n[ax] = s; quad(at(ax, s * h, b, -i, c, -i), at(ax, s * h, b, i, c, -i), at(ax, s * h, b, i, c, i), at(ax, s * h, b, -i, c, i), n);
    [-1, 1].forEach(function (u) { var m = [0, 0, 0]; m[ax] = s; m[b] = u; quad(at(ax, s * h, b, u * i, c, -i), at(ax, s * h, b, u * i, c, i), at(ax, s * i, b, u * h, c, i), at(ax, s * i, b, u * h, c, -i), m); });
  }); }
  [-1, 1].forEach(function (x) { [-1, 1].forEach(function (y) { [-1, 1].forEach(function (z) { var q = 1 / Math.sqrt(3); tri([x * h, y * i, z * i], [x * i, y * h, z * i], [x * i, y * i, z * h], [x * q, y * q, z * q]); }); }); });
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); return g;
}

/* ---------- engine ---------- */
function Engine() {
  var r = this.r = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0, 0); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.setPixelRatio(1);
  this.bw = this.bh = 0;
  this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(22, 1, 1, 2000);
  this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a79a, .62));
  var l = this.sun = new THREE.DirectionalLight(0xffffff, .78); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); this.scene.add(l, l.target);
  this.group = new THREE.Group(); this.scene.add(this.group);
  this.mesh = new THREE.InstancedMesh(blockGeometry(), new THREE.MeshStandardMaterial({ roughness: .62, metalness: 0 }), MAX);
  this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3);
  this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.group.add(this.mesh);
  this.cache = {}; this.slots = []; this.t = 0; this.mx = 0; this.my = 0; this.hasPointer = false;
}
// Resizing a canvas resets its context, so this is set again after each resize.
function replaceMode(cx) { cx.globalCompositeOperation = 'copy'; return cx; }
Engine.prototype.shape = function (n) { return this.cache[n] || (this.cache[n] = n === 'cube' ? MAKE[n]() : MAKE[n]().sorted()); };
Engine.prototype.add = function (canvas, name, layout) {
  var s = { cv: canvas, cx: replaceMode(canvas.getContext('2d')), shape: this.shape(name), name: name, layout: layout, from: null, T: 0, born: 99, scatter: 0, yaw: 0, pitch: 0, spin: 0, vel: name === 'cube' ? .2 : 0, held: false, px: 0, py: 0, near: 0, sig: '' };
  this.slots.push(s); return s;
};
Engine.prototype.morph = function (s, name, instant) {
  if (s.name === name) return; s.name = name; s.from = instant || !s.last ? null : s.last.slice(); s.shape = this.shape(name); s.born = instant ? 99 : 0; s.T = 0; s.sig = '';
};
var zs = [0, 0, 0];
// Throw the blocks apart and let them land back in the same shape.
Engine.prototype.burst = function (s) {
  if (!s.last) return; s.from = s.last.slice(); s.born = 0;
};
var o = { x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, c: null, m: null, a: 0 };
Engine.prototype.draw = function (job, dt, still) {
  var s = job.s, w = job.w, h = job.h, sh = s.shape, t = still ? (sh.hero ? 1 : 3.4) : this.t, lay = s.layout ? s.layout(w, h, sh) : {}, view = (lay.view || sh.view) * (w / h < 1 && !lay.view ? h / w : 1);
  s.T += dt; s.born += dt; var T = still ? 99 : s.T, born = still ? 99 : s.born, sc = still ? 0 : s.scatter;
  // pointer, in this scene's own units
  var rc = s.rect, nx = this.hasPointer && !still ? (this.mx - rc.left) / rc.width * 2 - 1 : 0, ny = this.hasPointer && !still ? -((this.my - rc.top) / rc.height * 2 - 1) : 0;
  var inside = Math.abs(nx) < 1 && Math.abs(ny) < 1 && this.hasPointer && !still, k = 1 - Math.exp(-dt * 5);
  var gx = lay.x || 0, gy = lay.y || 0, Vw = view * w / h, wx = nx * Vw / 2 - gx, wy = ny * view / 2 - gy;
  var ax = sh.flat ? .09 : sh.hero ? .3 : .34, ay = sh.flat ? .08 : sh.hero ? .22 : .2, idle = still ? 0 : 1, track = inside || sh.hero && this.hasPointer && !still;
  var ty = sh.rot[1] + (track ? clamp(wx / (Vw * .5), -1, 1) * ax : 0) + Math.sin(t * .5) * sh.sway * idle;
  var tx = sh.rot[0] + (track ? -clamp(wy / (view * .5), -1, 1) * ay : 0);
  if (sh.hero && !sh.flat && !still) { tx += Math.sin(t * .5) * .06; if (!s.held) { s.spin += s.vel * dt; s.vel += (.2 - s.vel) * Math.min(1, dt * 1.4); } }
  // other scenes spin on after a drag, then settle facing the front again
  if (!sh.hero && !s.held) { var full = Math.PI * 2; s.vel *= Math.exp(-dt * 2); s.spin += s.vel * dt; s.spin += (Math.round(s.spin / full) * full - s.spin) * (1 - Math.exp(-dt * 1.4)); }
  if (still) { s.yaw = ty; s.pitch = tx; } else { s.yaw += (ty - s.yaw) * k; s.pitch += (tx - s.pitch) * k; }
  s.near += ((inside ? 1 : 0) - s.near) * k; s.px += (wx - s.px) * Math.min(1, k * 2.2); s.py += (wy - s.py) * Math.min(1, k * 2.2);
  var B = sh.b, n = B.length, F = s.from, fn = F ? F.length / 12 : 0, N = born < 2.4 ? Math.max(n, fn) : n, M4 = this.mesh.instanceMatrix.array, C = this.mesh.instanceColor.array;
  var L = s.last && s.last.length === N * 12 ? s.last : (s.last = new Float32Array(N * 12)), morphing = F && born < 2.4, hd = sh.hero, near = sh.flat ? 0 : s.near;
  if (sh.pre) sh.pre(t);
  if (sh.step) {
    // a finger counts as the pointer; a tap or click also sends a shock wave
    var toX = function (x) { return ((x - rc.left) / rc.width - .5) * Vw - gx; }, toY = function (y) { return (.5 - (y - rc.top) / rc.height) * view - gy; }, fg = s.finger, tap = still ? null : s.tap; s.tap = null;
    sh.step(s, still ? 0 : dt, fg ? toX(fg.x) : wx, fg ? toY(fg.y) : wy, !still && (!!fg || inside), tap ? toX(tap.x) : undefined, tap ? toY(tap.y) : undefined, t);
  }
  if (F && !morphing) s.from = null;
  for (var i = 0; i < N; i++) {
    var b = i < n ? B[i] : null, r1 = rnd(i), ang = 0; o.m = null; o.a = 0;
    if (b) { o.x = b.x; o.y = b.y; o.z = b.z; o.sx = b.sx; o.sy = b.sy; o.sz = b.sz; o.c = b.c; if (sh.anim) sh.anim(b, t, o, T, s); ang = o.a; }
    else { o.x = L[i * 12]; o.y = L[i * 12 + 1]; o.z = L[i * 12 + 2]; o.sx = o.sy = o.sz = .001; o.c = W; }
    var cr = o.c[0], cg = o.c[1], cb = o.c[2];
    if (morphing) {
      var u = (born - r1 * .55 - (b ? (b.y + 14) * .012 : 0)) / 1.05, e = u <= 0 ? 0 : u >= 1 ? 1 : easeOut(u);
      if (e < 1) {
        var j = i * 12, has = i < fn, fx = has ? F[j] : o.x * 1.5, fy = has ? F[j + 1] : -16, fz = has ? F[j + 2] : o.z, q = 1 - e, arc = Math.sin(Math.PI * clamp(u, 0, 1));
        if (!b) { o.x = fx * 1.6; o.y = fy - 9; o.z = fz; }
        o.x = fx * q + o.x * e + (rnd(i + 7) - .5) * 7 * arc; o.y = fy * q + o.y * e + (rnd(i + 17) - .5) * 5 * arc; o.z = fz * q + o.z * e + (3 + rnd(i + 27) * 9) * arc;
        o.sx = (has ? F[j + 3] : .001) * q + o.sx * e; o.sy = (has ? F[j + 4] : .001) * q + o.sy * e; o.sz = (has ? F[j + 5] : .001) * q + o.sz * e;
        if (has) { cr = F[j + 6] * q + cr * e; cg = F[j + 7] * q + cg * e; cb = F[j + 8] * q + cb * e; }
        ang = arc * 3 * (rnd(i + 3) - .5);
      }
    }
    if (hd) {
      if (near > .01) { var g = 1 + near * .05; o.x *= g; o.y *= g; o.z *= g; }
      if (sc > 0) {
        var v = smooth(sc * 1.9 - r1 * .9 - (1 - (o.y + 48) / 96) * .0);
        if (v > 0) { var v2 = v * v, sp = 1 + rnd(i + 5) * 1.6; o.x += (o.x * 1.7 + (rnd(i + 11) - .5) * 46) * v2 * sp; o.y += (o.y * .9 + (rnd(i + 21) - .5) * 60) * v2 * sp; o.z += (20 + rnd(i + 31) * 90) * v2 * (sh.flat ? Math.min(1, view / 110) : 1); g = 1 - .45 * v; o.sx *= g; o.sy *= g; o.sz *= g; ang += v * 7 * (rnd(i + 41) - .5); }
      }
    }
    var m = i * 16, c3 = i * 3, l = i * 12;
    if (ang) {
      var rx = rnd(i + 51) - .5, ry = rnd(i + 61) - .5, rz = rnd(i + 71) - .5, ln = 1 / (Math.hypot(rx, ry, rz) || 1), sn = Math.sin(ang), cs = Math.cos(ang), ic = 1 - cs; rx *= ln; ry *= ln; rz *= ln;
      M4[m] = (cs + rx * rx * ic) * o.sx; M4[m + 1] = (ry * rx * ic + rz * sn) * o.sx; M4[m + 2] = (rz * rx * ic - ry * sn) * o.sx;
      M4[m + 4] = (rx * ry * ic - rz * sn) * o.sy; M4[m + 5] = (cs + ry * ry * ic) * o.sy; M4[m + 6] = (rz * ry * ic + rx * sn) * o.sy;
      M4[m + 8] = (rx * rz * ic + ry * sn) * o.sz; M4[m + 9] = (ry * rz * ic - rx * sn) * o.sz; M4[m + 10] = (cs + rz * rz * ic) * o.sz;
    } else { M4[m] = o.sx; M4[m + 5] = o.sy; M4[m + 10] = o.sz; M4[m + 1] = M4[m + 2] = M4[m + 4] = M4[m + 6] = M4[m + 8] = M4[m + 9] = 0; }
    if (o.m) {
      var w9 = o.m, a0 = 1, a1 = 0, a2 = 0, b0 = 0, b1 = 1, b2 = 0, c0 = 0, c1 = 0, c2 = 1; zs[0] = o.sx; zs[1] = o.sy; zs[2] = o.sz;
      if (ang) { a0 = M4[m] / o.sx; a1 = M4[m + 1] / o.sx; a2 = M4[m + 2] / o.sx; b0 = M4[m + 4] / o.sy; b1 = M4[m + 5] / o.sy; b2 = M4[m + 6] / o.sy; c0 = M4[m + 8] / o.sz; c1 = M4[m + 9] / o.sz; c2 = M4[m + 10] / o.sz; }
      for (var ci = 0; ci < 3; ci++) { var X = w9[ci * 3], Yv = w9[ci * 3 + 1], Zv = w9[ci * 3 + 2], zz = zs[ci]; M4[m + ci * 4] = (a0 * X + b0 * Yv + c0 * Zv) * zz; M4[m + ci * 4 + 1] = (a1 * X + b1 * Yv + c1 * Zv) * zz; M4[m + ci * 4 + 2] = (a2 * X + b2 * Yv + c2 * Zv) * zz; }
    }
    M4[m + 12] = o.x; M4[m + 13] = o.y; M4[m + 14] = o.z; M4[m + 15] = 1; C[c3] = cr; C[c3 + 1] = cg; C[c3 + 2] = cb;
    if (!hd) { L[l] = o.x; L[l + 1] = o.y; L[l + 2] = o.z; L[l + 3] = o.sx; L[l + 4] = o.sy; L[l + 5] = o.sz; L[l + 6] = cr; L[l + 7] = cg; L[l + 8] = cb; }
  }
  this.mesh.count = N; var im = this.mesh.instanceMatrix, ic2 = this.mesh.instanceColor;
  im.updateRange.count = N * 16; ic2.updateRange.count = N * 3; im.needsUpdate = ic2.needsUpdate = true;
  this.group.rotation.set(s.pitch, s.yaw + s.spin, 0); this.group.position.set(gx, gy, 0);
  // camera and light
  var dist = view / 2 / Math.tan(11 * Math.PI / 180), R = sh.hero ? 60 : sh.view * .72, sun = this.sun;
  this.cam.aspect = w / h; this.cam.position.set(0, 0, dist); this.cam.near = Math.max(1, dist - R * 2.6); this.cam.far = dist + R * 3; this.cam.updateProjectionMatrix();
  sun.target.position.set(gx, gy, 0); sun.position.set(gx - R * .75, gy + R * 1.15, R * 1.35); var q2 = sun.shadow.camera; q2.left = q2.bottom = -R; q2.right = q2.top = R; q2.near = 1; q2.far = R * 4; q2.updateProjectionMatrix(); sun.shadow.normalBias = R * .004; sun.shadow.bias = -.0006;
  this.r.setScissorTest(true); this.r.setViewport(0, job.y, job.pw, job.ph); this.r.setScissor(0, job.y, job.pw, job.ph); this.r.render(this.scene, this.cam);
};
// Read every canvas position. Kept apart from tick so the caller can finish
// reading the layout before it writes any styles.
Engine.prototype.measure = function () {
  var vh = window.innerHeight, vw = window.innerWidth;
  this.slots.forEach(function (s) {
    var r = s.rect = s.cv.getBoundingClientRect();
    s.w = s.cv.clientWidth; s.h = s.cv.clientHeight; // unlike rect, not changed by a tilted parent
    s.vis = r.width > 4 && r.bottom > -40 && r.top < vh + 40 && r.right > 0 && r.left < vw && s.seen !== false;
    if (!s.vis && r.top > vh) s.T = 0;
  });
};
// True while the GPU is still working on the last picture. Drawing more would
// only build a queue that later freezes the page.
Engine.prototype.busy = function () {
  var gl = this.r.getContext(), f = this.fence; if (!f) return false;
  if (gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.UNSIGNALED) return true;
  gl.deleteSync(f); this.fence = null; return false;
};
Engine.prototype.tick = function (dt, still) {
  if (!still) this.t += dt;
  this.slots.forEach(function (s) { s.dt = (s.dt || 0) + dt; });
  var live = this.slots.filter(function (s) { return s.vis; });
  if (!live.length) { this.prev = 0; return; }
  if (this.busy()) return;
  // slower devices: soften resolution first, then drop shadows
  var now = performance.now(), gap = Math.min(200, now - (this.prev || now)); this.prev = now; this.avg = (this.avg || 16) * .97 + gap * .03; this.age = (this.age || 0) + 1;
  if (!still && this.age > 90 && this.avg > 34 && (this.q || 0) < 2) { this.q = (this.q || 0) + 1; this.age = 0; this.avg = 16; if (this.q === 2) this.sun.castShadow = false; }
  var base = Math.min(window.devicePixelRatio || 1, live.length > 3 ? 1.25 : 1.75) * [1, .8, .65][this.q || 0];
  // stack this frame's scenes in one buffer, so it is resolved and copied from once
  var jobs = [], W0 = 0, H0 = 0;
  for (var i = 0; i < live.length; i++) {
    var s = live[i], w = s.w, h = s.h, dpr = Math.min(base, 2200 / w), sig = [w, h, s.name, still, s.grow, s.show].join();
    if (still && s.sig === sig) continue; s.sig = sig;
    var pw = Math.round(w * dpr), ph = Math.round(h * dpr);
    jobs.push({ s: s, w: w, h: h, pw: pw, ph: ph, y: H0 }); W0 = Math.max(W0, pw); H0 += ph;
  }
  if (!jobs.length) return;
  if (W0 > this.bw || H0 > this.bh || W0 * H0 < this.bw * this.bh * .5) { this.bw = W0; this.bh = H0; this.r.setSize(W0, H0, false); }
  for (i = 0; i < jobs.length; i++) { this.draw(jobs[i], Math.min(jobs[i].s.dt, .1), still); jobs[i].s.dt = 0; }
  for (i = 0; i < jobs.length; i++) {
    var j = jobs[i], cv = j.s.cv;
    if (cv.width !== j.pw || cv.height !== j.ph) { cv.width = j.pw; cv.height = j.ph; replaceMode(j.s.cx); }
    j.s.cx.drawImage(this.r.domElement, 0, this.bh - j.y - j.ph, j.pw, j.ph, 0, 0, j.pw, j.ph);
  }
  var gl = this.r.getContext(); if (gl.fenceSync) { this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
};
Engine.prototype.dispose = function () { this.slots = []; this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); this.sun.dispose(); this.r.dispose(); this.r.forceContextLoss(); };
export function createEngine() { return new Engine(); }
