(function () {
  'use strict';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent, text) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  };

  /* ================= NAVEGACIÓN ================= */
  const slides = $$('.slide');
  let cur = -1;
  const onEnter = {}, onLeave = {};

  function go(i) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    if (cur >= 0) {
      slides[cur].classList.remove('active');
      slides[cur].classList.toggle('prev', i > cur);
      (onLeave[cur] || []).forEach(f => f());
    }
    slides.forEach((s, k) => { if (k !== cur) s.classList.remove('prev'); });
    cur = i;
    slides[i].classList.add('active');
    $('#cnt').textContent = (i + 1) + ' / ' + slides.length;
    $('#prog').style.width = ((i + 1) / slides.length * 100) + '%';
    if (location.hash !== '#' + (i + 1)) history.replaceState(null, '', '#' + (i + 1));
    (onEnter[i] || []).forEach(f => f());
  }
  const enter = (slideEl, f) => { const i = slides.indexOf(slideEl); (onEnter[i] = onEnter[i] || []).push(f); };
  const leave = (slideEl, f) => { const i = slides.indexOf(slideEl); (onLeave[i] = onLeave[i] || []).push(f); };

  document.addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); go(cur + 1); }
    else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(cur - 1); }
    else if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(slides.length - 1);
    else if (e.key.toLowerCase() === 'm') $('#menu').classList.toggle('on');
    else if (e.key === 'Escape') $('#menu').classList.remove('on');
  });
  $('#bNext').onclick = () => go(cur + 1);
  $('#bPrev').onclick = () => go(cur - 1);
  $('#bMenu').onclick = () => $('#menu').classList.toggle('on');
  $('#bFull').onclick = () => { if (!document.fullscreenElement) document.documentElement.requestFullscreen(); else document.exitFullscreen(); };
  const mg = $('#menuGrid');
  slides.forEach((s, i) => {
    const a = document.createElement('a'); a.href = '#' + (i + 1);
    a.innerHTML = '<b>' + (i + 1) + '</b>' + (s.dataset.title || '');
    mg.appendChild(a);
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    e.preventDefault(); $('#menu').classList.remove('on');
    go(parseInt(a.getAttribute('href').slice(1), 10) - 1);
  });

  /* ================= MINI COLUMNA (diap. 3) ================= */
  (function () {
    const g = $('#miniSpine'); if (!g) return;
    const add = (n, y0, y1, w, color) => { const h = (y1 - y0) / n; for (let i = 0; i < n; i++) el('rect', { x: 150 - w / 2, y: y0 + i * h + 1, width: w, height: h - 2, rx: 2, fill: color }, g); };
    add(7, 106, 140, 12, '#8fa8d8'); add(12, 140, 266, 15, '#6f87b8'); add(5, 266, 321, 20, '#4fb3ff');
  })();

  /* ================= COLUMNA COMPLETA (diap. 4) ================= */
  (function () {
    const svg = $('#colsvg'); if (!svg) return;
    const xf = t => t < 0.22 ? 150 - 20 * Math.sin(Math.PI * t / 0.22)
      : t < 0.72 ? 150 + 30 * Math.sin(Math.PI * (t - 0.22) / 0.5)
        : 150 - 26 * Math.sin(Math.PI * (t - 0.72) / 0.28);
    const regs = [{ n: 7, c: '#8fa8d8', h: 12, w: 30, name: 'Cervical', lbl: 'C1–C7' }, { n: 12, c: '#6f87b8', h: 15, w: 38, name: 'Dorsal', lbl: 'T1–T12' }, { n: 5, c: '#4fb3ff', h: 22, w: 56, name: 'Lumbar', lbl: 'L1–L5' }];
    const total = regs.reduce((a, r) => a + r.n * (r.h + 4), 0);
    let y = 30, k = 0;
    const y0 = y;
    el('circle', { cx: 130, cy: 10, r: 0, fill: 'none' }, svg);
    regs.forEach((r, ri) => {
      const ys = y;
      for (let i = 0; i < r.n; i++) {
        const t = (y - y0) / total, x = xf(t);
        const gg = el('g', { class: 'rv', style: '--d:' + (k * 0.12).toFixed(2) }, svg);
        el('rect', { x: x - r.w / 2, y, width: r.w, height: r.h, rx: 4, fill: r.c }, gg);
        el('rect', { x: x + r.w / 2 + 2, y: y + r.h * 0.25, width: 12 + ri * 5, height: r.h * 0.5, rx: 3, fill: r.c, opacity: .7 }, gg);
        if (ri === 2) el('text', { x: x - 6, y: y + r.h * 0.68, fill: '#04182e', 'font-size': 11, 'font-weight': 800 }, gg, 'L' + (i + 1));
        y += r.h + 4; k++;
      }
      const ym = (ys + y) / 2;
      el('text', { x: 6, y: ym, fill: r.c, 'font-size': 13, 'font-weight': 700 }, svg, r.name);
      el('text', { x: 6, y: ym + 15, fill: '#9fb3d6', 'font-size': 11 }, svg, r.lbl);
    });
    const xs = xf(1);
    el('path', { d: `M${xs - 30} ${y + 2} L${xs + 26} ${y + 2} L${xs + 52} ${y + 78} L${xs + 34} ${y + 88} Z`, fill: '#ff9a1f' }, svg);
    el('text', { x: xs - 2, y: y + 40, fill: '#3a1d00', 'font-size': 12, 'font-weight': 800 }, svg, 'S1–S5');
    el('text', { x: 6, y: y + 40, fill: '#ff9a1f', 'font-size': 13, 'font-weight': 700 }, svg, 'Sacro');
    el('circle', { cx: xs + 6, cy: y + 18, r: 5, fill: '#ff3b3b', class: 'svgpulse' }, svg);
    el('line', { x1: xs + 10, y1: y + 18, x2: 250, y2: y + 4, stroke: '#ff3b3b' }, svg);
    el('text', { x: 200, y: y - 2, fill: '#ff8a8a', 'font-size': 11 }, svg, 'quiste');
    [0, 1, 2].forEach(i => el('ellipse', { cx: xs + 40 + i * 4, cy: y + 96 + i * 9, rx: 7 - i, ry: 4, fill: '#e9dfc8' }, svg));
    el('text', { x: 6, y: y + 112, fill: '#e9dfc8', 'font-size': 13, 'font-weight': 700 }, svg, 'Cóccix');
    el('text', { x: 140, y: 18, fill: '#9fb3d6', 'font-size': 11, 'text-anchor': 'middle' }, svg, '⟵ adelante · DE PERFIL · atrás ⟶');
    svg.setAttribute('viewBox', `0 0 280 ${y + 130}`);
  })();

  /* ================= PLEXOS (diap. 10) ================= */
  (function () {
    const svg = $('#plexo'); if (!svg) return;
    const roots = ['L1', 'L2', 'L3', 'L4', 'L5', 'S1', 'S2', 'S3', 'S4', 'S5'];
    const ry = i => 34 + i * 52;
    const nerves = [
      { n: 'Ingle (iliohipogástrico, ilioinguinal, genitofemoral)', r: ['L1', 'L2'], f: 'Piel de la ingle y parte de los genitales', c: '#4fb3ff' },
      { n: 'Femoral', r: ['L2', 'L3', 'L4'], f: 'Estira la rodilla; piel de adelante del muslo', c: '#4fb3ff' },
      { n: 'Obturador', r: ['L2', 'L3', 'L4'], f: 'Junta las piernas; piel de adentro del muslo', c: '#4fb3ff' },
      { n: 'Glúteo superior', r: ['L4', 'L5', 'S1'], f: 'Glúteo medio: pelvis firme al caminar', c: '#ff9a1f' },
      { n: 'Glúteo inferior', r: ['L5', 'S1', 'S2'], f: 'Glúteo mayor: levantarse, subir escaleras', c: '#ff9a1f' },
      { n: 'CIÁTICO (→ tibial + peroneo)', r: ['L4', 'L5', 'S1', 'S2', 'S3'], f: 'Atrás del muslo y TODO debajo de la rodilla', c: '#ffd23f' },
      { n: 'Cutáneo femoral posterior', r: ['S1', 'S2', 'S3'], f: 'Piel de atrás del muslo y pliegue glúteo', c: '#ff9a1f' },
      { n: 'Pudendo', r: ['S2', 'S3', 'S4'], f: 'Periné, genitales, esfínteres voluntarios', c: '#ff9a1f' },
      { n: 'Esplácnicos pélvicos', r: ['S2', 'S3', 'S4'], f: 'Vejiga, recto y función sexual (automático)', c: '#ff9a1f' },
      { n: 'Anococcígeos / coccígeo', r: ['S4', 'S5'], f: 'Piel alrededor del ano y del cóccix', c: '#ff9a1f' }
    ];
    const ny = i => 34 + i * 52;
    el('text', { x: 70, y: 16, fill: '#9fb3d6', 'font-size': 14, 'text-anchor': 'middle' }, svg, 'RAÍCES');
    el('text', { x: 450, y: 16, fill: '#9fb3d6', 'font-size': 14, 'text-anchor': 'middle' }, svg, 'NERVIOS');
    el('text', { x: 820, y: 16, fill: '#9fb3d6', 'font-size': 14, 'text-anchor': 'middle' }, svg, '¿PARA QUÉ?');
    const lines = el('g', {}, svg);
    nerves.forEach((nv, j) => {
      nv.r.forEach(r => {
        const i = roots.indexOf(r), s2 = r === 'S2';
        el('path', { d: `M110 ${ry(i)} C 230 ${ry(i)}, 250 ${ny(j)}, 330 ${ny(j)}`, stroke: s2 ? '#ff5c8a' : nv.c, 'stroke-width': s2 ? 3.4 : 2, fill: 'none', opacity: s2 ? 1 : .6, class: 'draw', style: '--d:' + (j * 0.5) }, lines);
      });
      const g = el('g', { class: 'rv', style: '--d:' + (j * 0.6 + 2) }, svg);
      el('rect', { x: 330, y: ny(j) - 18, width: 250, height: 36, rx: 10, fill: '#16294a', stroke: nv.c, 'stroke-width': 1.5 }, g);
      el('text', { x: 342, y: ny(j) + 5, fill: '#fff', 'font-size': nv.n.length > 34 ? 11 : 14, 'font-weight': 700 }, g, nv.n);
      el('path', { d: `M580 ${ny(j)} L640 ${ny(j)}`, stroke: '#9fb3d6', 'stroke-dasharray': '3 4' }, g);
      el('text', { x: 646, y: ny(j) + 5, fill: '#dbe6fb', 'font-size': 13 }, g, nv.f);
    });
    roots.forEach((r, i) => {
      const g = el('g', { class: 'pop', style: '--d:' + i * 0.3 }, svg);
      const col = r[0] === 'L' ? '#4fb3ff' : (r === 'S2' ? '#ff5c8a' : '#ff9a1f');
      el('rect', { x: 30, y: ry(i) - 16, width: 80, height: 32, rx: 16, fill: col }, g);
      el('text', { x: 70, y: ry(i) + 6, 'text-anchor': 'middle', fill: '#04182e', 'font-size': 16, 'font-weight': 800 }, g, r);
    });
    el('text', { x: 10, y: 548, fill: '#4fb3ff', 'font-size': 12 }, svg, '■ Plexo lumbar');
    el('text', { x: 120, y: 548, fill: '#ff9a1f', 'font-size': 12 }, svg, '■ Plexo sacro');
    el('text', { x: 230, y: 548, fill: '#ff5c8a', 'font-size': 12 }, svg, '■ Fibras de S2 (raíz del quiste)');
  })();

  /* ================= DERMATOMAS (diap. 13) ================= */
  (function () {
    const svg = $('#derm'); if (!svg) return;
    const C = { L1: '#8fd3ff', L2: '#4fb3ff', L3: '#3d7be0', L4: '#35d49a', L5: '#a3e635', S1: '#ffd23f', S2: '#ff5c8a', S3: '#ff9a1f', 'S4–S5': '#c084fc' };
    const INFO = {
      L1: 'Ingle y parte alta del pubis.', L2: 'Parte alta del muslo, adelante (en diagonal).', L3: 'Parte baja del muslo y la rodilla por dentro.',
      L4: 'Cara interna de la pierna y del tobillo; borde interno del pie.', L5: 'Costado externo de la pierna, dorso del pie y dedo gordo.',
      S1: 'Borde externo y planta del pie, talón y parte de la pantorrilla.',
      S2: 'Franja de la PARTE DE ATRÁS del muslo y la pantorrilla, y el pliegue del glúteo. Es el territorio de la raíz de la que nace tu quiste (lado derecho).',
      S3: 'Glúteo por dentro (cerca de la raya) y periné.', 'S4–S5': 'Alrededor del ano: el centro de la “silla de montar”.'
    };
    const leg = [[0, 120], [110, 120], [104, 200], [96, 300], [92, 330], [88, 440], [92, 470], [100, 505], [30, 505], [34, 470], [30, 440], [18, 330], [12, 300], [4, 200]];
    const FZ = { L1: [[0, 120], [110, 120], [110, 160], [0, 135]], L2: [[0, 135], [110, 160], [110, 215], [0, 200]], L3: [[0, 200], [110, 215], [110, 320], [50, 300], [0, 250]],
      L4: [[50, 300], [110, 320], [110, 510], [70, 510], [62, 460]], L5: [[0, 250], [50, 300], [62, 460], [70, 510], [22, 510], [0, 470]], S1: [[0, 470], [22, 510], [0, 510]] };
    const BZ = { S2: [[35, 120], [80, 120], [76, 330], [66, 420], [56, 420], [44, 330]], S1: [[18, 330], [44, 330], [56, 420], [66, 420], [78, 510], [24, 510], [30, 440]],
      L5: [[4, 240], [40, 240], [44, 330], [18, 330], [12, 300]], L4: [[76, 330], [96, 300], [92, 330], [88, 440], [92, 470], [100, 510], [78, 510], [66, 420]] };
    const pts = (arr, ox, mir) => arr.map(([x, y]) => [mir ? ox + 110 - x : ox + x, y + 10].join(',')).join(' ');
    const defs = el('defs', {}, svg);
    const zones = [];
    function view(ox, title, back) {
      el('text', { x: ox + 125, y: 18, 'text-anchor': 'middle', fill: '#9fb3d6', 'font-size': 14 }, svg, title);
      el('polygon', { points: [[ox + 15, 30], [ox + 235, 30], [ox + 250, 120], [ox + 240, 150], [ox + 10, 150], [ox, 120]].map(p => p.join(',')).join(' '), fill: '#243e6a' }, svg);
      [[ox + 10, false, back ? 'IZQ.' : 'DER.'], [ox + 130, true, back ? 'DER.' : 'IZQ.']].forEach(([lx, mir, side], li) => {
        const id = 'cl' + ox + li;
        const cp = el('clipPath', { id }, defs); el('polygon', { points: pts(leg, lx, mir) }, cp);
        el('polygon', { points: pts(leg, lx, mir), fill: '#243e6a' }, svg);
        const Z = back ? BZ : FZ;
        for (const r in Z) { zones.push(el('polygon', { points: pts(Z[r], lx, mir), fill: C[r], 'clip-path': `url(#${id})`, class: 'z z' + r.replace('–', '') }, svg)); }
        el('text', { x: lx + 55, y: 535, 'text-anchor': 'middle', fill: '#9fb3d6', 'font-size': 12 }, svg, side);
      });
      if (!back) {
        zones.push(el('polygon', { points: `${ox + 4},118 ${ox + 246},118 ${ox + 240},150 ${ox + 10},150`, fill: C.L1, class: 'z zL1' }, svg));
      } else {
        zones.push(el('polygon', { points: `${ox + 12},70 ${ox + 238},70 ${ox + 244},108 ${ox + 6},108`, fill: '#8fd3ff66', class: 'z zL1 zL2 zL3' }, svg));
        zones.push(el('polygon', { points: `${ox + 60},118 ${ox + 105},110 ${ox + 108},150 ${ox + 50},150`, fill: C.S2, class: 'z zS2' }, svg));
        zones.push(el('polygon', { points: `${ox + 190},118 ${ox + 145},110 ${ox + 142},150 ${ox + 200},150`, fill: C.S2, class: 'z zS2' }, svg));
        zones.push(el('polygon', { points: `${ox + 104},92 ${ox + 146},92 ${ox + 142},150 ${ox + 108},150`, fill: C.S3, class: 'z zS3' }, svg));
        zones.push(el('circle', { cx: ox + 125, cy: 136, r: 12, fill: C['S4–S5'], class: 'z zS4S5' }, svg));
        el('line', { x1: ox + 125, y1: 60, x2: ox + 125, y2: 150, stroke: '#0b1424', 'stroke-width': 2 }, svg);
        el('circle', { cx: ox + 125 + (back ? 6 : -6), cy: 82, r: 6, fill: '#ff3b3b', class: 'svgpulse' }, svg);
      }
    }
    view(40, 'DE FRENTE', false);
    view(470, 'DE ESPALDA', true);
    el('text', { x: 400, y: 535, 'text-anchor': 'middle', fill: '#9fb3d6', 'font-size': 11 }, svg, 'Zonas grises: límites que varían entre personas');
    const box = $('#dermBtns'), info = $('#dermInfo');
    const all = document.createElement('button'); all.className = 'dbtn on'; all.textContent = 'Todas'; box.appendChild(all);
    const btns = [all];
    all.onclick = () => { svg.classList.remove('focus'); btns.forEach(b => b.classList.toggle('on', b === all)); info.innerHTML = '<h3>Todas las raíces</h3><p>Cada color es la franja de piel de una raíz.</p>'; };
    Object.keys(C).forEach(r => {
      const b = document.createElement('button'); b.className = 'dbtn'; b.textContent = r; b.style.background = C[r]; b.style.color = '#04182e';
      b.onclick = () => {
        svg.classList.add('focus'); btns.forEach(x => x.classList.toggle('on', x === b));
        zones.forEach(z => z.classList.toggle('hl', z.classList.contains('z' + r.replace('–', ''))));
        info.innerHTML = `<h3 style="color:${C[r]}">${r}</h3><p>${INFO[r]}</p>`;
      };
      box.appendChild(b); btns.push(b);
    });
  })();

  /* ================= VÁLVULA (diap. 17) ================= */
  (function () {
    const svg = $('#valve'); if (!svg) return;
    const drops = $('#drops'), cyst = $('#vcyst'), gauge = $('#vgauge'), flap = $('#flap'), txt = $('#vtext');
    const S = [
      { n: 'Presión: baja', rate: 0.6, scale: 1.0, h: '🛌 Acostada', p: 'La presión del LCR en el sacro es baja. Entra poco líquido al quiste y la pared casi no se estira. Por eso, cuando un quiste da síntomas, suelen <b>aliviar al acostarse</b>.' },
      { n: 'Presión: media ↑', rate: 1.6, scale: 1.07, h: '🧍‍♀️ De pie o sentada', p: 'Al estar vertical, el peso de la columna de líquido aumenta la presión abajo (presión hidrostática). Entra más LCR, la “puerta” se abre hacia adentro y le cuesta volver: el quiste se pone más tenso.' },
      { n: 'Presión: ALTA ⇈', rate: 4.0, scale: 1.15, h: '🤧 Tos, estornudo o pujo', p: 'Hacer fuerza (maniobra de Valsalva) dispara un golpe de presión del LCR. Entra un “chorro” al quiste. Si alguien tiene síntomas, pueden empeorar en ese momento.' }
    ];
    let st = 0, list = [], acc = 0, last = 0, raf = null, scale = 1;
    const pos = t => { const L = 320, d = t * L; return d < 60 ? [120, 160 + d] : (d < 240 ? [120 + (d - 60), 220] : [300 + (d - 240), 220]); };
    function frame(ts) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
      acc += dt * S[st].rate * 3;
      while (acc > 1) { acc--; list.push({ t: 0, e: el('circle', { r: 5, class: 'drop', fill: '#7cc8ff' }, drops) }); }
      list = list.filter(d => {
        d.t += dt * (0.35 + S[st].rate * 0.12);
        if (d.t >= 1) { d.e.remove(); return false; }
        const [x, y] = pos(d.t); d.e.setAttribute('cx', x); d.e.setAttribute('cy', y); d.e.setAttribute('opacity', d.t > .85 ? (1 - d.t) / .15 : 1);
        return true;
      });
      const target = S[st].scale + (st === 2 ? 0.03 * Math.sin(ts / 90) : 0);
      scale += (target - scale) * 0.08;
      cyst.setAttribute('transform', `translate(420 220) scale(${scale.toFixed(3)})`);
      const open = st === 0 ? 0 : st === 1 ? 6 : 12;
      flap.setAttribute('d', `M${290 + open} ${206 - open} L310 222 L${290 + open} ${236 + open}`);
    }
    function set(i) {
      st = i; gauge.textContent = S[i].n;
      $$('.vbtn').forEach(b => b.classList.toggle('on', +b.dataset.v === i));
      txt.innerHTML = `<h3>${S[i].h}</h3><p>${S[i].p}</p>`;
    }
    $$('.vbtn').forEach(b => b.onclick = () => set(+b.dataset.v));
    const sl = svg.closest('.slide');
    enter(sl, () => { set(st); last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); });
    leave(sl, () => { cancelAnimationFrame(raf); raf = null; });
  })();

  /* ================= HOTSPOTS ================= */
  $$('.hs').forEach(h => h.addEventListener('click', () => {
    const sl = h.closest('.slide'), box = $('.hsinfo', sl);
    $$('.hs', sl).forEach(x => x.classList.toggle('sel', x === h));
    box.innerHTML = `<h3>${h.classList.contains('or') ? '🟠 ' : '🔵 '}${h.dataset.t}</h3><p>${h.dataset.x}</p>`;
  }));

  /* ================= VIAJE AXIAL (diap. 21) ================= */
  (function () {
    const r = $('#axR'); if (!r) return;
    const D = [
      ['img/paciente/p5_0.jpeg', 'Corte 22 · Fin del saco', 'Aquí <b>termina el saco dural</b>: la mancha blanca (LCR) se achica. Es el “fondo del saco”.', 104],
      ['img/paciente/p5_1.jpeg', 'Corte 23 · Raíces sueltas', 'Ya no hay saco: se ven las <b>raíces sacras</b> como puntitos, cada una en su vaina. Hay un pequeño foco de líquido a la derecha: <b>posible cuello</b> del quiste.', 112],
      ['img/paciente/p5_2.jpeg', 'Corte 24 · Techo del quiste', 'Aparece el <b>polo superior del quiste</b> (su techo), del lado derecho. En su borde de adentro hay una banda más oscura: probablemente <b>fibras de la raíz</b> en su pared (típico del tipo II).', 118],
      ['img/paciente/p6_0.jpeg', 'Corte 25 · Máximo tamaño', 'El quiste en su <b>diámetro máximo: ≈ 11 mm</b>. Por dentro es parejo, igual al LCR; la pared es fina y <b>sin bultitos</b>.', 128],
      ['img/paciente/p6_1.jpeg', 'Corte 26 · Piso del quiste', '<b>Polo inferior</b>: el quiste se achica. Las otras raíces sacras quedan a su izquierda y <b>no están aplastadas</b>.', 138],
      ['img/paciente/p6_2.jpeg', 'Corte 27 · Ya no hay quiste', 'El quiste desapareció. Se ven las <b>raíces S3–S5</b> con aspecto normal.', 150]
    ];
    const img = $('#axImg'), tx = $('#axTxt'), ln = $('#axLine');
    const show = i => { const d = D[i]; img.src = d[0]; tx.innerHTML = `<h3>${d[1]}</h3><p>${d[2]}</p><p class="sm mut">Recuerda: la derecha de la paciente está a la <b>izquierda</b> de la imagen.</p>`; ln.setAttribute('y1', d[3]); ln.setAttribute('y2', d[3]); r.value = i; };
    r.oninput = () => show(+r.value);
    $('#axPrev').onclick = () => show(Math.max(0, +r.value - 1));
    $('#axNext').onclick = () => show(Math.min(5, +r.value + 1));
    let timer = null;
    $('#axPlay').onclick = () => {
      if (timer) { clearInterval(timer); timer = null; $('#axPlay').textContent = '▶ Reproducir'; return; }
      $('#axPlay').textContent = '⏸ Pausa';
      timer = setInterval(() => show((+r.value + 1) % 6), 1700);
    };
    leave(r.closest('.slide'), () => { if (timer) $('#axPlay').click(); });
    show(0);
  })();

  /* ================= EVOLUCIÓN (diap. 24) ================= */
  (function () {
    const svg = $('#evo'); if (!svg) return;
    const D = [['Sagital alto', 12, 15], ['Sagital ad.-at.', 7, 9], ['Coronal alto', 10, 10], ['Coronal ancho', 11, 13]];
    const base = 200, k = 9;
    for (let v = 0; v <= 20; v += 5) {
      el('line', { x1: 30, x2: 356, y1: base - v * k, y2: base - v * k, stroke: '#ffffff18' }, svg);
      el('text', { x: 4, y: base - v * k + 4, fill: '#9fb3d6', 'font-size': 10 }, svg, v);
    }
    D.forEach((d, i) => {
      const x = 44 + i * 80;
      [[d[1], '#6f87b8', 0], [d[2], '#ff9a1f', 30]].forEach(([v, c, o], j) => {
        el('rect', { x: x + o - 2, y: base - (v + 4) * k, width: 30, height: 8 * k, fill: '#ffffff14', stroke: '#ffffff55', 'stroke-dasharray': '3 3' }, svg);
        const b = el('rect', { x: x + o, y: base, width: 26, height: 0, rx: 4, fill: c }, svg);
        b.dataset.h = v * k;
        el('text', { x: x + o + 13, y: base - v * k - 4, 'text-anchor': 'middle', fill: '#fff', 'font-size': 11, 'font-weight': 700 }, svg, v);
      });
      el('text', { x: x + 28, y: 218, 'text-anchor': 'middle', fill: '#cfe0ff', 'font-size': 10.5 }, svg, d[0]);
    });
    enter(svg.closest('.slide'), () => {
      $$('rect[data-h]', svg).forEach((b, i) => {
        b.setAttribute('height', 0); b.setAttribute('y', base);
        setTimeout(() => { b.style.transition = 'all .9s cubic-bezier(.2,1,.3,1)'; b.setAttribute('height', b.dataset.h); b.setAttribute('y', base - b.dataset.h); }, 300 + i * 120);
      });
    });
  })();

  /* ================= REGLA (diap. 25) ================= */
  (function () {
    const g = $('#ruler'); if (!g) return;
    for (let mm = 0; mm <= 30; mm++) el('line', { x1: mm * 10, x2: mm * 10, y1: 0, y2: mm % 10 === 0 ? -16 : (mm % 5 === 0 ? -11 : -6), stroke: '#9fb3d6', 'stroke-width': mm % 10 === 0 ? 2 : 1 }, g);
    el('text', { x: 100, y: 22, fill: '#9fb3d6', 'font-size': 12, 'text-anchor': 'middle' }, g, '1 cm');
    el('text', { x: 200, y: 22, fill: '#9fb3d6', 'font-size': 12, 'text-anchor': 'middle' }, g, '2 cm');
  })();

  /* ================= 3D (diap. 9) ================= */
  (function () {
    const box = $('#v3d'); if (!box) return;
    const sl = box.closest('.slide');
    let m = null;
    const info = $('#info3d');
    const ROUTES = {
      s2: [['raiz_S2R', 'cutaneoR'], 0xff5c8a],
      pud: [['raiz_S2R', 'pudendoR'], 0xff9a1f],
      cia: [['raiz_S1R', 'ciaticoR', 'tibialR'], 0x00ffd5],
      fem: [['raiz_L3R', 'femoralR'], 0x4fb3ff]
    };
    function init() {
      if (m) return;
      if (!window.THREE || !window.Tarlov3D) { box.insertAdjacentHTML('beforeend', '<p style="padding:2em">No se pudo cargar el 3D (falta la carpeta lib).</p>'); return; }
      try {
        m = new window.Tarlov3D(box, { onPick: i => { if (i) info.innerHTML = `<h3>${i.title}</h3><p>${i.text}</p>`; } });
      } catch (err) { box.insertAdjacentHTML('beforeend', '<p style="padding:2em">Error 3D: ' + err.message + '</p>'); console.error(err); return; }
      m.setLayer('musculos', false); m.setLayer('organos', false);
      m.camera.position.set(26, 6, 46); m.controls.target.set(0, -1, 0);
      $$('[data-layer]', sl).forEach(b => b.onclick = () => { b.classList.toggle('on'); m.setLayer(b.dataset.layer, b.classList.contains('on')); });
      $$('[data-view]', sl).forEach(b => b.onclick = () => {
        m.view(b.dataset.view);
        if (b.dataset.view === 'quiste' && !m.xray) $('#bx', sl).click();
      });
      $('#bx', sl).onclick = function () { this.classList.toggle('on'); m.setXray(this.classList.contains('on')); };
      $('#bl', sl).onclick = function () { this.classList.toggle('on'); m.setLabels(this.classList.contains('on')); };
      $$('[data-pulse]', sl).forEach(b => b.onclick = () => {
        const k = b.dataset.pulse;
        if (k === 'off') { m.clearPulses(); return; }
        const r = ROUTES[k]; m.pulse(r[0], r[1]);
        const L = { s2: 'La señal sale de la raíz S2 derecha (la del quiste), pasa por el agujero sacro y por el nervio cutáneo femoral posterior hasta la piel de atrás del muslo.', pud: 'De la raíz S2 derecha al nervio pudendo: rodea la espina del isquion y llega al periné (sensibilidad y esfínteres).', cia: 'Raíz S1 → nervio ciático (por debajo del piriforme y detrás del muslo) → nervio tibial → planta del pie.', fem: 'Raíz L3 (plexo lumbar, dentro del psoas) → nervio femoral, por delante de la cadera, al cuádriceps y la piel de adelante del muslo.' }[k];
        info.innerHTML = `<h3>⚡ Recorrido</h3><p>${L}</p>`;
      });
    }
    enter(sl, () => { init(); if (m) { m.active = true; setTimeout(() => m.resize(), 30); } });
    leave(sl, () => { if (m) m.active = false; });
  })();

  /* ================= INICIO ================= */
  const h = parseInt((location.hash || '#1').slice(1), 10);
  go(isNaN(h) ? 0 : h - 1);
})();
