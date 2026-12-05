/* Modelo 3D esquemático: columna lumbar, sacro, pelvis, piernas, saco dural, raíces,
   nervios, músculos y el quiste de Tarlov (S1–S2 derecho).
   Unidades ≈ centímetros. Ejes: x = izquierda de la paciente (+) / derecha (−),
   y = arriba, z = adelante (anterior +). */
(function () {
  'use strict';
  const T = THREE;
  const V = (x, y, z) => new T.Vector3(x, y, z);

  const COL = {
    bone: 0xe9dfc8, disc: 0x7fb6e6, sac: 0x3d8fe0, cord: 0xf3d36b, root: 0xffe27a,
    nerve: 0xffd23f, cyst: 0xff9a1f, muscle: 0xd2463c, organ: 0xe8b04a, rect: 0xc77d74,
    s2: 0xff5c8a
  };

  function mat(color, opts) {
    return new T.MeshStandardMaterial(Object.assign({ color, roughness: 0.55, metalness: 0.05 }, opts || {}));
  }

  function Model(container, ui) {
    this.container = container;
    this.ui = ui || {};
    this.layers = {};
    this.labels = [];
    this.pickables = [];
    this.routes = {};
    this.pulses = [];
    this.active = false;
    this.xray = false;
    this._build();
  }

  Model.prototype._layer = function (name) {
    if (!this.layers[name]) {
      const g = new T.Group(); g.name = name;
      this.root.add(g); this.layers[name] = g;
    }
    return this.layers[name];
  };

  Model.prototype._info = function (mesh, title, text) {
    mesh.userData.info = { title, text };
    this.pickables.push(mesh);
    return mesh;
  };

  Model.prototype._label = function (text, pos, layer, cls) {
    const el = document.createElement('div');
    el.className = 'lbl3d ' + (cls || '');
    el.textContent = text;
    this.labelBox.appendChild(el);
    this.labels.push({ el, pos: pos.clone(), layer });
  };

  Model.prototype._tube = function (points, radius, material, layer, info, tension) {
    const curve = new T.CatmullRomCurve3(points, false, 'catmullrom', tension == null ? 0.5 : tension);
    const geo = new T.TubeGeometry(curve, Math.max(24, points.length * 14), radius, 10, false);
    const m = new T.Mesh(geo, material);
    this._layer(layer).add(m);
    if (info) this._info(m, info[0], info[1]);
    return { mesh: m, curve };
  };

  Model.prototype._build = function () {
    const W = this.container.clientWidth || 900, H = this.container.clientHeight || 600;
    const renderer = this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(W, H);
    this.container.appendChild(renderer.domElement);

    this.labelBox = document.createElement('div');
    this.labelBox.className = 'lblbox';
    this.container.appendChild(this.labelBox);

    const scene = this.scene = new T.Scene();
    const cam = this.camera = new T.PerspectiveCamera(38, W / H, 0.5, 2000);
    cam.position.set(0, -2, 48);
    const ctr = this.controls = new T.OrbitControls(cam, renderer.domElement);
    ctr.target.set(0, -2, 0); ctr.enableDamping = true; ctr.dampingFactor = 0.08;
    ctr.minDistance = 6; ctr.maxDistance = 260;

    scene.add(new T.HemisphereLight(0xffffff, 0x334455, 0.85));
    const d1 = new T.DirectionalLight(0xffffff, 0.75); d1.position.set(30, 40, 50); scene.add(d1);
    const d2 = new T.DirectionalLight(0xaaccff, 0.45); d2.position.set(-40, 10, -50); scene.add(d2);

    this.root = new T.Group(); scene.add(this.root);

    const M = this.M = {
      bone: mat(COL.bone, { transparent: true, opacity: 1 }),
      disc: mat(COL.disc, { transparent: true, opacity: 0.9 }),
      sac: mat(COL.sac, { transparent: true, opacity: 0.38, depthWrite: false }),
      cord: mat(COL.cord, { emissive: 0x332200 }),
      root: mat(COL.root, { emissive: 0x2a2000 }),
      nerve: mat(COL.nerve, { emissive: 0x3a2c00 }),
      s2: mat(COL.s2, { emissive: 0x551122 }),
      cyst: mat(COL.cyst, { emissive: 0x7a3000, transparent: true, opacity: 0.95 }),
      muscle: mat(COL.muscle, { transparent: true, opacity: 0.5, depthWrite: false }),
      organ: mat(COL.organ, { transparent: true, opacity: 0.45, depthWrite: false }),
      rect: mat(COL.rect, { transparent: true, opacity: 0.55, depthWrite: false }),
      dark: mat(0x3a2a1a)
    };

    this._buildSpine();
    this._buildPelvisLegs();
    this._buildNeural();
    this._buildMuscles();
    this._buildOrganLabels();

    // Interacción: clic para ver qué es cada cosa
    const ray = new T.Raycaster(), mouse = new T.Vector2();
    let down = null;
    renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerup', e => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      const r = renderer.domElement.getBoundingClientRect();
      mouse.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      mouse.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      ray.setFromCamera(mouse, cam);
      const vis = this.pickables.filter(o => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; });
      const hit = ray.intersectObjects(vis, false)[0];
      if (hit && this.ui.onPick) {
        this._flash(hit.object);
        this.ui.onPick(hit.object.userData.info);
      }
    });

    window.addEventListener('resize', () => this.resize());
    this.clock = new T.Clock();
    const loop = () => {
      requestAnimationFrame(loop);
      if (!this.active) return;
      this._tick(this.clock.getDelta(), this.clock.elapsedTime);
    };
    loop();
  };

  /* ---------------- HUESOS: lumbar + sacro + cóccix ---------------- */
  Model.prototype._buildSpine = function () {
    const M = this.M, bones = this._layer('huesos'), discs = this._layer('discos');
    const RB = T.RoundedBoxGeometry;
    const box = (w, h, d, r) => RB ? new RB(w, h, d, 3, r || 0.3) : new T.BoxGeometry(w, h, d);
    this.canal = []; // puntos del conducto, de arriba hacia abajo
    this.frames = {};

    // --- lumbar: caminamos hacia arriba desde la meseta de S1 ---
    const elems = [];
    const lum = ['L5', 'L4', 'L3', 'L2', 'L1'];
    let p = V(0, 0, 0);
    let ang = 0.62; // inclinación del disco L5–S1
    const step = (len, a) => { const c = p.clone().add(V(0, Math.cos(a) * len / 2, Math.sin(a) * len / 2)); p.add(V(0, Math.cos(a) * len, Math.sin(a) * len)); return c; };
    for (let i = 0; i < 5; i++) {
      const aDisc = 0.62 - i * 0.19, aBody = aDisc - 0.09;
      elems.push({ type: 'disc', name: (lum[i]) + '–' + (i === 0 ? 'S1' : lum[i - 1]), c: step(1.0, aDisc), a: aDisc });
      elems.push({ type: 'body', name: lum[i], c: step(2.7, aBody), a: aBody });
    }
    elems.push({ type: 'disc', name: 'T12–L1', c: step(1.0, -0.36), a: -0.36 });

    elems.forEach(e => {
      const g = new T.Group(); g.position.copy(e.c); g.rotation.x = e.a;
      if (e.type === 'disc') {
        const m = new T.Mesh(new T.CylinderGeometry(1.95, 1.95, 0.95, 28), M.disc); m.scale.z = 0.8;
        g.add(m); discs.add(g);
        this._info(m, 'Disco intervertebral ' + e.name, 'Un “cojín” de cartílago con centro gelatinoso entre dos vértebras. Amortigua los golpes y deja que la columna se doble. En la RM de 2026, el disco L5–S1 está algo más “seco” (deshidratación leve), sin hernia.');
        return;
      }
      // cuerpo vertebral
      const body = new T.Mesh(new T.CylinderGeometry(2.05, 2.1, 2.6, 32), M.bone); body.scale.z = 0.8;
      g.add(body);
      this._info(body, 'Vértebra ' + e.name + ' (cuerpo)', 'La parte gruesa y redonda de la vértebra lumbar: aguanta el peso del cuerpo. Las 5 lumbares (L1–L5) son las más grandes de la columna.');
      // arco posterior
      const arch = new T.Mesh(new T.TorusGeometry(1.15, 0.38, 10, 24, Math.PI), M.bone);
      arch.rotation.x = -Math.PI / 2; arch.position.set(0, 0.1, -2.75); g.add(arch);
      [-1, 1].forEach(s => {
        const ped = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.3, 10), M.bone);
        ped.rotation.x = Math.PI / 2; ped.position.set(s * 1.15, 0.4, -2.1); g.add(ped);
        const tr = new T.Mesh(box(2.6, 0.7, 0.8, 0.25), M.bone); tr.position.set(s * 2.4, 0.3, -2.75); g.add(tr);
        this._info(tr, 'Apófisis transversa (' + e.name + ')', 'Una “aleta” lateral del hueso. Ahí se enganchan músculos como el cuadrado lumbar y el psoas.');
        const fac = new T.Mesh(new T.SphereGeometry(0.45, 10, 8), M.bone); fac.position.set(s * 1.25, 1.35, -3.0); g.add(fac);
      });
      const sp = new T.Mesh(box(0.7, 1.6, 2.8, 0.3), M.bone); sp.position.set(0, -0.2, -4.9); g.add(sp);
      this._info(sp, 'Apófisis espinosa (' + e.name + ')', 'Es el “bultito” que tocas en el medio de la espalda. Sirve de ancla para ligamentos y músculos de la espalda.');
      bones.add(g);
      g.updateMatrixWorld(true);
      this.frames[e.name] = { group: g, h: 2.6, kind: 'L' };
      this._label(e.name, g.localToWorld(V(0, 0, 2.2)), 'huesos', 'bone');
    });

    // --- sacro: caminamos hacia abajo desde la meseta de S1 ---
    const segs = [
      { n: 'S1', len: 2.5, w: 10.5, th: 3.1, b: 0.72 },
      { n: 'S2', len: 2.2, w: 8.2, th: 2.5, b: 0.55 },
      { n: 'S3', len: 2.0, w: 5.8, th: 2.0, b: 0.35 },
      { n: 'S4', len: 1.7, w: 4.2, th: 1.6, b: 0.12 },
      { n: 'S5', len: 1.5, w: 3.0, th: 1.2, b: -0.12 }
    ];
    let q = V(0, 0, 0);
    segs.forEach((s, k) => {
      const dir = V(0, -Math.cos(s.b), -Math.sin(s.b));
      const c = q.clone().add(dir.clone().multiplyScalar(s.len / 2));
      q.add(dir.clone().multiplyScalar(s.len));
      const g = new T.Group(); g.position.copy(c); g.rotation.x = s.b;
      const body = new T.Mesh(box(s.w, s.len, s.th, 0.45), M.bone); g.add(body);
      this._info(body, 'Sacro – segmento ' + s.n, 'El sacro son 5 vértebras (S1–S5) que se soldaron en un solo hueso con forma de triángulo. Es la “piedra angular” de la pelvis: une la columna con las caderas.' + (s.n === 'S1' || s.n === 'S2' ? ' Tu quiste está a la altura de la unión S1–S2, dentro del conducto, del lado derecho.' : ''));
      // techo del conducto sacro (cara de atrás)
      const roof = new T.Mesh(box(Math.min(s.w * 0.55, 4.2), s.len, 0.7, 0.25), M.bone);
      roof.position.set(0, 0, -s.th / 2 - 1.25); g.add(roof);
      [-1, 1].forEach(sd => {
        const wall = new T.Mesh(box(0.55, s.len, 1.3, 0.2), M.bone);
        wall.position.set(sd * Math.max(1.0, 1.3 - k * 0.08), 0, -s.th / 2 - 0.6); g.add(wall);
      });
      const crest = new T.Mesh(box(0.55, s.len * 0.6, 0.9, 0.2), M.bone); crest.position.set(0, 0, -s.th / 2 - 1.9); g.add(crest);
      // agujeros sacros (anteriores y posteriores) en la unión con el siguiente segmento
      if (k < 4) {
        [-1, 1].forEach(sd => {
          const fx = sd * (1.9 - k * 0.12);
          const ra = new T.Mesh(new T.TorusGeometry(0.42, 0.12, 8, 18), M.dark); ra.position.set(fx, -s.len / 2, s.th / 2 + 0.02); g.add(ra);
          const rp = new T.Mesh(new T.TorusGeometry(0.3, 0.1, 8, 16), M.dark); rp.position.set(fx * 0.85, -s.len / 2, -s.th / 2 - 1.62); rp.rotation.x = 0.2; g.add(rp);
          this._info(ra, 'Agujero sacro anterior ' + s.n + '–' + segs[k + 1].n + (sd < 0 ? ' (derecho)' : ' (izquierdo)'),
            'Una “ventana” en el hueso por donde sale un nervio sacro hacia la pelvis. Por aquí sale la raíz ' + ['S1', 'S2', 'S3', 'S4'][k] + '. En tu RM estos agujeros están normales: el quiste NO los agrandó.');
        });
      }
      this._layer('huesos').add(g);
      g.updateMatrixWorld(true);
      this.frames[s.n] = { group: g, len: s.len, th: s.th, kind: 'S', k };
      this._label(s.n, g.localToWorld(V(s.w / 2 + 0.6, 0, 0.6)), 'huesos', 'bone');
    });
    // cóccix
    let cq = q.clone();
    [0.9, 0.75, 0.6].forEach((r, i) => {
      const b = -0.35 - i * 0.2, dir = V(0, -Math.cos(b), -Math.sin(b));
      const c = cq.clone().add(dir.clone().multiplyScalar(0.7)); cq.add(dir.clone().multiplyScalar(1.4));
      const m = new T.Mesh(new T.SphereGeometry(r, 14, 10), M.bone); m.scale.set(1.5, 0.8, 0.9); m.position.copy(c);
      this._layer('huesos').add(m);
      this._info(m, 'Cóccix (rabadilla)', 'El último huesito de la columna, debajo del sacro. Ahí se enganchan músculos del suelo de la pelvis.');
    });
    this._label('Cóccix', cq.clone().add(V(2, 0, 0)), 'huesos', 'bone');

    // ---- conducto vertebral (puntos de arriba a abajo) ----
    const canalPts = [];
    ['L1', 'L2', 'L3', 'L4', 'L5'].forEach(n => {
      const g = this.frames[n].group;
      canalPts.push(g.localToWorld(V(0, 1.6, -2.75)), g.localToWorld(V(0, -1.6, -2.75)));
    });
    ['S1', 'S2', 'S3', 'S4', 'S5'].forEach(n => {
      const f = this.frames[n];
      canalPts.push(f.group.localToWorld(V(0, f.len / 2 - 0.2, -f.th / 2 - 0.6)), f.group.localToWorld(V(0, -f.len / 2 + 0.2, -f.th / 2 - 0.6)));
    });
    const top = this.frames.L1.group.localToWorld(V(0, 4.5, -2.75));
    canalPts.unshift(top);
    this.canalCurve = new T.CatmullRomCurve3(canalPts);
    this.canalPts = canalPts;
  };

  // punto del conducto a la altura de un segmento (f entre −0.5 y 0.5 del largo)
  Model.prototype._canalAt = function (name, f, dx) {
    const fr = this.frames[name];
    if (fr.kind === 'L') return fr.group.localToWorld(V(dx || 0, f * 2.6, -2.75));
    return fr.group.localToWorld(V(dx || 0, f * fr.len, -fr.th / 2 - 0.6));
  };

  /* ---------------- PELVIS Y PIERNAS ---------------- */
  Model.prototype._buildPelvisLegs = function () {
    const M = this.M, L = this._layer('pelvis');
    const pelv = mat(COL.bone, { transparent: true, opacity: 0.5, depthWrite: false, side: T.DoubleSide });
    this.M.pelv = pelv;
    [-1, 1].forEach(s => {
      // ala ilíaca
      const il = new T.Mesh(new T.SphereGeometry(6, 32, 20, 0, Math.PI * 2, 0, Math.PI * 0.62), pelv);
      il.scale.set(0.42, 1.05, 1.0); il.rotation.set(Math.PI, s * 0.55, s * 0.35);
      il.position.set(s * 8.4, 1.5, 1.0); L.add(il);
      this._info(il, 'Hueso ilíaco (cadera) ' + (s < 0 ? 'derecho' : 'izquierdo'), 'El “ala” de la cadera. Se une al sacro en la articulación sacroilíaca, que casi no se mueve pero transmite todo el peso de la columna a las piernas.');
      // articulación sacroilíaca
      const si = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 4.2, 10), mat(0x9fd3ff, { transparent: true, opacity: 0.8 }));
      si.position.set(s * 5.25, -1.5, -0.9); si.rotation.x = 0.6; L.add(si);
      this._info(si, 'Articulación sacroilíaca', 'La “bisagra” entre el sacro y la cadera. Muchas veces da dolor en la zona baja de la espalda; por eso el informe pide descartarla antes de culpar al quiste.');
      // isquion / pubis (anillo inferior)
      const ring = new T.Mesh(new T.TorusGeometry(4.2, 0.85, 12, 30, Math.PI * 1.1), pelv);
      ring.position.set(s * 5.2, -11.0, 3.6); ring.rotation.set(0.2, s * 1.25, s > 0 ? Math.PI * 0.95 : -Math.PI * 0.05);
      L.add(ring);
      const tub = new T.Mesh(new T.SphereGeometry(1.2, 14, 10), pelv); tub.position.set(s * 5.4, -14.3, -1.2); L.add(tub);
      this._info(tub, 'Tuberosidad isquiática', 'El hueso “de sentarse”. Al estar sentada, el peso cae aquí. Los isquiotibiales nacen en este punto.');

      // fémur
      const fem = new T.Group(); L.add(fem);
      const head = new T.Mesh(new T.SphereGeometry(2.1, 20, 14), M.bone); head.position.set(s * 8.4, -9.6, 3.4); fem.add(head);
      this._info(head, 'Cabeza del fémur (articulación de la cadera)', 'La “bola” del hueso del muslo que encaja en la cadera. Permite mover la pierna en todas direcciones.');
      const neck = this._cyl(V(s * 8.4, -9.6, 3.4), V(s * 11.3, -11.2, 1.8), 1.15, M.bone); fem.add(neck);
      const gt = new T.Mesh(new T.SphereGeometry(1.6, 14, 10), M.bone); gt.position.set(s * 11.6, -11.0, 1.4); fem.add(gt);
      this._info(gt, 'Trocánter mayor', 'El “bulto” de afuera de la cadera. Ahí se enganchan el piriforme y los glúteos medio y menor.');
      const shaft = this._cyl(V(s * 11.2, -11.5, 1.6), V(s * 9.6, -49.5, 1.6), 1.35, M.bone); fem.add(shaft);
      this._info(shaft, 'Fémur (hueso del muslo)', 'El hueso más largo y fuerte del cuerpo.');
      const knee = new T.Mesh(new T.SphereGeometry(2.3, 18, 12), M.bone); knee.scale.set(1.25, 0.8, 1); knee.position.set(s * 9.6, -50.5, 1.4); fem.add(knee);
      const tib = this._cyl(V(s * 9.4, -52.5, 1.8), V(s * 9.1, -87.5, 1.0), 1.25, M.bone); fem.add(tib);
      this._info(tib, 'Tibia (canilla)', 'El hueso grande de la pierna, debajo de la rodilla.');
      const fib = this._cyl(V(s * 11.8, -53, -0.3), V(s * 11.6, -87.5, -0.2), 0.5, M.bone); fem.add(fib);
      const foot = new T.Mesh(this._rbox(4.6, 2.4, 13), M.bone); foot.position.set(s * 9.4, -91, 4.3); fem.add(foot);
      this._info(foot, 'Pie', 'La planta y el borde de afuera del pie son piel de la raíz S1; el dorso y el dedo gordo, de L5.');
    });
    this._label('Cadera (ilíaco)', V(-11.5, 4, 1), 'pelvis');
    this._label('Fémur', V(-12.5, -30, 1.6), 'pelvis');
    this._label('Rodilla', V(-12.5, -50.5, 1.4), 'pelvis');
    this._label('Tibia', V(-11.5, -70, 1.4), 'pelvis');
  };

  Model.prototype._rbox = function (w, h, d) { return T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(w, h, d, 3, 0.6) : new T.BoxGeometry(w, h, d); };
  Model.prototype._cyl = function (a, b, r, material) {
    const len = a.distanceTo(b);
    const m = new T.Mesh(new T.CylinderGeometry(r, r, len, 16), material);
    m.position.copy(a.clone().add(b).multiplyScalar(0.5));
    m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  };

  /* ---------------- SISTEMA NERVIOSO ---------------- */
  Model.prototype._buildNeural = function () {
    const M = this.M;
    const cp = this.canalPts;
    const cAt = (n, f, dx) => this._canalAt(n, f, dx);

    // Saco dural (LCR): desde arriba hasta el fondo, en la parte baja de S1
    const sacEnd = cAt('S1', -0.32);
    const sacPts = cp.slice(0, 11).concat([cAt('S1', 0.25), sacEnd]);
    const sacTube = this._tube(sacPts, 0.85, M.sac, 'saco', ['Saco dural con líquido cefalorraquídeo (LCR)',
      'Una “bolsa-manguera” de tela resistente (la duramadre) llena de LCR, el agua cristalina que baña y protege a la médula y a los nervios. En ti termina en la parte baja de S1: es el “fondo del saco”. Justo debajo está el quiste.']);
    const cap = new T.Mesh(new T.SphereGeometry(0.85, 18, 12), M.sac); cap.scale.set(1, 1.5, 1); cap.position.copy(sacEnd); this._layer('saco').add(cap);
    this._label('Saco dural (LCR)', cp[3].clone().add(V(0, 0, -3.2)), 'saco', 'sac');
    this._label('Fondo del saco', sacEnd.clone().add(V(0, -0.6, -2.6)), 'saco', 'sac');

    // Médula espinal: termina en L1–L2 (cono medular)
    const cordPts = [cp[0].clone().add(V(0, 4, 0)), cp[0], cp[1], cp[2]];
    const cone = cAt('L2', 0.3);
    cordPts.push(cone);
    this._tube(cordPts, 0.45, M.cord, 'medula', ['Médula espinal y cono medular',
      'El “cable principal” que baja desde el cerebro. Termina más o menos en L1–L2, en una punta llamada cono medular. Debajo ya no hay médula: solo raíces sueltas (cola de caballo).']);
    this._label('Médula → cono medular', cone.clone().add(V(0, 0, -3.5)), 'medula', 'cord');

    // Raíces: salen del cono, bajan por el saco y salen por su agujero
    const self = this;
    const plexL = s => V(s * 4.6, 8.0, 1.6);    // plexo lumbar (dentro del psoas)
    const sciaticStart = s => V(s * 6.3, -8.2, 0.2);
    const lumbarExit = (n, s) => this.frames[n].group.localToWorld(V(s * 2.0, -1.7, -2.1));

    function root(name, s, pts, special) {
      const isS2R = special === 's2r';
      const res = self._tube(pts, isS2R ? 0.2 : 0.14, isS2R ? M.s2 : M.root, 'raices',
        ['Raíz nerviosa ' + name + (s < 0 ? ' derecha' : ' izquierda'), self._rootText(name, isS2R)]);
      self.routes['raiz_' + name + (s < 0 ? 'R' : 'L')] = res.curve;
      return res;
    }
    const levels = ['L1', 'L2', 'L3', 'L4', 'L5'];
    [-1, 1].forEach(s => {
      levels.forEach((n, i) => {
        const ex = lumbarExit(n, s);
        const inside = cAt(n, -0.25, s * 0.35);
        const start = cone.clone().add(V(s * 0.12 * (i + 1), 0, 0));
        const pts = i === 0 ? [start, ex] : [start, cAt(levels[Math.max(0, i - 1)], 0, s * 0.3), inside, ex];
        let dest;
        if (i < 4) dest = [ex.clone().add(V(s * 1.6, -1.2, 1.2)), plexL(s).clone().add(V(s * 0.2 * i, -i * 2.2, 0))];
        else dest = [ex.clone().add(V(s * 1.4, -1.6, 1.0)), V(s * 4.8, -2.8, 2.3), sciaticStart(s)];
        root(n, s, pts.concat(dest));
      });
      // sacras
      ['S1', 'S2', 'S3', 'S4'].forEach((n, k) => {
        const fr = self.frames[n];
        const fx = s * (1.9 - k * 0.12);
        const foramen = fr.group.localToWorld(V(fx, -fr.len / 2, fr.th / 2 + 0.3));
        const behind = fr.group.localToWorld(V(fx * 0.7, -fr.len / 2 + 0.2, -fr.th / 2 - 0.2));
        const start = cone.clone().add(V(s * 0.1 * (k + 2), 0, 0));
        const mid = [cAt('L3', 0, s * 0.2), cAt('L5', 0, s * 0.25)];
        let inSac;
        if (k === 0) inSac = [cAt('S1', 0.2, s * 0.4)];
        else if (k === 1) inSac = [cAt('S1', -0.05, s * 0.45), cAt('S1', -0.5, s * 0.55)];
        else inSac = [cAt('S1', -0.1, s * 0.15), cAt(n, 0.3, s * 0.3)];
        const out = [foramen.clone().add(V(s * 1.6, -0.6, 1.4)), V(s * (4.8 - k * 0.2), -5.6 - k * 1.2, 2.2 - k * 0.3), sciaticStart(s).clone().add(V(0, -k * 0.4, 0.2))];
        const special = (n === 'S2' && s < 0) ? 's2r' : null;
        root(n, s, [start].concat(mid, inSac, [behind, foramen], out), special);
      });
      // S5 y coccígeo por el hiato
      const h = self._canalAt('S5', -0.3, s * 0.3);
      root('S5', s, [cone.clone().add(V(s * 0.6, 0, 0)), cAt('L5', 0, s * 0.1), cAt('S2', 0, s * 0.15), cAt('S4', 0, s * 0.2), h, h.clone().add(V(s * 1.5, -1.5, 1.5))]);
    });
    this._label('Cola de caballo (raíces sueltas)', cAt('L4', 0, 0).add(V(0, 0, -3.4)), 'raices', 'nerve');
    this._label('Raíz S2 derecha', this._canalAt('S2', 0.2, -2.6).add(V(-2.4, 0, 1.5)), 'raices', 's2');

    // Quiste de Tarlov: debajo del fondo del saco, mitad derecha del conducto, unión S1–S2
    const s1 = this.frames.S1;
    const cyst = new T.Mesh(new T.SphereGeometry(1, 32, 22), M.cyst);
    cyst.scale.set(0.55, 0.75, 0.45);
    const wp = s1.group.localToWorld(V(-0.45, -s1.len / 2 - 0.25, -s1.th / 2 - 0.62));
    cyst.position.copy(wp); cyst.quaternion.copy(s1.group.quaternion);
    this._layer('quiste').add(cyst);
    this.cyst = cyst; this.cystPos = wp.clone();
    this._info(cyst, 'QUISTE DE TARLOV (perineural) – S1–S2 derecho',
      'Una bolsita llena del mismo líquido (LCR) que hay en el saco, formada en la “funda” de la raíz S2 derecha. Mide ≈ 15 mm de alto × 9 mm de adelante-atrás × 11 mm de ancho (≈ 0,87 mL, como un garbanzo). Está estable desde 2023, no rompió hueso y no aplasta los nervios vecinos.');
    const neck = this._tube([sacEnd, sacEnd.clone().lerp(wp, 0.5).add(V(-0.2, 0, 0)), wp.clone().add(V(0, 0.6, 0))], 0.09, M.cyst, 'quiste',
      ['Cuello del quiste', 'Un “canal” finito que probablemente comunica el fondo del saco con el quiste. Por ahí entra el LCR con cada aumento de presión (toser, estar de pie) y le cuesta volver: mecanismo de válvula.']);
    this._label('QUISTE (S1–S2 der.)', wp.clone().add(V(-3.2, -0.6, -1.0)), 'quiste', 'cyst');

    // ---- Nervios periféricos ----
    const N = (name, pts, r, info, key) => {
      const t = this._tube(pts, r, M.nerve, 'nervios', [name, info]);
      if (key) this.routes[key] = t.curve;
      return t;
    };
    [-1, 1].forEach(s => {
      const sd = s < 0 ? 'R' : 'L';
      const sideTxt = s < 0 ? ' derecho' : ' izquierdo';
      N('Nervio ciático' + sideTxt, [sciaticStart(s), V(s * 7.0, -10.6, -2.6), V(s * 8.4, -14, -3.6), V(s * 9.5, -30, -3.3), V(s * 9.6, -45, -2.8)], 0.42,
        'El nervio más grueso del cuerpo (casi como un dedo meñique). Lo forman L4, L5, S1, S2 y S3. Sale de la pelvis por debajo del músculo piriforme, baja por detrás del muslo y mueve TODO lo que está debajo de la rodilla y los isquiotibiales.', 'ciatico' + sd);
      N('Nervio tibial' + sideTxt, [V(s * 9.6, -45, -2.8), V(s * 9.4, -55, -2.6), V(s * 9.0, -76, -2.0), V(s * 8.4, -87, -1.2), V(s * 8.6, -91.5, 3)], 0.3,
        'Rama del ciático por detrás de la pierna. Mueve la pantorrilla (pararse en puntas, S1–S2) y da sensibilidad a la planta del pie.', 'tibial' + sd);
      N('Nervio peroneo común' + sideTxt, [V(s * 9.6, -45, -2.8), V(s * 11.9, -51.5, -1.4), V(s * 12.4, -55, 1.2), V(s * 11.0, -72, 2.9), V(s * 9.8, -88, 3.2), V(s * 9.6, -91, 7.5)], 0.25,
        'Rama del ciático que rodea la cabeza del peroné. Levanta el pie y los dedos (L4–L5) y da sensibilidad al dorso del pie.', 'peroneo' + sd);
      N('Nervio femoral' + sideTxt, [plexL(s).clone().add(V(0, -4, 0)), V(s * 5.8, 0, 3.4), V(s * 7.2, -8.5, 7.0), V(s * 9.6, -16, 6.4), V(s * 10.2, -30, 5.2)], 0.3,
        'Lo forman L2, L3 y L4 (plexo lumbar). Pasa por delante de la cadera. Estira la rodilla (cuádriceps) y da sensibilidad a la cara de adelante del muslo. NO tiene relación con tu quiste.', 'femoral' + sd);
      N('Nervio pudendo' + sideTxt, [V(s * 4.6, -7.6, 1.8), V(s * 5.6, -10.2, -0.4), V(s * 4.6, -12.6, 0.6), V(s * 2.8, -14.2, 2.4), V(s * 0.9, -15.4, 3.8)], 0.17,
        'Lo forman S2, S3 y S4. Va al periné (la zona entre las piernas): sensibilidad de genitales y ano, y controla los esfínteres “voluntarios” (aguantar el pis y la caca) y parte de la función sexual.', 'pudendo' + sd);
      N('Nervios esplácnicos pélvicos' + sideTxt, [V(s * 3.6, -5.6, 2.8), V(s * 2.6, -7.6, 5.2), V(s * 1.2, -8.6, 6.8)], 0.1,
        'Fibras “automáticas” (parasimpáticas) de S2–S4. Le dicen a la vejiga que se vacíe, ayudan al intestino a mover las heces y participan en la excitación sexual.', 'esplacnico' + sd);
      N('Nervio cutáneo femoral posterior' + sideTxt, [V(s * 6.2, -8.8, -0.5), V(s * 7.4, -13.5, -5.6), V(s * 8.6, -30, -5.4), V(s * 9.2, -46, -4.6)], 0.12,
        'Nervio de la PIEL de la parte de atrás del muslo y del pliegue del glúteo (S1–S3). Es una de las zonas que se revisan para la raíz S2.', 'cutaneo' + sd);
      N('Nervio glúteo superior' + sideTxt, [V(s * 5.2, -5.0, 0.6), V(s * 6.4, -5.6, -1.4), V(s * 8.6, -3.0, -2.6)], 0.13,
        'L4–S1. Sale por ENCIMA del piriforme y mueve los glúteos medio y menor (los que mantienen la cadera firme al caminar).');
      N('Nervio glúteo inferior' + sideTxt, [V(s * 5.9, -8.0, 0.2), V(s * 6.4, -10.5, -3.2), V(s * 6.8, -9.5, -6.2)], 0.13,
        'L5–S2. Sale por DEBAJO del piriforme y mueve el glúteo mayor (subir escaleras, levantarse de una silla).');
    });
    this._label('Nervio ciático', V(-10.2, -28, -3.3), 'nervios', 'nerve');
    this._label('Nervio femoral', V(10.8, -24, 5.4), 'nervios', 'nerve');
    this._label('Nervio pudendo', V(-3.0, -15.4, 3.0), 'nervios', 'nerve');
    this._label('Tibial', V(-8.0, -70, -2.2), 'nervios', 'nerve');
    this._label('Peroneo', V(-12.6, -62, 2.5), 'nervios', 'nerve');
    this._label('Cutáneo femoral post.', V(10.5, -36, -5.4), 'nervios', 'nerve');
  };

  Model.prototype._rootText = function (n, s2r) {
    const t = {
      L1: 'Piel de la ingle. Ayuda a doblar la cadera.',
      L2: 'Piel de la parte alta del muslo (adelante). Dobla la cadera (psoas) y junta las piernas.',
      L3: 'Piel de la parte baja del muslo y la rodilla por dentro. Estira la rodilla (cuádriceps). Reflejo de la rodilla (rotuliano).',
      L4: 'Piel de la cara interna de la pierna. Levanta el pie (tibial anterior). Reflejo rotuliano.',
      L5: 'Piel del dorso del pie y del dedo gordo. Levanta el dedo gordo; glúteo medio.',
      S1: 'Piel del borde externo y la planta del pie. Pararse en puntas (pantorrilla), glúteo mayor. Reflejo del tobillo (aquiliano). Sale por el 1.º agujero sacro.',
      S2: 'Piel de la parte de atrás del muslo y del pliegue del glúteo. Ayuda a doblar la rodilla y a mover los dedos del pie. Con S3–S4: vejiga, intestino, esfínteres y función sexual.',
      S3: 'Piel del glúteo por dentro y del periné. Con S2–S4: vejiga, recto y esfínteres.',
      S4: 'Piel alrededor del ano. Suelo de la pelvis y esfínteres.',
      S5: 'Piel alrededor del ano (zona “silla de montar”).'
    }[n] || '';
    return (s2r ? '⚠ Esta es la raíz de la que nace tu quiste (lo más probable: S2 derecha; no se descarta S3). ' : '') + t;
  };

  /* ---------------- MÚSCULOS ---------------- */
  Model.prototype._buildMuscles = function () {
    const M = this.M, L = 'musculos';
    const ell = (pos, sc, rot, title, txt) => {
      const m = new T.Mesh(new T.SphereGeometry(1, 28, 18), M.muscle);
      m.position.copy(pos); m.scale.set(sc[0], sc[1], sc[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
      this._layer(L).add(m); this._info(m, title, txt); return m;
    };
    [-1, 1].forEach(s => {
      const side = s < 0 ? ' (derecho)' : ' (izquierdo)';
      this._tube([V(s * 3.0, 21, -7.6), V(s * 3.2, 13, -7.2), V(s * 3.1, 5, -6.6), V(s * 2.6, -1.5, -5.6), V(s * 2.0, -5.5, -4.6)], 1.25, M.muscle, L,
        ['Músculos erectores de la columna' + side, 'Dos “cuerdas” gruesas a cada lado de la columna. Mantienen la espalda derecha y la estiran hacia atrás. Bajan hasta pegarse en el sacro.']);
      this._tube([V(s * 1.3, 19, -6.4), V(s * 1.3, 10, -6.3), V(s * 1.2, 2, -5.6), V(s * 1.1, -3.5, -4.4), V(s * 0.9, -6.5, -3.4)], 0.6, M.muscle, L,
        ['Multífidos' + side, 'Músculos pequeñitos y profundos pegados a las vértebras. Son los “estabilizadores”: evitan que cada vértebra se mueva de más. Muy importantes en el dolor lumbar.']);
      ell(V(s * 5.6, 12, -3.6), [1.4, 6.0, 0.8], null, 'Cuadrado lumbar' + side, 'Un músculo plano entre la última costilla y la cadera. Inclina el tronco hacia el costado y estabiliza la pelvis.');
      this._tube([V(s * 2.7, 20, 0.2), V(s * 3.4, 12, 1.4), V(s * 4.2, 4, 2.4), V(s * 6.0, -4, 4.2), V(s * 7.6, -9.5, 6.4), V(s * 9.2, -14, 2.6)], 1.25, M.muscle, L,
        ['Psoas (psoas-ilíaco)' + side, 'El músculo más fuerte para doblar la cadera (levantar la rodilla). Nace en las vértebras lumbares y termina en el fémur. El plexo lumbar (L1–L4) pasa por DENTRO de él.']);
      this._tube([V(s * 2.4, -3.6, 2.0), V(s * 4.6, -6.0, 0.6), V(s * 6.8, -8.6, -1.6), V(s * 9.4, -10.4, -0.6), V(s * 11.2, -10.8, 0.6)], 0.75, M.muscle, L,
        ['Piriforme' + side, 'Nace en la cara de ADELANTE del sacro (S2–S4) y va al trocánter mayor. Gira la cadera hacia afuera. El nervio ciático pasa justo por debajo: si el piriforme se contractura puede imitar una ciática (“síndrome piramidal”).']);
      ell(V(s * 6.8, -8.5, -6.6), [5.2, 6.4, 1.9], [0.25, s * 0.45, s * -0.35], 'Glúteo mayor' + side, 'El músculo más grande del cuerpo. Nace en la cara de atrás del sacro y la cadera. Sirve para levantarse, subir escaleras y correr. Lo mueve el nervio glúteo inferior (L5–S2).');
      ell(V(s * 9.0, -1.6, -2.8), [4.0, 3.2, 1.3], [0.1, s * 0.6, s * -0.3], 'Glúteo medio' + side, 'Mantiene la pelvis nivelada al caminar (si falla, la cadera “se cae” al pisar). Nervio glúteo superior (L4–S1).');
      this._tube([V(s * 5.6, -14.6, -2.4), V(s * 7.6, -28, -3.4), V(s * 8.8, -45, -2.4), V(s * 9.6, -53, -1.4)], 1.9, M.muscle, L,
        ['Isquiotibiales' + side, 'Los músculos de la parte de atrás del muslo. Doblan la rodilla y estiran la cadera. Los mueve el nervio ciático (L5–S2).']);
      this._tube([V(s * 10.6, -13.5, 4.4), V(s * 11.0, -30, 4.8), V(s * 10.0, -48, 4.0)], 2.4, M.muscle, L,
        ['Cuádriceps' + side, 'Los 4 músculos de adelante del muslo. Estiran la rodilla (patear, subir escalones). Los mueve el nervio femoral (L2–L4). Reflejo rotuliano = L3–L4.']);
      this._tube([V(s * 9.4, -53.5, -2.2), V(s * 9.6, -62, -3.0), V(s * 9.2, -76, -2.0), V(s * 8.9, -88, -1.2)], 1.9, M.muscle, L,
        ['Gemelos y sóleo (pantorrilla)' + side, 'Te paran en puntas de pie. Los mueve el nervio tibial (S1–S2). Terminan en el tendón de Aquiles: el reflejo del tobillo prueba la raíz S1.']);
      this._tube([V(s * 11.0, -54.5, 2.8), V(s * 10.4, -70, 3.4), V(s * 9.4, -87, 3.8)], 0.9, M.muscle, L,
        ['Tibial anterior' + side, 'Levanta la punta del pie al caminar. Nervio peroneo profundo (raíz L4). Si falla, el pie “se arrastra”.']);
    });
    // suelo pélvico
    const floor = new T.Mesh(new T.SphereGeometry(4.8, 28, 14, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), mat(COL.muscle, { transparent: true, opacity: 0.55, side: T.DoubleSide, depthWrite: false }));
    floor.scale.set(1.0, 0.45, 1.05); floor.position.set(0, -11.5, 2.4); floor.rotation.x = -0.25;
    this._layer(L).add(floor);
    this._info(floor, 'Suelo de la pelvis (elevador del ano)', 'Una “hamaca” de músculos que cierra la pelvis por abajo y sostiene la vejiga, el útero y el recto. Ayuda a aguantar el pis y la caca. Lo controlan S3–S4 y el nervio pudendo.');
    this._label('Suelo pélvico', V(0, -13.8, 6.5), 'musculos', 'muscle');
    this._label('Glúteo mayor', V(-11, -11, -7), 'musculos', 'muscle');
    this._label('Piriforme', V(-9.5, -8.6, -2.4), 'musculos', 'muscle');
    this._label('Psoas', V(5.8, 6, 3.4), 'musculos', 'muscle');
    this._label('Erectores', V(4.8, 15, -7.6), 'musculos', 'muscle');
    this._label('Isquiotibiales', V(-11.4, -36, -3.4), 'musculos', 'muscle');
    this._label('Cuádriceps', V(13.6, -30, 4.8), 'musculos', 'muscle');
    this._label('Pantorrilla', V(-12.4, -64, -3), 'musculos', 'muscle');
  };

  Model.prototype._buildOrganLabels = function () {
    const M = this.M;
    const bl = new T.Mesh(new T.SphereGeometry(2.6, 24, 16), M.organ); bl.scale.set(1.15, 0.9, 1); bl.position.set(0, -9.2, 7.6);
    this._layer('organos').add(bl);
    this._info(bl, 'Vejiga', 'Guarda la orina. Para vaciarla necesita la orden “automática” de S2–S4 (nervios esplácnicos pélvicos); para aguantar usa el esfínter externo (nervio pudendo, S2–S4).');
    this._tube([V(0, -3.6, 3.6), V(0, -7.5, 3.4), V(0, -11.0, 2.4), V(0, -13.4, 2.8), V(0, -15.2, 4.2)], 1.3, M.rect, 'organos',
      ['Recto', 'La última parte del intestino, apoyada delante del sacro. Su vaciado y el esfínter anal también dependen de S2–S4.']);
    this._label('Vejiga', V(0, -6.0, 9.4), 'organos', 'organ');
    this._label('Recto', V(1.6, -9, 3.3), 'organos', 'organ');
  };

  /* ---------------- control ---------------- */
  Model.prototype.setLayer = function (name, on) { if (this.layers[name]) this.layers[name].visible = on; };
  Model.prototype.setXray = function (on) {
    this.xray = on;
    this.M.bone.opacity = on ? 0.22 : 1; this.M.bone.depthWrite = !on;
    this.M.pelv.opacity = on ? 0.15 : 0.5;
    this.M.disc.opacity = on ? 0.3 : 0.9;
    this.M.muscle.opacity = on ? 0.18 : 0.5;
  };
  Model.prototype.setLabels = function (on) { this.labelBox.style.display = on ? '' : 'none'; };

  const VIEWS = {
    completa: { p: [70, -20, 150], t: [0, -38, 0] },
    lumbosacra: { p: [26, 6, 46], t: [0, -1, 0] },
    frente: { p: [0, -3, 38], t: [0, -3, 0] },
    atras: { p: [0, -1, -38], t: [0, -3, -2] },
    derecha: { p: [-40, -2, 2], t: [0, -3, 0] },
    arriba: { p: [0, 40, -2], t: [0, -4, -2] },
    quiste: { p: [-9, 1.5, -10], t: null },
    piernas: { p: [45, -45, 95], t: [0, -55, 0] }
  };
  Model.prototype.view = function (name) {
    const v = VIEWS[name]; if (!v) return;
    let t = v.t ? V(...v.t) : this.cystPos.clone();
    let p = V(...v.p); if (!v.t) p.add(this.cystPos);
    this._tween = { p0: this.camera.position.clone(), t0: this.controls.target.clone(), p1: p, t1: t, k: 0 };
  };

  // impulso que viaja por una ruta (lista de nombres de curvas)
  Model.prototype.pulse = function (names, color) {
    const pts = [];
    names.forEach(n => { const c = this.routes[n]; if (c) pts.push(...c.getSpacedPoints(160)); });
    if (!pts.length) return;
    const m = new T.Mesh(new T.SphereGeometry(0.55, 16, 12), new T.MeshBasicMaterial({ color: color || 0x00ffd5 }));
    const glow = new T.Mesh(new T.SphereGeometry(1.1, 16, 12), new T.MeshBasicMaterial({ color: color || 0x00ffd5, transparent: true, opacity: 0.3 }));
    m.add(glow); this.root.add(m);
    this.pulses.push({ m, pts, i: 0, loops: 0 });
  };
  Model.prototype.clearPulses = function () { this.pulses.forEach(p => this.root.remove(p.m)); this.pulses = []; };

  Model.prototype._flash = function (obj) {
    const m = obj.material; if (!m.emissive) return;
    const old = m.emissive.getHex(); m.emissive.setHex(0x2255ff);
    setTimeout(() => m.emissive.setHex(old), 450);
  };

  Model.prototype.resize = function () {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    if (!W || !H) return;
    this.camera.aspect = W / H; this.camera.updateProjectionMatrix(); this.renderer.setSize(W, H);
  };

  Model.prototype._tick = function (dt, t) {
    if (this._tween) {
      const tw = this._tween; tw.k = Math.min(1, tw.k + dt * 1.1);
      const e = tw.k < 0.5 ? 2 * tw.k * tw.k : 1 - Math.pow(-2 * tw.k + 2, 2) / 2;
      this.camera.position.lerpVectors(tw.p0, tw.p1, e); this.controls.target.lerpVectors(tw.t0, tw.t1, e);
      if (tw.k >= 1) this._tween = null;
    }
    if (this.cyst) {
      const k = 1 + 0.06 * Math.sin(t * 2.6);
      this.cyst.scale.set(0.55 * k, 0.75 * k, 0.45 * k);
      this.M.cyst.emissiveIntensity = 0.8 + 0.5 * Math.sin(t * 2.6);
    }
    this.pulses.forEach(p => {
      p.i += dt * 110; if (p.i >= p.pts.length) { p.i = 0; p.loops++; }
      p.m.position.copy(p.pts[Math.floor(p.i)]);
    });
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
    // etiquetas
    const W = this.container.clientWidth, H = this.container.clientHeight, v = new T.Vector3();
    this.labels.forEach(l => {
      const vis = this.layers[l.layer] ? this.layers[l.layer].visible : true;
      v.copy(l.pos).project(this.camera);
      const show = vis && v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      l.el.style.display = show ? '' : 'none';
      if (show) l.el.style.transform = `translate(-50%,-50%) translate(${(v.x * 0.5 + 0.5) * W}px,${(-v.y * 0.5 + 0.5) * H}px)`;
    });
  };

  window.Tarlov3D = Model;
})();
