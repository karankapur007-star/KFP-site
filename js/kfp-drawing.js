// KFP interactive drawing: one tool for the whole range.
// Product data (sizes, standards) is written into the page by the builder from checked sources.
{
  const cfg = JSON.parse(document.getElementById('bolt-data').textContent);
  const P = cfg.products;
  const st = Object.assign({}, cfg.start);
  const $ = (q) => document.querySelector(q);
  const svg = $('#dwg');
  const NS = 'http://www.w3.org/2000/svg';
  const f = (n) => (Math.round(n * 10) / 10).toString();
  const base = () => P[st.product];
  // inch mode: the product's inch block (its own standards, sizes, grades) replaces the metric one
  const prod = () => { const p = base(); return st.unit === 'in' && p.inch ? Object.assign({}, p, p.inch, {isInch: true}) : p; };
  const pk = (v) => v != null && typeof v === 'object' && !Array.isArray(v) ? (st.std in v ? v[st.std] : Object.values(v)[0]) : v;
  // inches as a fraction where the figure is one (9/16, 1-1/8), else three decimals (0.445)
  const fmtIn = (x) => { for (const den of [1, 2, 4, 8, 16, 32, 64]) { const n = Math.round(x * den); if (Math.abs(x - n / den) < 0.0012) { const w = Math.floor(n / den), r = n - w * den; if (!r) return String(w); let a = r, b = den; while (a % 2 === 0 && b % 2 === 0) { a /= 2; b /= 2; } return (w ? w + '-' : '') + a + '/' + b; } } return x.toFixed(3).replace(/^0\./, '0.'); };
  const isIn = () => !!prod().isInch;
  const u = (mm) => isIn() ? fmtIn(mm / 25.4) : f(mm);
  const lenTxt = (v) => isIn() ? fmtIn(v) + '″' : v + ' mm';
  const grades = () => { const g = prod().grades; return Array.isArray(g) ? g : (g[st.std] || Object.values(g)[0]); };
  const variant = () => { const p = prod(); return p.variants ? (p.variants.find(v => v.id === st.variant) || p.variants[0]) : null; };
  const stds = () => (variant() || prod()).std;
  const stdName = () => stds()[st.std] || Object.values(stds())[0];
  const sz = () => prod().sizes[st.size];
  const bFor = (d, L) => { if (!d.b) return null; const [b1, b2] = prod().bBands || [125, 200]; return L <= b1 ? d.b[0] : L <= b2 ? (d.b[1] ?? null) : (d.b[2] ?? null); };
  const COARSE = {5: .8, 6: 1, 8: 1.25, 10: 1.5, 12: 1.75, 14: 2, 16: 2, 18: 2.5, 20: 2.5, 22: 2.5, 24: 3};
  let narrow = false, W = 1000, xMax = 1000;

  function el(tag, attrs, parent, text) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    (parent || svg).appendChild(e);
    return e;
  }
  const fs = () => narrow ? 24 : 17;
  const halfW = (label) => label.length * fs() * .31 + 3;
  const clampX = (x, label) => Math.min(xMax - halfW(label), Math.max(halfW(label), x));
  function dimH(x1, x2, y, yFrom1, yFrom2, label, below, cls) {
    el('line', {x1, y1: yFrom1, x2: x1, y2: y + (below ? 6 : -6), class: 'ext'});
    el('line', {x1: x2, y1: yFrom2, x2, y2: y + (below ? 6 : -6), class: 'ext'});
    el('line', {x1, y1: y, x2, y2: y, class: 'dim', 'marker-start': 'url(#ar)', 'marker-end': 'url(#ar)'});
    el('text', {x: clampX((x1 + x2) / 2, label), y: below ? y + fs() + 5 : y - 8, 'text-anchor': 'middle', class: cls || ''}, null, label);
  }
  function dimV(x, y1, y2, xFrom, label, ly) {
    el('line', {x1: xFrom, y1, x2: x + 6, y2: y1, class: 'ext'});
    el('line', {x1: xFrom, y1: y2, x2: x + 6, y2, class: 'ext'});
    el('line', {x1: x, y1, x2: x, y2, class: 'dim', 'marker-start': 'url(#ar)', 'marker-end': 'url(#ar)'});
    el('text', {x: clampX(x, label), y: ly != null ? ly : y1 - 12, 'text-anchor': 'middle'}, null, label);
  }
  function hexagon(cx, cy, s, cls) { // vertical flats, corners top and bottom
    const R = s / Math.sqrt(3), pts = [];
    for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (30 + 60 * i); pts.push(`${cx + R * Math.cos(a)},${cy + R * Math.sin(a)}`); }
    return el('polygon', {points: pts.join(' '), class: cls || 'part'});
  }

  // the part's numbers for the current choice; the custom sketch takes them from the inputs
  function part() {
    const p = prod(), m = p.isInch ? 0 : +st.size.slice(1);
    if (p.custom) {
      const g = (id, def) => { const v = parseFloat($(id).value); return v > 0 ? v : def; };
      const head = $('#c-head').value;
      const hw = g('#c-hw', m * 1.6), hk = g('#c-hk', m * .65);
      const d = {p: COARSE[m], k: head === 'none' ? 0 : hk, s: head === 'hex' ? hw : 0, dk: hw};
      return {p, m, d, head, b: g('#c-b', 0) || null, full: false, bm: 0, inclHead: head === 'csk', angle: 90, sh: g('#c-sh', 0)};
    }
    const raw = sz(), v = variant(), inch = !!p.isInch, d = {};
    for (const k in raw) d[k] = pk(raw[k]);
    let mm = m;
    if (inch) {
      mm = raw.dia * 25.4;
      for (const k of ['s', 'k', 'dc', 'c', 'dk', 'v', 'f', 'bm', 'dp', 'z']) if (typeof d[k] === 'number') d[k] *= 25.4;
      d.tpi = pk(raw.tpi); d.p = 25.4 / d.tpi;
      d.b = Array.isArray(d.b) ? d.b.map(x => x == null ? null : x * 25.4) : null;
    }
    if (raw.tbd) { // made to order: a placeholder outline only, no figures
      Object.assign(d, {s: mm * 1.5, k: mm * .85, dc: mm * 2.1, c: mm * .12, dk: mm * 1.6});
    }
    const differs = !inch && typeof raw.s === 'object' && raw.s.iso !== raw.s.din;
    return {p, m: mm, d, raw, inch, tbd: !!raw.tbd, differs, head: p.head, b: null, full: v ? !!v.full : !!p.full, bm: v && v.bmT ? (v.bmT[st.size] || 0) : v && v.bm ? mm * v.bm : (d.bm || 0), equal: !!p.equal, inclHead: !!p.inclHead, angle: d.angle || p.angle || 90, sh: p.fit && d.ds ? d.ds : 0};
  }

  function drawOnce(o) {
    const T = part(), {p, m, d, head} = T, L = T.inch ? st.len * 25.4 : st.len;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    const cw = svg.clientWidth;
    narrow = cw > 0 && cw < 640;
    svg.classList.toggle('narrow', narrow);
    // wide screens: one drawing unit is one screen pixel, so text stays the same size at any width
    W = narrow ? 600 : Math.round(Math.min(1200, Math.max(640, cw || 1000)));
    const endView0 = head !== 'none' && !T.tbd;
    // phones: the end view sits beside the side view, not under it, so the drawing stays short
    const sideW = narrow ? (endView0 ? 330 : 540) : W - 340, x0 = narrow ? 24 : 60;
    const s = d.s || 0;
    // end view labels on phones; the side view's labels stop short of them
    const evLabs = [s && head !== 'carriage' ? 's ' + u(s) : '', head !== 'hex' ? (head === 'flange' || head === 'square' ? 'dc ' + u(d.dc) : 'dk ' + u(d.dk)) : ''];
    const evHalf = Math.max(42 + 14, ...evLabs.map(t => t ? halfW(t) + 4 : 0));
    const exN = W - evHalf;
    xMax = narrow && endView0 ? exN - evHalf - 6 : W;
    const headDia = {hex: s * 1.1547, flange: Math.max(d.dc || 0, s * 1.1547), socket: d.dk, csk: d.dk, carriage: d.dk, button: d.dk, plow: d.dk, square: Math.max(d.dc || 0, s), none: 0}[head];
    const headLen = head === 'none' ? 0 : d.k;
    // thread length for this length; inch tables step at 6″ (bolts) or 10″ and 16″ (studs)
    const sp1 = (p.bSplit || 6) * 25.4 + .01, sp2 = 16 * 25.4 + .01;
    const bLen = T.inch ? (d.b ? (d.b[L <= sp1 ? 0 : (d.b.length > 2 && L > sp2 ? 2 : 1)] ?? null) : null) : bFor(d, L);
    if (T.equal) T.bm = bLen || 0; // studs with the same thread on both ends
    const shank = T.inclHead ? Math.max(L - headLen, 1) : p.overall ? Math.max(L - T.bm, 1) : L;
    const total = headLen + T.bm + shank;
    const maxDia = Math.max(headDia, m, T.sh);
    // the drawn length grows with the slider (by the square root, so short parts stay readable);
    // within one drawing, lengths and diameters keep the same scale
    const lMax = +$('#len').max || 330, Lmax = T.inch ? lMax * 25.4 : lMax;
    const totalMax = Math.max(total, headLen + T.bm + (T.inclHead ? Math.max(Lmax - headLen, 1) : p.overall ? Math.max(Lmax - T.bm, 1) : Lmax));
    const sc = Math.min(o.fit ? sideW / total : sideW * Math.sqrt(total / totalMax) / total, (narrow ? 100 : T.inclHead ? 80 : 100) / maxDia);
    const hy = Math.max(maxDia * sc, 40);
    const twoBelow = head === 'flange' || head === 'square' || head === 'carriage' || head === 'none' || T.inclHead;
    // wide screens try the head dimension (c, f or k) on the same row as b; a second row only if they would meet
    const one = !narrow && !o.two && head !== 'none';
    const y2off = one ? 0 : (narrow ? 46 : 32);
    const extra = twoBelow ? y2off : 0;
    const endView = head !== 'none' && !T.tbd;
    // a short head next to a short part: lift the k dimension onto its own row so it can't run into L
    const xk0 = x0 + headLen * sc, xs0 = xk0 + T.bm * sc, xe0 = xs0 + shank * sc;
    const tw = t => t.length * fs() * 0.62;
    const kLab = T.tbd ? 'head to order' : 'k ' + u(d.k), lLab = 'L ' + u(L);
    const up = headLen && !T.inclHead && Math.abs(clampX((xs0 + xe0) / 2, lLab) - clampX((x0 + xk0) / 2, kLab)) < (tw(kLab) + tw(lLab)) / 2 + 10 ? 44 : 0;
    // the thread size label sits just above the thread end; if it would run into the length label, it moves up a row
    const fam = (st.std || '').toUpperCase();
    const thLab = T.inch ? (fam === 'BSW' || fam === 'BSF' ? `${st.size} ${fam}` : `${st.size}-${d.tpi} ${fam}`) : `M${m}×${d.p}`;
    const hit = !!o.lift, thLift = hit ? fs() + 12 : 0;
    const cy = (narrow ? 74 : 66) + up + thLift + hy / 2;
    // wide screens: the end view never drops below a set size, so it stays larger than the side view's head
    const eR = endView ? (narrow ? 42 : Math.max(44, Math.min(headDia * sc, 100) / 2)) : 0;
    const ecy = narrow ? Math.max(cy, 118) : Math.max(cy, eR + (head === 'hex' ? 22 : 58));
    const H = Math.round(Math.max(cy + hy / 2 + extra + (narrow ? 84 : 92), endView ? ecy + eR + (narrow ? 80 : 94) : 0));
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const defs = el('defs', {});
    const mk = el('marker', {id: 'ar', viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 8, markerHeight: 8, orient: 'auto-start-reverse'}, defs);
    el('path', {d: 'M0,1 L10,5 L0,9 z', fill: '#1A4FA0'}, mk);

    const r = (m / 2) * sc, rm = ((m - 1.2268 * d.p) / 2) * sc, ch = Math.min(d.p * sc, r * .6);
    const xh = x0, xk = x0 + headLen * sc, xs = xk + T.bm * sc, xe = xs + shank * sc;
    const top = cy - maxDia * sc / 2, bot = cy + maxDia * sc / 2;
    el('line', {x1: xh - 18, y1: cy, x2: xe + 18, y2: cy, class: 'axis'});

    // head, side view
    const H2 = headDia * sc / 2;
    if (head === 'hex' || head === 'flange') {
      const e = s * 1.1547 * sc, kh = (head === 'flange' ? d.k - d.c : d.k) * sc;
      const hc = T.tbd ? 'hidden' : 'part';
      el('rect', {x: xh, y: cy - e / 2, width: kh, height: e, class: hc});
      if (!T.tbd) el('line', {x1: xh, y1: cy - e / 4, x2: xh + kh, y2: cy - e / 4, class: 'thread'});
      if (!T.tbd) el('line', {x1: xh, y1: cy + e / 4, x2: xh + kh, y2: cy + e / 4, class: 'thread'});
      if (head === 'flange') el('rect', {x: xh + kh, y: cy - d.dc * sc / 2, width: d.c * sc, height: d.dc * sc, class: hc});
    } else if (head === 'socket') {
      el('rect', {x: xh, y: cy - H2, width: d.k * sc, height: 2 * H2, class: 'part'});
    } else if (head === 'csk') {
      const cone = Math.min(d.k, (d.dk - m) / 2 / Math.tan(T.angle / 2 * Math.PI / 180));
      const rim = (d.k - cone) * sc;
      el('path', {d: `M${xh},${cy - H2} L${xh + rim},${cy - H2} L${xk},${cy - r} L${xk},${cy + r} L${xh + rim},${cy + H2} L${xh},${cy + H2} Z`, class: 'part'});
    } else if (head === 'carriage' || head === 'button') {
      el('path', {d: `M${xk},${cy - H2} A${d.k * sc},${H2} 0 0 0 ${xk},${cy + H2} Z`, class: 'part'});
    } else if (head === 'square') {
      const kh = (d.k - d.c) * sc;
      el('rect', {x: xh, y: cy - s * sc / 2, width: kh, height: s * sc, class: 'part'});
      el('rect', {x: xh + kh, y: cy - d.dc * sc / 2, width: d.c * sc, height: d.dc * sc, class: 'part'});
    } else if (head === 'plow') { // countersunk head running into a square neck; the cone is drawn, not dimensioned
      const vh = d.v * sc / 2, kc = Math.min(d.k * .6, (d.dk - d.v) / 2) * sc;
      el('path', {d: `M${xh},${cy - H2} L${xh + kc},${cy - vh} L${xk},${cy - vh} L${xk},${cy + vh} L${xh + kc},${cy + vh} L${xh},${cy + H2} Z`, class: 'part'});
      el('line', {x1: xh + kc, y1: cy - vh, x2: xh + kc, y2: cy + vh, class: 'thread'});
    }
    // metal end (studs)
    if (T.bm) {
      el('path', {d: `M${xh + ch},${cy - r} L${xs},${cy - r} L${xs},${cy + r} L${xh + ch},${cy + r} L${xh},${cy + r - ch} L${xh},${cy - r + ch} Z`, class: 'part'});
      el('line', {x1: xh + ch * .4, y1: cy - rm, x2: xs, y2: cy - rm, class: 'thread'});
      el('line', {x1: xh + ch * .4, y1: cy + rm, x2: xs, y2: cy + rm, class: 'thread'});
    }
    // shank, with a shoulder on custom parts if given
    const rsh = T.sh ? T.sh / 2 * sc : r;
    const dog = p.dog && d.dp ? d.z * sc : 0, xd = xe - dog;
    if (dog) {
      el('path', {d: `M${xs},${cy - r} L${xd},${cy - r} L${xd},${cy + r} L${xs},${cy + r} Z`, class: 'part'});
      el('rect', {x: xd, y: cy - d.dp * sc / 2, width: dog, height: d.dp * sc, class: 'part'});
    } else el('path', {d: `M${xs},${cy - r} L${xe - ch},${cy - r} L${xe},${cy - r + ch} L${xe},${cy + r - ch} L${xe - ch},${cy + r} L${xs},${cy + r} Z`, class: 'part'});
    let b = T.full ? shank : (T.b || bLen);
    const knownB = b != null;
    if (!knownB) b = shank;
    const runsToHead = !T.full && !T.bm && knownB && shank <= b + 2 * d.p;
    if (runsToHead || b > shank) b = shank;
    const xt = xe - b * sc;
    if (T.sh && xt > xs + 4) {
      el('rect', {x: xs, y: cy - rsh, width: xt - xs, height: 2 * rsh, class: 'part'});
    }
    el('line', {x1: Math.max(xt, xs), y1: cy - rm, x2: dog ? xd : xe - ch * .4, y2: cy - rm, class: 'thread'});
    el('line', {x1: Math.max(xt, xs), y1: cy + rm, x2: dog ? xd : xe - ch * .4, y2: cy + rm, class: 'thread'});
    if (xt > xs + 1) el('line', {x1: xt, y1: cy - Math.max(r, rsh), x2: xt, y2: cy + Math.max(r, rsh), class: 'part'});
    if (T.bm) el('line', {x1: xs, y1: cy - r, x2: xs, y2: cy + r, class: 'part'});
    if (head === 'carriage') { const v = d.v * sc, fn = d.f * sc; el('rect', {x: xk, y: cy - v / 2, width: fn, height: v, class: 'part'}); }

    // dimensions
    const yTop = top - 36;
    if (headLen && !T.inclHead && !T.tbd) dimH(xh, xk, yTop - up, top - 4, top - 4, kLab);
    if (T.tbd) el('text', {x: clampX((xh + xk) / 2, kLab), y: yTop - up - 8, 'text-anchor': 'middle'}, null, kLab);
    if (T.bm) dimH(xh, xs, yTop, cy - r - 4, cy - r - 4, (T.equal ? 'b ' : 'bm ') + u(T.bm));
    if (head === 'none') {
      if (!p.overall) dimH(xs, xe, yTop, cy - r - 4, cy - r - 4, (p.lSym || 'L') + ' ' + u(L));
      dimH(xh, xe, bot + 36 + (narrow ? 46 : 32), cy + r + 4, cy + r + 4, p.overall ? 'L ' + u(L) : 'overall ' + u(L + T.bm), true);
    } else if (T.inclHead) {
      dimH(xh, xe, yTop, top - 4, cy - r - 4, 'L ' + u(L));
      dimH(xh, xk, bot + 36 + y2off, bot + 4, cy + r + 4, (p.kSym || 'k') + ' ' + u(d.k), true);
    } else dimH(xs, xe, yTop, cy - r - 4, cy - r - 4, lLab);
    const yBot = bot + 36;
    if (one) {
      const s1 = xt > xs + 1 ? xt : (!T.bm && (!T.inclHead || !knownB)) ? xs : null;
      const e2 = T.inclHead ? xk : (head === 'flange' || head === 'square') && !T.tbd && !p.cHide ? xk : head === 'carriage' ? xk + d.f * sc : null;
      if (s1 != null && e2 != null && e2 > s1 - 14) o.needTwo = true;
    }
    if (xt > xs + 1) dimH(xt, xe, yBot, cy + r + 4, cy + r + 4, 'b ' + (d.brange && !T.b ? d.brange : u(b)), true);
    else if (!T.bm && (!T.inclHead || !knownB)) dimH(xs, xe, yBot, cy + r + 4, cy + r + 4, knownB ? (narrow ? 'full thread' : 'threaded to the head') : 'thread to drawing', true);
    if ((head === 'flange' || head === 'square') && !T.tbd && !p.cHide) dimH(xk - d.c * sc, xk, yBot + y2off, cy + d.dc * sc / 2 + 4, cy + d.dc * sc / 2 + 4, 'c ' + u(d.c), true);
    if (head === 'carriage') dimH(xk, xk + d.f * sc, yBot + y2off, cy + d.v * sc / 2 + 4, cy + d.v * sc / 2 + 4, 'f ' + u(d.f), true);
    dimV(xe + 30, cy - r, cy + r, xe + 4, thLab, hit ? yTop - 8 - up - thLift : null);
    svg.lastChild.classList.add('th');
    if (T.sh && xt > xs + 4) { const sl = p.fit ? 'ds ' + u(T.sh) : 'Ø' + u(T.sh) + (narrow ? '' : ' shoulder'); el('text', {x: clampX((xs + xt) / 2, sl), y: cy + Math.max(rsh, r) + fs(), 'text-anchor': 'middle'}, null, sl); }

    // end view
    if (endView) {
      const n0 = svg.childNodes.length;
      const ex = narrow ? exN : W - 100;
      const k2 = 2 * eR / headDia;
      const R = headDia * k2 / 2;
      if (['flange', 'socket', 'csk', 'carriage', 'button', 'plow', 'square'].includes(head)) el('circle', {cx: ex, cy: ecy, r: R, class: 'part'});
      if (head === 'hex' || head === 'flange' || ((head === 'socket' || head === 'csk' || head === 'button') && s)) hexagon(ex, ecy, s * k2);
      if (head === 'square') { const q = s * k2; el('rect', {x: ex - q / 2, y: ecy - q / 2, width: q, height: q, class: 'part'}); }
      if (head === 'carriage' || head === 'plow') { const v = d.v * k2; el('rect', {x: ex - v / 2, y: ecy - v / 2, width: v, height: v, class: 'hidden'}); }
      if (head === 'hex' || head === 'flange') el('circle', {cx: ex, cy: ecy, r: Math.min(m * k2 / 2, s * k2 * .3), class: 'hidden'});
      el('line', {x1: ex - R - 10, y1: ecy, x2: ex + R + 10, y2: ecy, class: 'axis'});
      el('line', {x1: ex, y1: ecy - R - 10, x2: ex, y2: ecy + R + 10, class: 'axis'});
      const sy = ecy + R + 36;
      if (s && head !== 'carriage') {
        const sw = s * k2, differs = T.differs;
        el('line', {x1: ex - sw / 2, y1: ecy, x2: ex - sw / 2, y2: sy + 6, class: 'ext'});
        el('line', {x1: ex + sw / 2, y1: ecy, x2: ex + sw / 2, y2: sy + 6, class: 'ext'});
        el('line', {x1: ex - sw / 2, y1: sy, x2: ex + sw / 2, y2: sy, class: 'dim', 'marker-start': 'url(#ar)', 'marker-end': 'url(#ar)'});
        el('text', {x: ex, y: sy + fs() + 5, 'text-anchor': 'middle', class: differs ? 'rev' : ''}, null, (!narrow && (head === 'socket' || head === 'csk' || head === 'button') ? 'socket s ' : 's ') + u(s));
        if (differs) { const tx = ex + sw / 2 + 14, ty = sy + 4; el('path', {d: `M${tx},${ty - 13} L${tx + 8},${ty + 1} L${tx - 8},${ty + 1} Z`, class: 'revtri'}); }
      }
      if (head !== 'hex') {
        const lab = head === 'flange' || head === 'square' ? 'dc ' + u(d.dc) : 'dk ' + u(d.dk);
        const dy = ecy - R - 30, w2 = headDia * k2;
        el('line', {x1: ex - w2 / 2, y1: ecy, x2: ex - w2 / 2, y2: dy - 6, class: 'ext'});
        el('line', {x1: ex + w2 / 2, y1: ecy, x2: ex + w2 / 2, y2: dy - 6, class: 'ext'});
        el('line', {x1: ex - w2 / 2, y1: dy, x2: ex + w2 / 2, y2: dy, class: 'dim', 'marker-start': 'url(#ar)', 'marker-end': 'url(#ar)'});
        el('text', {x: ex, y: dy - 8, 'text-anchor': 'middle'}, null, lab);
      }
      if (!narrow) el('text', {x: ex, y: H - 14, 'text-anchor': 'middle', class: 'cap'}, null, 2 * eR > headDia * sc * 1.15 ? 'End view, enlarged' : 'End view');
      const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'ev');
      g.append(...Array.from(svg.childNodes).slice(n0)); svg.appendChild(g);
    }
    if (!narrow) el('text', {x: x0, y: H - 14, class: 'cap'}, null, p.custom ? 'Sketch for enquiry, not to any standard. All sizes in mm.' : `Side view, drawn to scale. ${T.tbd ? 'Head made to order' : stdName()}, all sizes in ${T.inch ? 'inches' : 'mm'}.`);

    // title block
    const note = $('#tb-note');
    if (p.custom) {
      const hn = $('#c-head').selectedOptions[0].textContent;
      $('#desig').textContent = `${hn}  M${m} × ${L}  ${st.grade}`;
      note.textContent = 'Sketch for enquiry only. Your part is made to your own drawing, which we confirm before quoting.';
    } else {
      const fam2 = (st.std || '').toUpperCase(), lin = fmtIn(st.len);
      const dz = T.inch ? (fam2 === 'BSW' || fam2 === 'BSF' ? `${st.size}″ ${fam2} × ${lin}″` : `${st.size}″-${d.tpi} ${fam2} × ${lin}″`) : `M${m} × ${L}`;
      const item = (pk(p.itemName) || p.name) + (T.inch && variant() && variant().full ? ', full thread' : '');
      $('#desig').textContent = T.tbd ? `${item}  ${dz}  ${st.grade}, head to order` : T.inch ? `${dz} ${item}, ${stdName()}, ${st.grade}` : `${stdName()}  ${dz}  ${st.grade}`;
      const differs = T.differs;
      const fullV = p.variants && p.variants.find(x => x.full);
      const lim = d.lmax && d.lmax[st.std] != null ? d.lmax[st.std] : (d.lmax && typeof d.lmax === 'number' ? d.lmax : null);
      if (T.tbd) note.textContent = p.tbdNote ? p.tbdNote.replace('{size}', T.inch ? st.size + '″' : st.size) : 'Made to order. The head size is confirmed with your order.';
      else if (runsToHead && fullV) note.textContent = `At ${lenTxt(st.len)} the thread runs to the head, so this length is normally ordered as ${fullV.std[st.std] || Object.values(fullV.std)[0]}.`;
      else if (!T.inch && lim && L > lim) note.textContent = `${stdName()} lists M${m} up to ${lim} mm. At ${L} mm the part is made to your drawing.`;
      else if (differs) note.innerHTML = `<b>Across flats differs at M${m}:</b> ISO ${T.raw.s.iso} mm, DIN ${T.raw.s.din} mm. Spanner sizes are not interchangeable.`;
      else if (!knownB) note.textContent = 'Thread length for this size is set to your drawing.';
      else note.textContent = p.noteText || '';
    }
    const what = p.custom ? `a custom part (sketch: ${$('#c-head').selectedOptions[0].textContent}, M${m} x ${L} mm, grade ${st.grade}). I will send the drawing.` : `${T.tbd ? '' : p.name.replace(/, (DIN|ISO) \d+$/, '') + ': '}${$('#desig').textContent.replace(/\s+/g, ' ')}.`;
    $('#wa').href = 'https://wa.me/918860652022?text=' + encodeURIComponent(`Hello Kapur Fasteners, please quote for ${what} Quantity: `);
    document.querySelectorAll('.tbl tbody tr').forEach(tr => tr.classList.toggle('on', tr.dataset.size === st.size && (tr.closest('table').dataset.product || cfg.page) === st.product && (tr.closest('table').dataset.unit || 'mm') === st.unit));
    const other = $('#other');
    if (other) {
      const onPage = (cfg.pageProducts || [cfg.page]).includes(st.product);
      if (!onPage && p.url) { other.hidden = false; other.innerHTML = ''; const a = document.createElement('a'); a.href = p.url; a.textContent = `${p.name} page`; other.append('Full size table: ', a); }
      else other.hidden = true;
    }
  }

  // labels must not touch: if they do, draw the part to fill the width, then move the thread label up a row
  function clash() {
    const vb = svg.viewBox.baseVal, ev = svg.querySelector('g.ev'), E = ev && ev.getBBox();
    const ts = [...svg.querySelectorAll('text')].map(t => ({t, b: t.getBBox(), inEv: ev && ev.contains(t)}));
    const ov = (A, B) => A.x < B.x + B.width - 1 && B.x < A.x + A.width - 1 && A.y < B.y + B.height - 1 && B.y < A.y + A.height - 1;
    for (let i = 0; i < ts.length; i++) {
      const A = ts[i].b;
      if (A.x < -1 || A.y < -1 || A.x + A.width > vb.width + 1 || A.y + A.height > vb.height + 1) return true;
      if (E && !ts[i].inEv && ov(A, E)) return true;
      for (let j = i + 1; j < ts.length; j++) if (ov(A, ts[j].b)) return true;
    }
    return false;
  }
  function draw() {
    const o = {}; drawOnce(o);
    if (!svg.getBBox) return;
    if (o.needTwo || clash()) { drawOnce({two: true}); if (clash()) { drawOnce({two: true, fit: true}); if (clash()) drawOnce({two: true, fit: true, lift: true}); } }
  }

  function build() {
    if (st.unit === 'in' && !base().inch) { st.unit = 'mm'; st.len = Math.round(st.len * 25.4 / 5) * 5; }
    const p = prod();
    const vt = $('#variants'); vt.innerHTML = '';
    $('#ctl-variant').hidden = !p.variants;
    $('#l-type').textContent = p.variantLabel || 'Type';
    (p.variants || []).forEach(v => { const b = document.createElement('button'); b.type = 'button'; b.textContent = v.label; b.dataset.variant = v.id; b.addEventListener('click', () => { st.variant = v.id; sync(); }); vt.append(b); });
    if (p.variants && !p.variants.some(v => v.id === st.variant)) st.variant = p.variants[0].id;
    const cu = $('#ctl-unit'); if (cu) cu.hidden = !base().inch;
    const sk = Object.keys(stds());
    if (!sk.includes(st.std)) st.std = sk[0];
    const seg = $('#std-seg'); seg.innerHTML = '';
    sk.forEach(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.std = k; b.textContent = (p.stdLabels && p.stdLabels[k]) || stds()[k]; b.addEventListener('click', () => { st.std = k; sync(); }); seg.append(b); });
    $('#l-std').textContent = p.isInch ? 'Thread series' : 'Standard';
    $('#l-grade').textContent = p.isInch ? 'Grade' : 'Property class';
    $('#ctl-std').hidden = !!p.custom;
    $('#custom').hidden = !p.custom;
    const sb = $('#sizes'); sb.innerHTML = '';
    (p.sizeOrder || Object.keys(p.sizes)).forEach(k => { const d = p.sizes[k]; const b = document.createElement('button'); b.type = 'button'; b.textContent = p.isInch ? k + '″' : k; b.dataset.size = k; if (!p.isInch && typeof d.s === 'object' && d.s.iso !== d.s.din) b.className = 'diff'; if (d.tbd) { b.className = 'tbd'; b.title = 'Made to order'; } b.addEventListener('click', () => { st.size = k; sync(); }); sb.append(b); });
    if (!p.sizes[st.size]) { const ks = p.sizeOrder || Object.keys(p.sizes); st.size = ks[Math.floor(ks.length / 2)]; }
    const tb = Object.values(p.sizes).some(d => d.tbd), df = !p.isInch && Object.values(p.sizes).some(d => typeof d.s === 'object' && d.s.iso !== d.s.din);
    const sn = $('#size-note'), hints = [];
    if (df) hints.push('Red line: ISO and DIN heads differ.');
    if (tb) hints.push('Dashed: made to order.');
    sn.textContent = hints.join(' '); sn.hidden = !hints.length;
    sync();
  }

  function sync() {
    const p = prod(), lr = $('#len'), d = sz(), inch = !!p.isInch;
    const dia = inch ? d.dia : +st.size.slice(1), step = inch ? .25 : 5;
    let mn = (d && d.lmin) || Math.max(inch ? .5 : 10, Math.ceil(dia * 2.5 / step) * step);
    if (p.inclHead) mn = Math.max(mn, Math.ceil(((pk(d.k) || 0) + dia) / step) * step);
    if (p.overall && d.b) { const b0 = pk(d.b)[0] || 0, e0 = p.equal ? b0 : (d.bm || 0); mn = Math.max(mn, Math.ceil((b0 + e0 + dia / 2) / step) * step); }
    lr.min = mn; lr.max = inch ? (p.maxLen || 12.5) : (p.maxLen || 330); lr.step = step;
    st.len = Math.round(st.len / step) * step;
    if (st.len < mn) st.len = mn;
    if (st.len > +lr.max) st.len = +lr.max;
    $('#len-min').textContent = lenTxt(mn); $('#len-max').textContent = lenTxt(+lr.max);
    showLen();
    const gl = grades(), g = $('#grade');
    if (g.dataset.list !== gl.join('|')) { g.innerHTML = ''; gl.forEach(x => { const o = document.createElement('option'); o.textContent = x; g.append(o); }); g.dataset.list = gl.join('|'); }
    if (!gl.includes(st.grade)) st.grade = gl[0];
    document.querySelectorAll('button[data-unit]').forEach(b => b.setAttribute('aria-pressed', b.dataset.unit === st.unit));
    $('#ctl-std').hidden = !!p.custom || (!!d.tbd && Object.keys(stds()).length === 1);
    const v = variant();
    $('#len-label').textContent = p.lenLabel || (p.inclHead ? 'Overall length' : 'Length under head');
    $('#grade').value = st.grade;
    document.querySelectorAll('#variants button').forEach(b => b.setAttribute('aria-pressed', b.dataset.variant === st.variant));
    const sk = Object.keys(stds());
    document.querySelectorAll('button[data-std]').forEach(b => {
      b.setAttribute('aria-pressed', b.dataset.std === st.std);
      b.textContent = (p.stdLabels && p.stdLabels[b.dataset.std]) || stds()[b.dataset.std] || b.textContent;
    });
    document.querySelectorAll('#sizes button').forEach(b => b.setAttribute('aria-pressed', b.dataset.size === st.size));
    $('#product').value = st.product;
    // the closed "More options" line shows what is chosen inside it
    const sum = [];
    if (!$('#ctl-std').hidden) sum.push((p.stdLabels && p.stdLabels[st.std]) || stdName());
    sum.push(st.grade);
    if (v) sum.push(v.label.replace(/\s*\(.*\)$/, ''));
    $('#more-sum').textContent = sum.join(', ');
    draw();
  }
  function showLen() {
    const lr = $('#len');
    lr.value = st.len; $('#lenout').value = lenTxt(st.len);
    const pct = (st.len - lr.min) / ((lr.max - lr.min) || 1) * 100;
    lr.style.setProperty('--pct', pct.toFixed(1) + '%');
    $('#len-dn').disabled = st.len <= +lr.min; $('#len-up').disabled = st.len >= +lr.max;
  }
  function stepLen(dir) {
    const lr = $('#len'), step = +lr.step;
    st.len = Math.min(+lr.max, Math.max(+lr.min, Math.round((st.len + dir * step) / step) * step));
    showLen(); draw();
  }

  $('#product').addEventListener('change', (e) => { st.product = e.target.value; build(); });
  // switching units keeps roughly the same size and length
  document.querySelectorAll('button[data-unit]').forEach(b => b.addEventListener('click', () => {
    const to = b.dataset.unit; if (to === st.unit || !base().inch) return;
    const dmm = st.unit === 'in' ? (sz().dia * 25.4) : +st.size.slice(1);
    st.len = to === 'in' ? st.len / 25.4 : Math.round(st.len * 25.4 / 5) * 5;
    st.unit = to;
    const ks = prod().sizeOrder || Object.keys(prod().sizes), dOf = k => to === 'in' ? prod().sizes[k].dia * 25.4 : +k.slice(1);
    st.size = ks.reduce((a, k) => Math.abs(dOf(k) - dmm) < Math.abs(dOf(a) - dmm) ? k : a, ks[0]);
    build();
  }));
  $('#len').addEventListener('input', (e) => { st.len = +e.target.value; showLen(); draw(); });
  $('#len-dn').addEventListener('click', () => stepLen(-1));
  $('#len-up').addEventListener('click', () => stepLen(1));
  // wide screens show the extra choices open in the left column; phones fold them into one line
  const more = $('#more'), wide = window.matchMedia('(min-width: 1000px)');
  const setMore = () => { more.open = wide.matches; };
  setMore(); if (wide.addEventListener) wide.addEventListener('change', setMore);
  $('#grade').addEventListener('change', (e) => { st.grade = e.target.value; sync(); });
  document.querySelectorAll('#custom input, #custom select').forEach(i => i.addEventListener('input', draw));
  $('#copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('#desig').textContent.replace(/\s+/g, ' ')); $('#copy').textContent = 'Copied'; }
    catch (err) { $('#copy').textContent = 'Select the text to copy'; }
    setTimeout(() => { $('#copy').textContent = 'Copy designation'; }, 1800);
  });
  const track = (n, q) => { if (typeof gtag === 'function') gtag('event', n, q || {}); };
  const page = location.pathname.replace(/\//g, '') || 'home';
  $('#wa').addEventListener('click', () => track('click_whatsapp', {placement: 'drawing', page, product: st.product}));
  document.querySelectorAll('a[href^="tel:"]').forEach(a => a.addEventListener('click', () => track('click_call', {placement: 'product_page', page})));
  document.querySelectorAll('a[href*="#contact"]').forEach(a => a.addEventListener('click', () => track('click_send_drawing', {page})));
  if (window.ResizeObserver) { let w = 0; new ResizeObserver(() => { const nw = svg.clientWidth; if (Math.abs(nw - w) > 20) { w = nw; draw(); } }).observe(svg); }
  window.__kfp = {st, sync, build, P, prod};
  if (!st.unit) st.unit = 'mm';
  build();
}
