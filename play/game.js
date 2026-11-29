/* ============================================================
   زهر — ZAHR  |  لعبة الزهر المصرية
   Pure vanilla JS. No dependencies. Works offline.
   ============================================================ */
(function () {
  'use strict';

  /* ----------------------------- board geometry ----------------------------- */
  const S = 50;                 // cell size in svg units
  const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  // 52-cell ring, clockwise
  const PATH = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],
    [0,8],[1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],
    [8,14],[8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],
    [14,6],[13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],
    [6,0]
  ];

  const META = [
    { key:'red',    start:0,  corner:'tl',
      base:[[105,105],[195,105],[105,195],[195,195]],
      baseRect:[12,12,276,276], innerRect:[48,48,204,204],
      home:[[7,1],[7,2],[7,3],[7,4],[7,5]],
      finish:{ x:337, y:375, axis:'y' } },
    { key:'green',  start:13, corner:'tr',
      base:[[555,105],[645,105],[555,195],[645,195]],
      baseRect:[462,12,276,276], innerRect:[498,48,204,204],
      home:[[1,7],[2,7],[3,7],[4,7],[5,7]],
      finish:{ x:375, y:337, axis:'x' } },
    { key:'yellow', start:26, corner:'br',
      base:[[555,555],[645,555],[555,645],[645,645]],
      baseRect:[462,462,276,276], innerRect:[498,498,204,204],
      home:[[7,13],[7,12],[7,11],[7,10],[7,9]],
      finish:{ x:413, y:375, axis:'y' } },
    { key:'blue',   start:39, corner:'bl',
      base:[[105,555],[195,555],[105,645],[195,645]],
      baseRect:[12,462,276,276], innerRect:[48,498,204,204],
      home:[[13,7],[12,7],[11,7],[10,7],[9,7]],
      finish:{ x:375, y:413, axis:'x' } }
  ];

  const PALETTE = {
    red:    { main:'#D8383C', dark:'#8E1D22', light:'#F68585' },
    green:  { main:'#12906F', dark:'#0A5F49', light:'#4FCFA9' },
    yellow: { main:'#E8A81C', dark:'#9C6F06', light:'#FFD66B' },
    blue:   { main:'#2A62C9', dark:'#163B85', light:'#7AA6F5' }
  };

  const BOT_NAMES = ['خصم ١', 'خصم ٢', 'خصم ٣'];

  /* ----------------------------- tiny helpers ----------------------------- */
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const cellXY = (r, c) => [c * S + S / 2, r * S + S / 2];
  const SVGNS = 'http://www.w3.org/2000/svg';

  function el(name, attrs, parent) {
    const n = document.createElementNS(SVGNS, name);
    if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  /* ----------------------------- sound ----------------------------- */
  const Sound = {
    ctx: null,
    on: true,
    ensure() {
      if (!this.on) return null;
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { this.ctx = new AC(); } catch (e) { return null; }
      }
      if (this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) {} }
      return this.ctx;
    },
    blip(freq, dur, type, vol, slide) {
      const ctx = this.ensure(); if (!ctx) return;
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, slide), ctx.currentTime + dur);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(vol || 0.08, ctx.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
      o.connect(g); g.connect(ctx.destination);
      o.start(); o.stop(ctx.currentTime + dur + 0.02);
    },
    noise(dur, vol, freq) {
      const ctx = this.ensure(); if (!ctx) return;
      const len = Math.floor(ctx.sampleRate * dur);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource(); src.buffer = buf;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq || 1800; bp.Q.value = 0.9;
      const g = ctx.createGain(); g.gain.value = vol || 0.16;
      src.connect(bp); bp.connect(g); g.connect(ctx.destination);
      src.start();
    },
    roll() { this.noise(0.32, 0.16, 1400); setTimeout(() => this.noise(0.2, 0.12, 2200), 190); },
    step() { this.blip(560, 0.06, 'triangle', 0.05, 700); },
    capture() { this.blip(420, 0.28, 'sawtooth', 0.07, 90); },
    out() { this.blip(300, 0.16, 'triangle', 0.07, 620); },
    win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, 0.28, 'triangle', 0.08), i * 130)); },
    click() { this.blip(760, 0.05, 'sine', 0.04); }
  };

  /* ----------------------------- DOM refs ----------------------------- */
  const board = $('board');
  
  const diceBtn = $('diceBtn');
  const diceFace = $('diceFace');
  const dockMsg = $('dockMsg');
  const dockHint = $('dockHint');
  const turnName = $('turnName');
  const turnChip = $('turnChip');
  const btnSound = $('btnSound');
  const btnMenu = $('btnMenu');
  const screenStart = $('screenStart');
  const screenGame = $('screenGame');

  /* ----------------------------- game state ----------------------------- */
  let G = null;
  let tokenEls = [];   // [playerIndex][tokenIndex] -> <g>
  let busy = false;
  let gen = 0;         // generation counter to abort stale async flows

  const STORE_KEY = 'zahr.game.v1';
  const SCORE_KEY = 'zahr.score.v1';

  function loadScore() {
    try { return JSON.parse(localStorage.getItem(SCORE_KEY)) || { wins: 0, played: 0 }; }
    catch (e) { return { wins: 0, played: 0 }; }
  }
  function saveScore(s) { try { localStorage.setItem(SCORE_KEY, JSON.stringify(s)); } catch (e) {} }

  function playerDefs(mode) {
    if (mode === 'bot') {
      return [
        { meta: META[0], name: 'أنت', type: 'human' },
        { meta: META[1], name: BOT_NAMES[0], type: 'bot' },
        { meta: META[2], name: BOT_NAMES[1], type: 'bot' },
        { meta: META[3], name: BOT_NAMES[2], type: 'bot' }
      ];
    }
    if (mode === 'two') {
      return [
        { meta: META[0], name: 'لاعب ١', type: 'human' },
        { meta: META[2], name: 'لاعب ٢', type: 'human' }
      ];
    }
    return [
      { meta: META[0], name: 'لاعب ١', type: 'human' },
      { meta: META[1], name: 'لاعب ٢', type: 'human' },
      { meta: META[2], name: 'لاعب ٣', type: 'human' },
      { meta: META[3], name: 'لاعب ٤', type: 'human' }
    ];
  }

  function newGame(mode) {
    gen++;
    busy = false;
    G = {
      mode: mode,
      players: playerDefs(mode).map((p) => ({
        key: p.meta.key, name: p.name, type: p.type, meta: p.meta,
        tokens: [-1, -1, -1, -1]
      })),
      turn: 0,
      dice: null,
      sixes: 0,
      phase: 'roll',
      moves: [],
      over: false,
      captures: 0,
      rolls: 0,
      startedAt: Date.now()
    };
    buildBoard();
    renderDice(5);
    renderAll();
    setMsg(`دور ${G.players[0].name} — ارمي الزهر`, true);
    setDiceEnabled(true);
    dockHint.textContent = 'دوس على الزهر';
    persist();
  }

  function current() { return G.players[G.turn]; }

  function persist() {
    try {
      if (!G || G.over) { localStorage.removeItem(STORE_KEY); return; }
      localStorage.setItem(STORE_KEY, JSON.stringify({
        mode: G.mode, turn: G.turn, dice: G.dice, sixes: G.sixes,
        captures: G.captures, rolls: G.rolls, startedAt: G.startedAt,
        players: G.players.map((p) => ({ key: p.key, name: p.name, type: p.type, tokens: p.tokens }))
      }));
    } catch (e) {}
  }

  function restore() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) {}
    if (!saved || !saved.players) return false;
    gen++;
    busy = false;
    G = {
      mode: saved.mode,
      players: saved.players.map((p) => ({
        key: p.key, name: p.name, type: p.type,
        meta: META.find((m) => m.key === p.key),
        tokens: p.tokens.slice()
      })),
      turn: saved.turn || 0,
      dice: null, sixes: 0, phase: 'roll', moves: [], over: false,
      captures: saved.captures || 0, rolls: saved.rolls || 0,
      startedAt: saved.startedAt || Date.now()
    };
    buildBoard();
    renderDice(5);
    renderAll();
    setMsg(`دور ${current().name} — كمّل اللعب`, true);
    setDiceEnabled(current().type === 'human');
    if (current().type === 'bot') scheduleBotRoll();
    return true;
  }

  /* ----------------------------- board build ----------------------------- */
  function buildBoard() {
    while (board.firstChild) board.removeChild(board.firstChild);

    const defs = el('defs', null, board);

    // gradients for each colour
    META.forEach((m) => {
      const pal = PALETTE[m.key];
      const g = el('linearGradient', { id: 'base-' + m.key, x1: '0', y1: '0', x2: '1', y2: '1' }, defs);
      el('stop', { offset: '0%', 'stop-color': pal.light }, g);
      el('stop', { offset: '55%', 'stop-color': pal.main }, g);
      el('stop', { offset: '100%', 'stop-color': pal.dark }, g);

      const rg = el('radialGradient', { id: 'pawn-' + m.key, cx: '35%', cy: '28%', r: '78%' }, defs);
      el('stop', { offset: '0%', 'stop-color': pal.light }, rg);
      el('stop', { offset: '52%', 'stop-color': pal.main }, rg);
      el('stop', { offset: '100%', 'stop-color': pal.dark }, rg);

      const hg = el('linearGradient', { id: 'home-' + m.key, x1: '0', y1: '0', x2: '0', y2: '1' }, defs);
      el('stop', { offset: '0%', 'stop-color': pal.main }, hg);
      el('stop', { offset: '100%', 'stop-color': pal.dark }, hg);
    });

    // board surface
    const surface = el('linearGradient', { id: 'surface', x1: '0', y1: '0', x2: '.4', y2: '1' }, defs);
    el('stop', { offset: '0%', 'stop-color': '#FBF5E9' }, surface);
    el('stop', { offset: '60%', 'stop-color': '#F3E9D6' }, surface);
    el('stop', { offset: '100%', 'stop-color': '#E7D9BF' }, surface);

    const vig = el('radialGradient', { id: 'vignette', cx: '50%', cy: '46%', r: '72%' }, defs);
    el('stop', { offset: '62%', 'stop-color': '#000', 'stop-opacity': '0' }, vig);
    el('stop', { offset: '100%', 'stop-color': '#3a2418', 'stop-opacity': '.20' }, vig);

    const sh = el('filter', { id: 'soft', x: '-30%', y: '-30%', width: '160%', height: '160%' }, defs);
    el('feDropShadow', { dx: '0', dy: '1.6', stdDeviation: '1.6', 'flood-color': '#4a3220', 'flood-opacity': '.28' }, sh);

    el('rect', { x: 0, y: 0, width: 750, height: 750, rx: 10, fill: 'url(#surface)' }, board);

    // the four bases
    META.forEach((m) => {
      const [x, y, w, h] = m.baseRect;
      el('rect', { x: x, y: y, width: w, height: h, rx: 18, fill: 'url(#base-' + m.key + ')', filter: 'url(#soft)' }, board);
      el('rect', { x: x + 6, y: y + 6, width: w - 12, height: h - 12, rx: 14, fill: 'none', stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1.4 }, board);
      const [ix, iy, iw, ih] = m.innerRect;
      el('rect', { x: ix, y: iy, width: iw, height: ih, rx: 14, fill: '#FDF8EE', opacity: '.94' }, board);
      el('rect', { x: ix, y: iy, width: iw, height: ih, rx: 14, fill: 'none', stroke: 'rgba(0,0,0,.10)', 'stroke-width': 1 }, board);
      m.base.forEach(([cx, cy]) => {
        el('circle', { cx: cx, cy: cy, r: 22, fill: 'rgba(0,0,0,.07)' }, board);
        el('circle', { cx: cx, cy: cy, r: 18, fill: 'none', stroke: PALETTE[m.key].main, 'stroke-opacity': '.35', 'stroke-width': 2.2, 'stroke-dasharray': '4 5' }, board);
      });
    });

    // track cells
    PATH.forEach(([r, c], i) => {
      const [x, y] = [c * S, r * S];
      const owner = META.find((m) => m.start === i);
      const attrs = { x: x + 1.6, y: y + 1.6, width: S - 3.2, height: S - 3.2, rx: 7, class: 'cell' };
      if (owner) {
        attrs.fill = 'url(#base-' + owner.key + ')';
        attrs.class = 'cell start-cell';
        attrs.stroke = 'rgba(0,0,0,.18)';
      } else if (SAFE.has(i)) {
        attrs.class = 'cell safe';
        attrs.stroke = '#C9B896';
      }
      el('rect', attrs, board);
      if (SAFE.has(i) && !owner) {
        // little star on the neutral safe squares
        const cx = x + S / 2, cy = y + S / 2;
        const pts = [];
        for (let k = 0; k < 10; k++) {
          const ang = -Math.PI / 2 + (k * Math.PI) / 5;
          const rad = k % 2 === 0 ? 12 : 5;
          pts.push((cx + Math.cos(ang) * rad).toFixed(1) + ',' + (cy + Math.sin(ang) * rad).toFixed(1));
        }
        el('polygon', { points: pts.join(' '), class: 'star-mark' }, board);
      }
      if (owner) {
        // small arrow hint on the start cell
        const cx = x + S / 2, cy = y + S / 2;
        el('circle', { cx: cx, cy: cy, r: 12, fill: 'rgba(255,255,255,.55)' }, board);
      }
    });

    // home columns
    META.forEach((m) => {
      m.home.forEach(([r, c], idx) => {
        const x = c * S, y = r * S;
        el('rect', {
          x: x + 1.6, y: y + 1.6, width: S - 3.2, height: S - 3.2, rx: 7,
          fill: 'url(#home-' + m.key + ')', opacity: String(0.92 - idx * 0.03),
          stroke: 'rgba(255,255,255,.5)', 'stroke-width': 1
        }, board);
      });
    });

    // centre star
    const c0 = 300, c1 = 450, mid = 375;
    const tri = [
      { pts: [[c0, c0], [c0, c1], [mid, mid]], key: 'red' },
      { pts: [[c0, c0], [c1, c0], [mid, mid]], key: 'green' },
      { pts: [[c1, c0], [c1, c1], [mid, mid]], key: 'yellow' },
      { pts: [[c0, c1], [c1, c1], [mid, mid]], key: 'blue' }
    ];
    tri.forEach((t) => {
      el('polygon', {
        points: t.pts.map((p) => p.join(',')).join(' '),
        fill: 'url(#base-' + t.key + ')',
        stroke: 'rgba(255,255,255,.55)', 'stroke-width': 1.2
      }, board);
    });
    el('circle', { cx: mid, cy: mid, r: 26, fill: 'rgba(253,248,238,.92)', stroke: 'rgba(0,0,0,.10)' }, board);
    el('circle', { cx: mid, cy: mid, r: 19, fill: 'none', stroke: '#B98A24', 'stroke-width': 2.4 }, board);
    el('text', {
      x: mid, y: mid + 7, 'text-anchor': 'middle',
      'font-size': 22, 'font-weight': 900, fill: '#B98A24', 'font-family': 'Cairo, sans-serif'
    }, board).textContent = 'ز';

    // vignette on top of the surface
    el('rect', { x: 0, y: 0, width: 750, height: 750, rx: 10, fill: 'url(#vignette)' }, board);

    // tokens layer
    const layer = el('g', { id: 'tokenLayer' }, board);
    tokenEls = [];
    G.players.forEach((p, pi) => {
      tokenEls[pi] = [];
      for (let ti = 0; ti < 4; ti++) {
        const g = el('g', { class: 'token', 'data-p': pi, 'data-t': ti }, layer);
        el('circle', { class: 'halo', r: 26, fill: 'rgba(242,193,78,.22)', stroke: '#F2C14E', 'stroke-width': 2.5 }, g);
        el('ellipse', { cx: 0, cy: 19, rx: 17, ry: 6, fill: 'rgba(30,16,10,.30)' }, g);
        const body = el('g', { transform: 'scale(1.28)' }, g);
        el('path', {
          d: 'M -11.5 13 C -11.5 5.5 -6 4.5 -5 -1.5 C -9 -4.5 -10 -8 -10 -10.5 A 10 10 0 0 1 10 -10.5 C 10 -8 9 -4.5 5 -1.5 C 6 4.5 11.5 5.5 11.5 13 Z',
          fill: 'url(#pawn-' + p.key + ')',
          stroke: 'rgba(0,0,0,.30)', 'stroke-width': 1
        }, body);
        el('ellipse', { cx: 0, cy: 13, rx: 12.5, ry: 4.2, fill: PALETTE[p.key].dark, opacity: '.85' }, body);
        el('ellipse', { cx: -3.4, cy: -13, rx: 3.6, ry: 4.6, fill: 'rgba(255,255,255,.55)' }, body);
        g.addEventListener('click', () => onTokenClick(pi, ti));
        tokenEls[pi][ti] = g;
      }
    });

    buildBadges();
  }

  function buildBadges() {
    const row = document.getElementById('playersRow');
    if (!row) return;
    row.innerHTML = '';
    G.players.forEach((p, pi) => {
      const card = document.createElement('div');
      card.className = 'pcard';
      card.dataset.p = String(pi);
      const dot = document.createElement('span');
      dot.className = 'pdot';
      dot.style.background = PALETTE[p.key].main;
      dot.style.color = PALETTE[p.key].main;
      const name = document.createElement('span');
      name.className = 'pname';
      name.textContent = p.name;
      const pips = document.createElement('span');
      pips.className = 'ppips';
      for (let i = 0; i < 4; i++) {
        const pip = document.createElement('i');
        pip.className = 'ppip';
        pips.appendChild(pip);
      }
      card.appendChild(dot); card.appendChild(name); card.appendChild(pips);
      row.appendChild(card);
    });
  }

  /* ----------------------------- rendering ----------------------------- */
  function tokenPos(pi, ti) {
    const p = G.players[pi];
    const v = p.tokens[ti];
    const m = p.meta;
    if (v === -1) return { x: m.base[ti][0], y: m.base[ti][1], s: 1, key: 'base' + ti };
    if (v <= 50) {
      const [r, c] = PATH[(m.start + v) % 52];
      const [x, y] = cellXY(r, c);
      return { x: x, y: y, s: 1, key: 'c' + r + '_' + c };
    }
    if (v <= 55) {
      const [r, c] = m.home[v - 51];
      const [x, y] = cellXY(r, c);
      return { x: x, y: y, s: 1, key: 'h' + r + '_' + c };
    }
    const off = (ti - 1.5) * 17;
    return {
      x: m.finish.axis === 'y' ? m.finish.x : m.finish.x + off,
      y: m.finish.axis === 'y' ? m.finish.y + off : m.finish.y,
      s: 0.82, key: 'fin' + pi
    };
  }

  function renderAll() {
    // group tokens per cell to offset stacks
    const groups = {};
    G.players.forEach((p, pi) => {
      p.tokens.forEach((v, ti) => {
        const pos = tokenPos(pi, ti);
        (groups[pos.key] = groups[pos.key] || []).push({ pi: pi, ti: ti, pos: pos });
      });
    });

    Object.keys(groups).forEach((k) => {
      const list = groups[k];
      const n = list.length;
      list.forEach((item, idx) => {
        const g = tokenEls[item.pi][item.ti];
        let x = item.pos.x, y = item.pos.y, s = item.pos.s;
        if (n > 1) {
          const ang = (idx / n) * Math.PI * 2 - Math.PI / 2;
          const rad = 8.5;
          x += Math.cos(ang) * rad;
          y += Math.sin(ang) * rad;
          s *= 0.74;
        }
        g.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${s.toFixed(3)})`);
        g.setAttribute('data-x', x.toFixed(2));
        g.setAttribute('data-y', y.toFixed(2));
      });
    });

    // player cards
    const row = document.getElementById('playersRow');
    if (row) {
      G.players.forEach((p, pi) => {
        const c = row.querySelector('.pcard[data-p="' + pi + '"]');
        if (!c) return;
        c.classList.toggle('is-turn', pi === G.turn && !G.over);
        const done = p.tokens.filter((v) => v === 56).length;
        c.querySelectorAll('.ppip').forEach((pip, i) => pip.classList.toggle('on', i < done));
      });
    }

    // turn chip
    if (G.players[G.turn]) {
      turnName.textContent = G.over ? 'خلصت' : 'دور ' + G.players[G.turn].name;
      turnChip.querySelector('.turn-dot').style.background = PALETTE[G.players[G.turn].key].main;
      turnChip.querySelector('.turn-dot').style.boxShadow =
        '0 0 0 3px ' + hexA(PALETTE[G.players[G.turn].key].main, 0.18);
    }
  }

  function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }

  const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function renderDice(face) {
    diceFace.innerHTML = '';
    const on = new Set(face ? PIPS[face] : []);
    for (let i = 0; i < 9; i++) {
      const d = document.createElement('span');
      if (on.has(i)) d.className = 'pip';
      diceFace.appendChild(d);
    }
  }

  function setMsg(t, strong) {
    dockMsg.textContent = t;
    dockMsg.classList.toggle('strong', !!strong);
  }

  function setDiceEnabled(on) {
    diceBtn.disabled = !on;
  }

  function clearHighlight() {
    document.querySelectorAll('.token.movable').forEach((t) => t.classList.remove('movable'));
    document.querySelectorAll('.token.is-selected').forEach((t) => t.classList.remove('is-selected'));
  }

  function highlightMoves(moves) {
    clearHighlight();
    moves.forEach((mv) => {
      const g = tokenEls[G.turn][mv.ti];
      if (g) g.classList.add('movable');
    });
  }

  /* ----------------------------- rules ----------------------------- */
  function legalMoves() {
    const p = current();
    const d = G.dice;
    const out = [];
    for (let ti = 0; ti < 4; ti++) {
      const v = p.tokens[ti];
      if (v === 56) continue;
      if (v === -1) {
        if (d === 6) out.push({ ti: ti, to: 0 });
        continue;
      }
      const to = v + d;
      if (to <= 56) out.push({ ti: ti, to: to });
    }
    return out;
  }

  function absCell(pl, v) {
    return (pl.meta.start + v) % 52;
  }

  /* ----------------------------- flow ----------------------------- */
  async function roll(force) {
    if (!G || G.over || busy) return;
    if (G.phase !== 'roll') return;
    if (current().type !== 'human' && !force) return;

    const myGen = gen;
    busy = true;
    G.phase = 'rolling';
    setDiceEnabled(false);
    clearHighlight();
    diceBtn.classList.add('rolling');
    Sound.roll();

    await sleep(640);
    if (myGen !== gen) return;

    const d = 1 + Math.floor(Math.random() * 6);
    G.dice = d;
    G.rolls++;
    renderDice(d);
    diceBtn.classList.remove('rolling');

    if (d === 6) G.sixes++; else G.sixes = 0;

    if (G.sixes === 3) {
      setMsg('تلات ستات ورا بعض — الدور بيروح', true);
      await sleep(950);
      if (myGen !== gen) return;
      G.sixes = 0;
      G.dice = null;
      busy = false;
      endTurn();
      return;
    }

    const moves = legalMoves();
    if (!moves.length) {
      setMsg(d === 6 ? 'ستة بس مفيش حركة' : 'مفيش حركة ممكنة');
      await sleep(900);
      if (myGen !== gen) return;
      G.dice = null;
      busy = false;
      endTurn();
      return;
    }

    if (moves.length === 1) {
      setMsg(moveLabel(moves[0]));
      await sleep(280);
      if (myGen !== gen) return;
      busy = false;
      await playMove(moves[0]);
      return;
    }

    G.moves = moves;
    G.phase = 'choose';
    busy = false;

    if (current().type === 'bot') {
      setMsg('بيفكر…');
      await sleep(520);
      if (myGen !== gen) return;
      await playMove(botPick(moves));
    } else {
      highlightMoves(moves);
      setMsg('اختار القطعة اللي تتحرك', true);
      dockHint.textContent = 'دوس على القطعة';
    }
  }

  function moveLabel(mv) {
    const p = current();
    if (p.tokens[mv.ti] === -1) return 'نزّل قطعة من البيت';
    if (mv.to === 56) return 'القطعة وصلت!';
    return 'تحرك ' + G.dice;
  }

  function onTokenClick(pi, ti) {
    if (!G || G.over || busy) return;
    if (G.phase !== 'choose') return;
    if (pi !== G.turn) return;
    if (current().type !== 'human') return;
    const mv = G.moves.find((m) => m.ti === ti);
    if (!mv) return;
    Sound.click();
    const g = tokenEls[pi][ti];
    if (g) g.classList.add('is-selected');
    playMove(mv);
  }

  async function animateMove(pl, ti, from, to) {
    const myGen = gen;
    if (from === -1) {
      pl.tokens[ti] = 0;
      Sound.out();
      renderAll();
      await sleep(220);
      return;
    }
    for (let v = from + 1; v <= to; v++) {
      pl.tokens[ti] = v;
      Sound.step();
      renderAll();
      await sleep(v === to ? 150 : 105);
      if (myGen !== gen) return;
    }
  }

  async function playMove(mv) {
    if (!G || G.over) return;
    const myGen = gen;
    busy = true;
    G.phase = 'moving';
    clearHighlight();
    dockHint.textContent = 'دوس على الزهر';

    const pl = current();
    const from = pl.tokens[mv.ti];
    await animateMove(pl, mv.ti, from, mv.to);
    if (myGen !== gen) return;

    let captured = 0;
    if (mv.to <= 50) {
      const abs = absCell(pl, mv.to);
      if (!SAFE.has(abs)) {
        G.players.forEach((other) => {
          if (other === pl) return;
          other.tokens.forEach((v, i) => {
            if (v >= 0 && v <= 50 && absCell(other, v) === abs) {
              other.tokens[i] = -1;
              captured++;
            }
          });
        });
      }
    }

    if (captured) {
      G.captures += captured;
      Sound.capture();
      setMsg(captured > 1 ? 'أكلت ' + captured + ' قطع!' : 'أكلت قطعة!', true);
      renderAll();
      await sleep(620);
      if (myGen !== gen) return;
    }

    persist();

    if (pl.tokens.every((v) => v === 56)) {
      busy = false;
      return win(pl);
    }

    const extra = G.dice === 6 || captured > 0;
    if (extra) {
      G.phase = 'roll';
      G.dice = null;
      busy = false;
      renderAll();
      setMsg(captured ? 'عندك دور كمان' : 'ستة — ترمي تاني', true);
      if (current().type === 'bot') scheduleBotRoll(650);
      else { setDiceEnabled(true); dockHint.textContent = 'دوس على الزهر'; }
      return;
    }

    busy = false;
    G.dice = null;
    endTurn();
  }

  function endTurn() {
    if (!G || G.over) return;
    G.sixes = 0;
    G.dice = null;
    G.phase = 'roll';
    G.turn = (G.turn + 1) % G.players.length;
    renderAll();
    renderDice(0);
    setMsg('دور ' + current().name);
    if (current().type === 'bot') {
      setDiceEnabled(false);
      scheduleBotRoll(720);
    } else {
      setDiceEnabled(true);
      dockHint.textContent = 'دوس على الزهر';
      if (G.mode !== 'bot') setMsg('دور ' + current().name + ' — ارمي الزهر', true);
    }
    persist();
  }

  function scheduleBotRoll(delay) {
    const myGen = gen;
    setTimeout(() => {
      if (myGen !== gen || !G || G.over) return;
      if (current().type !== 'bot' || G.phase !== 'roll') return;
      roll(true);
    }, delay || 700);
  }

  function win(pl) {
    G.over = true;
    gen++;
    Sound.win();
    persist();
    const score = loadScore();
    score.played = (score.played || 0) + 1;
    if (pl.type === 'human') score.wins = (score.wins || 0) + 1;
    saveScore(score);
    renderAll();
    const secs = Math.max(1, Math.round((Date.now() - (G.startedAt || Date.now())) / 1000));
    const mm = Math.floor(secs / 60), ss = secs % 60;
    $('ovTitle').textContent = pl.type === 'human' ? 'مبروك يا ' + pl.name + '!' : 'كسب ' + pl.name;
    $('ovText').textContent = pl.type === 'human'
      ? 'كل قطعك وصلت البيت. لعبة نضيفة!'
      : 'المرة الجاية تكسبه. جرّب تاني؟';
    var rw = null, coinsLine = '';
    if (window.ZEmpire) {
      if (pl.type === 'human') {
        rw = ZEmpire.reward({ mode: G.mode, captures: G.captures });
        coinsLine = '<span class="gain">+' + ZEmpire.fmt(rw.total) + ' عملة' + (rw.levelUp ? ' · مستوى ' + rw.level + '!' : '') + '</span>';
      } else coinsLine = '<span class="gain">+' + ZEmpire.consolation() + ' عملة تعويض</span>';
    }
    $('ovStats').innerHTML = coinsLine +
      '<span>الوقت: ' + mm + ':' + String(ss).padStart(2, '0') + '</span>' +
      '<span>الرميات: ' + G.rolls + '</span>' +
      '<span>أكل: ' + G.captures + '</span>';
    showOverlay('overlay');
    updateRecordLine();
  }

  /* ----------------------------- bot brain ----------------------------- */
  function botPick(moves) {
    const me = current();
    const d = G.dice;
    let best = null, bestScore = -1e9;
    moves.forEach((mv) => {
      let sc = 0;
      const from = me.tokens[mv.ti];

      if (mv.to === 56) sc += 1000;                       // finish a token
      if (from === -1) sc += 220;                          // get a token out
      if (mv.to > 50 && mv.to < 56) sc += 160;             // enter home column
      sc += mv.to * 0.9;                                   // progress

      if (mv.to <= 50) {
        const abs = absCell(me, mv.to);
        // capture?
        G.players.forEach((other) => {
          if (other === me) return;
          other.tokens.forEach((v) => {
            if (v >= 0 && v <= 50 && absCell(other, v) === abs) sc += 620;
          });
        });
        if (SAFE.has(abs)) sc += 120;
        // danger: an opponent 1..6 behind this cell
        G.players.forEach((other) => {
          if (other === me) return;
          other.tokens.forEach((v) => {
            if (v < 0 || v > 50) return;
            const theirAbs = absCell(other, v);
            const gap = (abs - theirAbs + 52) % 52;
            if (gap >= 1 && gap <= 6 && !SAFE.has(abs)) sc -= 170;
          });
        });
      }
      sc += Math.random() * 40;
      if (sc > bestScore) { bestScore = sc; best = mv; }
    });
    return best || moves[0];
  }

  /* ----------------------------- screens ----------------------------- */
  function showOverlay(id) { $(id).classList.remove('hidden'); }
  function hideOverlay(id) { $(id).classList.add('hidden'); }

  function startMode(mode) {
    Sound.ensure();
    Sound.click();
    hideOverlay('overlay');
    hideOverlay('menu');
    screenStart.classList.add('hidden');
    screenGame.classList.remove('hidden');
    btnMenu.classList.remove('hidden');
    newGame(mode);
    window.scrollTo(0, 0);
  }

  function goHome() {
    gen++;
    refreshResume();
    busy = false;
    hideOverlay('overlay');
    hideOverlay('menu');
    screenGame.classList.add('hidden');
    screenStart.classList.remove('hidden');
    btnMenu.classList.add('hidden');
    updateRecordLine();
  }

  function hasSaved() {
    try { return !!JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { return false; }
  }

  function refreshResume() {
    const card = $('resumeCard');
    if (!card) return;
    const saved = hasSaved();
    card.classList.toggle('hidden', !saved);
    if (saved) {
      let n = 0;
      try {
        const st = JSON.parse(localStorage.getItem(STORE_KEY));
        n = st.players ? st.players.length : 0;
        const label = { bot: 'ضد الكمبيوتر', two: 'اتنين لاعبين', four: 'أربعة لاعبين' }[st.mode] || '';
        $('resumeSub').textContent = label + (n ? ' — ' + n + ' لاعبين' : '');
      } catch (e) {}
    }
  }

  function resumeGame() {
    Sound.ensure(); Sound.click();
    if (!restore()) { refreshResume(); return; }
    screenStart.classList.add('hidden');
    screenGame.classList.remove('hidden');
    btnMenu.classList.remove('hidden');
    window.scrollTo(0, 0);
  }

  function updateRecordLine() {
    const s = loadScore();
    const line = $('recordLine');
    if (!line) return;
    line.textContent = s && s.played
      ? 'انتصاراتك: ' + (s.wins || 0) + ' من ' + s.played
      : 'أفضل نتيجة: —';
  }

  /* ----------------------------- wiring ----------------------------- */
  diceBtn.addEventListener('click', () => {
    if (!G || G.over) return;
    if (G.phase === 'roll' && current().type === 'human') { Sound.ensure(); roll(); }
  });

  document.querySelectorAll('.mode-card').forEach((btn) => {
    btn.addEventListener('click', () => startMode(btn.dataset.mode));
  });

  $('btnRestart').addEventListener('click', () => {
    if (!G) return;
    Sound.click();
    hideOverlay('overlay');
    newGame(G.mode);
  });

  $('ovAgain').addEventListener('click', () => {
    Sound.click();
    hideOverlay('overlay');
    newGame(G.mode);
  });

  $('ovHome').addEventListener('click', () => { Sound.click(); goHome(); });

  const resumeCard = $('resumeCard');
  if (resumeCard) resumeCard.addEventListener('click', resumeGame);

  btnMenu.addEventListener('click', () => { Sound.click(); showOverlay('menu'); });
  $('menuResume').addEventListener('click', () => { Sound.click(); hideOverlay('menu'); });
  $('menuRestart').addEventListener('click', () => {
    Sound.click();
    hideOverlay('menu');
    if (G) newGame(G.mode);
  });
  $('menuHome').addEventListener('click', () => { Sound.click(); goHome(); });

  btnSound.addEventListener('click', () => {
    Sound.on = !Sound.on;
    btnSound.classList.toggle('is-muted', !Sound.on);
    if (Sound.on) { Sound.ensure(); Sound.click(); }
    try { localStorage.setItem('zahr.sound', Sound.on ? '1' : '0'); } catch (e) {}
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      if (G && !G.over && G.phase === 'roll' && current().type === 'human') {
        e.preventDefault();
        roll();
      }
    }
  });

  // sound preference
  try {
    const pref = localStorage.getItem('zahr.sound');
    if (pref === '0') { Sound.on = false; btnSound.classList.add('is-muted'); }
  } catch (e) {}

  // boot
  updateRecordLine();
  refreshResume();
  renderDice(5);

  // expose a tiny hook for automated checks
  window.ZAHR = {
    state: () => G,
    start: startMode,
    roll: () => roll(),
    play: (ti) => onTokenClick(G.turn, ti),
    home: goHome,
    win: win,
    tokenPos: tokenPos
  };
})();
