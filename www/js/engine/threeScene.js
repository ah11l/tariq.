// عارض Three.js WebGL ثلاثي الأبعاد عالي الجودة (Object Pooling + إضاءة استوديو + ظلال + مجسمات ناعمة)
export class ThreeSceneRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.THREE = window.THREE;
    const T = this.THREE;

    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.outputColorSpace = T.SRGBColorSpace;

    this.scene = new T.Scene();
    this.scene.background = new T.Color('#BDE2FA');
    this.scene.fog = new T.Fog('#E6F3FC', 20, 48);

    this.camera = new T.PerspectiveCamera(50, 0.56, 0.2, 85);
    this.camera.position.set(0, 2.75, -3.45);
    this.camera.lookAt(0, 0.95, 7.0);

    // ذاكرة مؤقتة للخامات والهندسات لمنع تسرب الذاكرة
    this._matCache = new Map();
    this._geoms = [];
    this.labelTextures = new Map();

    // إضاءة استوديو دافئة ثلاثية الأبعاد
    const hemi = new T.HemisphereLight('#FFFFFF', '#F3D8B8', 1.2);
    this.scene.add(hemi);

    const sun = new T.DirectionalLight('#FFF8EC', 1.3);
    sun.position.set(5, 11, -3);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 36;
    sun.shadow.camera.left = -8;
    sun.shadow.camera.right = 8;
    sun.shadow.camera.top = 18;
    sun.shadow.camera.bottom = -4;
    this.scene.add(sun);

    this._buildEnvironment();
    this._buildCharacter();
    this._buildPools();
  }

  _trackGeom(g) {
    this._geoms.push(g);
    return g;
  }

  _mat(color, roughness = 0.45, metalness = 0.05) {
    const key = `${color}|${roughness}|${metalness}`;
    if (this._matCache.has(key)) return this._matCache.get(key);
    const m = new this.THREE.MeshStandardMaterial({ color, roughness, metalness });
    this._matCache.set(key, m);
    return m;
  }

  resize(w, h) {
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _buildEnvironment() {
    const T = this.THREE;
    // أرضية جانبية دافئة متناسقة
    const ground = new T.Mesh(this._trackGeom(new T.PlaneGeometry(90, 96)), this._mat('#F3E6D0', 0.9));
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, 24);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // تلال باستيلية بعيدة تضيف عمقًا للمشهد
    const hillMat1 = this._mat('#B4DCF4', 0.95, 0);
    const hillMat2 = this._mat('#CDE7F7', 0.95, 0);
    [[-14, 38, 12, 5.5, hillMat1], [15, 40, 14, 6.2, hillMat1], [-6, 44, 11, 4.2, hillMat2], [8, 43, 10, 4.6, hillMat2]].forEach(([hx, hz, hr, hy, hm]) => {
      const hill = new T.Mesh(this._trackGeom(new T.SphereGeometry(hr, 18, 12)), hm);
      hill.scale.set(1.3, hy / hr, 0.7);
      hill.position.set(hx, -0.4, hz);
      this.scene.add(hill);
    });

    // المسارات الثلاثة بتباين واضح ومريح للعين
    const laneGeo = this._trackGeom(new T.BoxGeometry(2.05, 0.08, 72));
    const laneLeft = new T.Mesh(laneGeo, this._mat('#7AD8CF', 0.62));
    laneLeft.position.set(-2.05, 0, 22);
    laneLeft.receiveShadow = true;
    this.scene.add(laneLeft);

    const laneCenter = new T.Mesh(laneGeo, this._mat('#FFF8EA', 0.58));
    laneCenter.position.set(0, 0, 22);
    laneCenter.receiveShadow = true;
    this.scene.add(laneCenter);

    const laneRight = new T.Mesh(laneGeo, this._mat('#7AD8CF', 0.62));
    laneRight.position.set(2.05, 0, 22);
    laneRight.receiveShadow = true;
    this.scene.add(laneRight);

    // حواف جانبية مجسمة موحدة (مرجاني دافئ + ذهبي)
    this.curbs = [];
    const curbGeo = this._trackGeom(new T.BoxGeometry(0.42, 0.26, 2.2));
    const curbColors = ['#F28B73', '#FAD36A', '#F28B73'];
    for (let i = 0; i < 24; i++) {
      const col = curbColors[i % curbColors.length];
      for (const side of [-1, 1]) {
        const curb = new T.Mesh(curbGeo, this._mat(col, 0.45));
        curb.position.set(side * 3.28, 0.13, i * 2.4 - 4);
        curb.castShadow = true;
        curb.receiveShadow = true;
        this.scene.add(curb);
        this.curbs.push(curb);
      }
    }

    // خطوط مسارات متقطعة متحركة
    this.dashes = [];
    const dashGeo = this._trackGeom(new T.BoxGeometry(0.11, 0.02, 1.15));
    for (let i = 0; i < 16; i++) {
      for (const x of [-1.02, 1.02, 0]) {
        const dash = new T.Mesh(dashGeo, this._mat(x === 0 ? '#E8B396' : '#FFFFFF', 0.5));
        dash.position.set(x, 0.045, i * 2.8 - 2);
        this.scene.add(dash);
        this.dashes.push(dash);
      }
    }

    // سحب 3D ناعمة في السماء
    this.clouds = [];
    const cloudMat = this._mat('#FFFFFF', 0.85, 0);
    const cg1 = this._trackGeom(new T.SphereGeometry(0.7, 14, 10));
    const cg2 = this._trackGeom(new T.SphereGeometry(0.95, 14, 10));
    for (let i = 0; i < 6; i++) {
      const cg = new T.Group();
      const s1 = new T.Mesh(cg1, cloudMat); s1.position.set(-0.8, 0, 0);
      const s2 = new T.Mesh(cg2, cloudMat); s2.position.set(0, 0.25, 0);
      const s3 = new T.Mesh(cg1, cloudMat); s3.position.set(0.85, 0, 0);
      cg.add(s1, s2, s3);
      const baseX = (i % 2 === 0 ? -1 : 1) * (5.5 + (i % 3) * 2.2);
      cg.userData.baseX = baseX;
      cg.userData.phase = i * 1.1;
      cg.position.set(baseX, 4.4 + (i % 2) * 1.0, 16 + i * 4.5);
      this.scene.add(cg);
      this.clouds.push(cg);
    }
  }

  _buildCharacter() {
    const T = this.THREE;
    this.playerRoot = new T.Group();
    this.playerRoot.scale.setScalar(1.12);
    this.playerBodyGroup = new T.Group();
    this.playerRoot.add(this.playerBodyGroup);

    const clayMat = this._mat('#FFD55C', 0.36, 0.05);
    const clayDarkMat = this._mat('#EAA224', 0.42, 0.04);
    const capBaseMat = this._mat('#7353AB', 0.45);
    const capTopMat = this._mat('#9272CC', 0.38);
    const goldMat = this._mat('#FFD154', 0.28, 0.22);
    const glassesMat = this._mat('#7B4A2D', 0.35);
    const eyeMat = this._mat('#262C3E', 0.2);

    // الجسم الكمثري الناعم 3D
    const torso = new T.Mesh(this._trackGeom(new T.SphereGeometry(0.46, 24, 20)), clayMat);
    torso.scale.set(0.95, 1.12, 0.88);
    torso.position.y = 0.62;
    torso.castShadow = true;
    this.playerBodyGroup.add(torso);

    // ذيل صغير في الخلف
    const tail = new T.Mesh(this._trackGeom(new T.SphereGeometry(0.11, 12, 10)), clayDarkMat);
    tail.position.set(0, 0.36, -0.38);
    this.playerBodyGroup.add(tail);

    // بطن كريمي ناعم في الأمام + خدود وردية لطيفة
    const bellyMat = this._mat('#FFF1BE', 0.5, 0);
    const belly = new T.Mesh(this._trackGeom(new T.SphereGeometry(0.32, 16, 14)), bellyMat);
    belly.scale.set(0.95, 1.05, 0.55);
    belly.position.set(0, 0.54, 0.24);
    this.playerBodyGroup.add(belly);

    // النظارة الدائرية البنية المطابقة للصورة الأصلية + العيون اللامعة
    const frameGeo = this._trackGeom(new T.TorusGeometry(0.135, 0.024, 10, 20));
    const templeGeo = this._trackGeom(new T.BoxGeometry(0.045, 0.04, 0.38));
    const eyeGeo = this._trackGeom(new T.SphereGeometry(0.062, 12, 10));
    const cheekGeo = this._trackGeom(new T.SphereGeometry(0.055, 10, 8));
    const cheekMat = this._mat('#FF9F96', 0.6, 0);

    const bridge = new T.Mesh(this._trackGeom(new T.BoxGeometry(0.11, 0.03, 0.03)), glassesMat);
    bridge.position.set(0, 0.82, 0.41);
    this.playerBodyGroup.add(bridge);

    for (const side of [-1, 1]) {
      const ring = new T.Mesh(frameGeo, glassesMat);
      ring.position.set(side * 0.165, 0.82, 0.40);
      ring.rotation.y = side * 0.18;
      this.playerBodyGroup.add(ring);

      const temple = new T.Mesh(templeGeo, glassesMat);
      temple.position.set(side * 0.41, 0.84, 0.16);
      temple.rotation.y = side * -0.18;
      this.playerBodyGroup.add(temple);

      const eye = new T.Mesh(eyeGeo, eyeMat);
      eye.position.set(side * 0.16, 0.82, 0.38);
      this.playerBodyGroup.add(eye);

      const cheek = new T.Mesh(cheekGeo, cheekMat);
      cheek.scale.set(1.2, 0.7, 0.6);
      cheek.position.set(side * 0.26, 0.68, 0.34);
      this.playerBodyGroup.add(cheek);
    }

    // قبعة التخرج البنفسجية 3D
    this.capGroup = new T.Group();
    this.capGroup.position.set(0, 1.12, 0);
    this.capGroup.rotation.z = 0.08;
    const capCylinder = new T.Mesh(this._trackGeom(new T.CylinderGeometry(0.26, 0.29, 0.18, 20)), capBaseMat);
    capCylinder.castShadow = true;
    this.capGroup.add(capCylinder);

    const mortarboard = new T.Mesh(this._trackGeom(new T.BoxGeometry(0.68, 0.06, 0.68)), capTopMat);
    mortarboard.position.y = 0.10;
    mortarboard.rotation.y = Math.PI / 4;
    mortarboard.castShadow = true;
    this.capGroup.add(mortarboard);
    const capBtn = new T.Mesh(this._trackGeom(new T.SphereGeometry(0.055, 10, 8)), goldMat);
    capBtn.position.y = 0.14;
    this.capGroup.add(capBtn);

    this.tasselPivot = new T.Group();
    this.tasselPivot.position.set(0, 0.14, 0);
    const cord = new T.Mesh(this._trackGeom(new T.CylinderGeometry(0.018, 0.018, 0.30, 8)), capBaseMat);
    cord.position.set(-0.22, -0.10, -0.14);
    cord.rotation.z = -0.7;
    this.tasselPivot.add(cord);
    const tasselTip = new T.Mesh(this._trackGeom(new T.ConeGeometry(0.055, 0.14, 12)), capBaseMat);
    tasselTip.position.set(-0.34, -0.24, -0.14);
    this.tasselPivot.add(tasselTip);
    this.capGroup.add(this.tasselPivot);
    this.playerBodyGroup.add(this.capGroup);

    // مفاصل الأذرع والأرجل 3D المتصلة
    const armGeo = this._trackGeom(new T.CapsuleGeometry(0.11, 0.32, 8, 12));
    const legGeo = this._trackGeom(new T.CapsuleGeometry(0.13, 0.26, 8, 12));
    const handGeo = this._trackGeom(new T.SphereGeometry(0.125, 12, 10));
    const footGeo = this._trackGeom(new T.SphereGeometry(0.15, 12, 10));

    const makeLimb = (isArm) => {
      const pivot = new T.Group();
      const len = isArm ? 0.32 : 0.26;
      const limb = new T.Mesh(isArm ? armGeo : legGeo, clayMat);
      limb.position.y = -len * 0.5;
      limb.castShadow = true;
      pivot.add(limb);

      const endBall = new T.Mesh(isArm ? handGeo : footGeo, clayDarkMat);
      if (!isArm) endBall.scale.set(0.95, 0.72, 1.35);
      endBall.position.set(0, -len - 0.05, isArm ? 0 : 0.06);
      endBall.castShadow = true;
      pivot.add(endBall);
      return pivot;
    };

    this.armL = makeLimb(true);
    this.armL.position.set(-0.44, 0.72, 0);
    this.armL.rotation.z = -0.35;
    this.armR = makeLimb(true);
    this.armR.position.set(0.44, 0.72, 0);
    this.armR.rotation.z = 0.35;

    this.legL = makeLimb(false);
    this.legL.position.set(-0.20, 0.34, 0);
    this.legR = makeLimb(false);
    this.legR.position.set(0.20, 0.34, 0);

    this.playerBodyGroup.add(this.armL, this.armR, this.legL, this.legR);

    // ظل دائري ناعم تحت الشخصية على الأرض
    const shadowGeo = this._trackGeom(new T.CircleGeometry(0.52, 24));
    this.shadowMat = new T.MeshBasicMaterial({ color: 0x4A3B2C, transparent: true, opacity: 0.22 });
    this.playerShadow = new T.Mesh(shadowGeo, this.shadowMat);
    this.playerShadow.rotation.x = -Math.PI / 2;
    this.playerShadow.position.y = 0.05;
    this.scene.add(this.playerShadow);
    this.scene.add(this.playerRoot);
  }

  _createSidePropMesh(kind) {
    const T = this.THREE;
    const g = new T.Group();
    if (kind === 'cactus') {
      const pot = new T.Mesh(this._trackGeom(new T.CylinderGeometry(0.36, 0.28, 0.55, 14)), this._mat('#D88358'));
      pot.position.y = 0.28; pot.castShadow = true;
      const stem = new T.Mesh(this._trackGeom(new T.CapsuleGeometry(0.18, 0.85, 8, 12)), this._mat('#67C77C'));
      stem.position.y = 0.98; stem.castShadow = true;
      const flower = new T.Mesh(this._trackGeom(new T.SphereGeometry(0.11, 10, 8)), this._mat('#FF8FA3'));
      flower.position.y = 1.56;
      g.add(pot, stem, flower);
    } else if (kind === 'pencilCup') {
      const cup = new T.Mesh(this._trackGeom(new T.CylinderGeometry(0.35, 0.30, 0.72, 16)), this._mat('#F8E1C4'));
      cup.position.y = 0.36; cup.castShadow = true;
      g.add(cup);
      [['#5CB8E6', -0.14, 0.9], ['#F3756A', 0, 1.05], ['#FFD15C', 0.14, 0.85]].forEach(([c, ox, h]) => {
        const p = new T.Mesh(this._trackGeom(new T.CylinderGeometry(0.06, 0.06, h, 8)), this._mat(c));
        p.position.set(ox, 0.4 + h * 0.4, 0);
        g.add(p);
      });
    } else if (kind === 'bookStack') {
      const cols = ['#F2796B', '#4AAEE0', '#FFD35C'];
      cols.forEach((col, bi) => {
        const bk = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.1 - bi * 0.14, 0.26, 0.8 - bi * 0.08)), this._mat(col));
        bk.position.set(bi % 2 === 0 ? -0.04 : 0.04, 0.13 + bi * 0.26, 0);
        bk.castShadow = true;
        g.add(bk);
      });
    } else {
      const shelf = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.3, 1.8, 0.75)), this._mat('#E3B182'));
      shelf.position.y = 0.9; shelf.castShadow = true;
      g.add(shelf);
      const bkGeo = this._trackGeom(new T.BoxGeometry(0.26, 0.58, 0.62));
      ['#5FBEE6', '#F37C70', '#FFD15C'].forEach((c, idx) => {
        const bk = new T.Mesh(bkGeo, this._mat(c));
        bk.position.set((idx - 1) * 0.32, 1.32, -0.1);
        g.add(bk);
      });
    }
    return g;
  }

  _createObstacleMesh(kind) {
    const T = this.THREE;
    const g = new T.Group();
    if (kind === 'low') {
      const b1 = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.52, 0.26, 0.48)), this._mat('#4AAEE0'));
      b1.position.y = 0.13; b1.castShadow = true;
      const b2 = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.40, 0.26, 0.44)), this._mat('#F2796B'));
      b2.position.y = 0.39; b2.castShadow = true;
      const rim = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.26, 0.06, 0.46)), this._mat('#FFFFFF'));
      rim.position.y = 0.50;
      g.add(b1, b2, rim);
    } else if (kind === 'high') {
      const poleMat = this._mat('#3A4356');
      const poleGeo = this._trackGeom(new T.CylinderGeometry(0.07, 0.07, 1.5, 10));
      for (const pxOff of [-0.74, 0.74]) {
        const pole = new T.Mesh(poleGeo, poleMat);
        pole.position.set(pxOff, 0.75, 0); pole.castShadow = true;
        g.add(pole);
      }
      const bar = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.75, 0.38, 0.24)), this._mat('#5CC492'));
      bar.position.y = 1.15; bar.castShadow = true;
      g.add(bar);
    } else {
      const shelf = new T.Mesh(this._trackGeom(new T.BoxGeometry(1.48, 1.62, 0.54)), this._mat('#D99A64'));
      shelf.position.y = 0.81; shelf.castShadow = true;
      g.add(shelf);
      const bkGeo = this._trackGeom(new T.BoxGeometry(0.24, 0.46, 0.56));
      ['#59BEE8', '#F47B70', '#FFD35C', '#9E7EE8'].forEach((col, bi) => {
        const bk = new T.Mesh(bkGeo, this._mat(col));
        bk.position.set(-0.45 + bi * 0.30, 1.12, 0);
        g.add(bk);
      });
    }
    return g;
  }

  _buildPools() {
    const T = this.THREE;
    // 1. مسبح عناصر جانبي الطريق
    this.sidePool = { cactus: [], pencilCup: [], bookStack: [], bookshelf: [] };
    for (const kind of Object.keys(this.sidePool)) {
      for (let i = 0; i < 8; i++) {
        const g = this._createSidePropMesh(kind);
        g.visible = false;
        this.scene.add(g);
        this.sidePool[kind].push(g);
      }
    }

    // 2. مسبح العوائق الثلاثة
    this.obstaclePool = { low: [], high: [], full: [] };
    for (const kind of Object.keys(this.obstaclePool)) {
      for (let i = 0; i < 8; i++) {
        const g = this._createObstacleMesh(kind);
        g.visible = false;
        this.scene.add(g);
        this.obstaclePool[kind].push(g);
      }
    }

    // 3. مسبح النجوم والجواهر والمصابيح
    this.collectiblePool = { star: [], gem: [], bulb: [] };
    const gemGeo = this._trackGeom(new T.OctahedronGeometry(0.25, 0));
    const bulbGeo = this._trackGeom(new T.SphereGeometry(0.24, 14, 12));
    const starGeo = this._trackGeom(new T.OctahedronGeometry(0.26, 0));
    for (let i = 0; i < 20; i++) {
      const gMesh = new T.Mesh(gemGeo, this._mat('#52D1F7', 0.2, 0.2));
      gMesh.visible = false; gMesh.castShadow = true; this.scene.add(gMesh);
      this.collectiblePool.gem.push(gMesh);

      const bMesh = new T.Mesh(bulbGeo, this._mat('#FFE478', 0.2, 0.1));
      bMesh.visible = false; bMesh.castShadow = true; this.scene.add(bMesh);
      this.collectiblePool.bulb.push(bMesh);

      const sMesh = new T.Mesh(starGeo, this._mat('#FFD147', 0.25, 0.2));
      sMesh.scale.set(1.1, 1.1, 0.45);
      sMesh.visible = false; sMesh.castShadow = true; this.scene.add(sMesh);
      this.collectiblePool.star.push(sMesh);
    }

    // 4. مسبح الشرارات والجزيئات
    this.particlePool = [];
    const ptGeo = this._trackGeom(new T.SphereGeometry(0.09, 8, 8));
    for (let i = 0; i < 36; i++) {
      const m = new T.MeshBasicMaterial({ color: '#FFF3D6', transparent: true, opacity: 0.9 });
      const pm = new T.Mesh(ptGeo, m);
      pm.visible = false;
      this.scene.add(pm);
      this.particlePool.push(pm);
    }

    // 5. مسبح بوابات الإجابات الثلاث الدائمة (مع لوحات نصية بدون قص)
    this.gateMeshes = [];
    const poleGeo = this._trackGeom(new T.CylinderGeometry(0.055, 0.055, 1.4, 10));
    const boardGeo = this._trackGeom(new T.BoxGeometry(1.48, 0.74, 0.14));
    const poleMat = this._mat('#2E3748');
    for (let idx = 0; idx < 3; idx++) {
      const gg = new T.Group();
      for (const pxOff of [-0.54, 0.54]) {
        const pole = new T.Mesh(poleGeo, poleMat);
        pole.position.set(pxOff, 0.7, 0);
        pole.castShadow = true;
        gg.add(pole);
      }
      const frontMat = new T.MeshBasicMaterial({ color: '#FFFFFF' });
      const sideMat = this._mat('#4BB4D6');
      const board = new T.Mesh(boardGeo, [sideMat, sideMat, sideMat, sideMat, sideMat, frontMat]);
      board.position.y = 1.52;
      board.castShadow = true;
      gg.add(board);
      gg.visible = false;
      this.scene.add(gg);
      this.gateMeshes.push({ group: gg, board, frontMat, lastKey: '' });
    }
  }

  _getSignTexture(text, bgHex) {
    const key = `${text}|${bgHex}`;
    if (this.labelTextures.has(key)) return this.labelTextures.get(key);
    if (this.labelTextures.size > 60) {
      const firstKey = this.labelTextures.keys().next().value;
      this.labelTextures.get(firstKey)?.dispose();
      this.labelTextures.delete(firstKey);
    }

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 240;
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(8, 8, 496, 224, 42);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    // التفاف ذكي للنص العربي إلى سطرين بدون قص غامض
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const clean = String(text || '').trim();
    const words = clean.split(/\s+/);
    let lines = [clean];
    if (clean.length > 13 && words.length >= 2) {
      const mid = Math.ceil(words.length / 2);
      lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
    }
    const fontSize = lines.length > 1 ? 42 : 52;
    ctx.font = `900 ${fontSize}px Cairo, Tajawal, sans-serif`;
    if (lines.length === 1) {
      ctx.fillText(lines[0], 256, 122, 456);
    } else {
      ctx.fillText(lines[0], 256, 86, 456);
      ctx.fillText(lines[1], 256, 158, 456);
    }

    const tex = new this.THREE.CanvasTexture(c);
    tex.colorSpace = this.THREE.SRGBColorSpace;
    this.labelTextures.set(key, tex);
    return tex;
  }

  renderState(state) {
    // 1. تحريك الحواف والخطوط المتقطعة والسحب
    const offset = state.roadScrollZ % 2.4;
    this.curbs.forEach((c, idx) => {
      const row = Math.floor(idx / 2);
      c.position.z = ((row * 2.4 - offset + 57.6) % 57.6) - 4;
    });
    const dashOff = state.roadScrollZ % 2.8;
    this.dashes.forEach((d, idx) => {
      const row = Math.floor(idx / 3);
      d.position.z = ((row * 2.8 - dashOff + 44.8) % 44.8) - 2;
    });
    const tSec = performance.now() * 0.0004;
    this.clouds.forEach((cg) => {
      cg.position.x = cg.userData.baseX + Math.sin(tSec + cg.userData.phase) * 0.65;
    });

    // 2. تحديث موقع الكاميرا واللاعب 3D مع تركيز السلو موشن
    const px = -state.playerX; // عكس X لأن الكاميرا تنظر نحو +Z
    const blend = state.slowMoBlend || 0;
    this.camera.position.x = px * 0.42;
    this.camera.position.y = 2.75 + state.jumpY * 0.25 - blend * 0.14;
    this.camera.position.z = -3.45 + blend * 0.35;
    this.camera.lookAt(px * 0.25, 0.95 + state.jumpY * 0.2, 7.0);

    const isSliding = state.slideTimer > 0;
    const bounce = state.jumpY > 0.02 || isSliding ? 0 : Math.abs(Math.sin(state.runPhase)) * 0.10;
    this.playerRoot.position.set(px, state.jumpY + bounce, 1.2);
    this.playerShadow.position.set(px, 0.05, 1.2);
    const shScale = Math.max(0.45, 1 - state.jumpY * 0.35);
    this.playerShadow.scale.setScalar(shScale);

    const tilt = (state.playerX - state.prevPlayerX) * 1.5;
    const isHappy = state.expression === 'happy';
    const isHurt = state.expression === 'hurt';
    this.playerBodyGroup.rotation.z = Math.max(-0.25, Math.min(0.25, tilt));
    this.playerBodyGroup.rotation.x = isSliding ? -0.32 : isHurt ? -0.22 : isHappy ? 0.12 : 0;
    const sqY = isSliding ? 0.56 : (1 - (state.landSquash || 0));
    const sqX = isSliding ? 1.24 : (1 + (state.landSquash || 0) * 0.5);
    this.playerBodyGroup.scale.set(sqX, sqY, isSliding ? 1.15 : 1);

    const s = Math.sin(state.runPhase);
    this.legL.rotation.x = state.jumpY > 0.05 ? 0.65 : isSliding ? -0.9 : s * 0.95;
    this.legR.rotation.x = state.jumpY > 0.05 ? -0.45 : isSliding ? -0.9 : -s * 0.95;
    this.armL.rotation.x = (state.jumpY > 0.05 || isHappy) ? -1.3 : -s * 0.85;
    this.armR.rotation.x = (state.jumpY > 0.05 || isHappy) ? -1.3 : s * 0.85;
    this.tasselPivot.rotation.z = s * 0.18 + (isHappy ? Math.sin(state.runPhase * 2) * 0.25 : 0);
    this.capGroup.position.y = 1.12 + Math.abs(s) * 0.025;

    // 3. إعادة تدوير مسبح الكائنات (صفر إنشاء جديد أثناء اللعب!)
    for (const arr of Object.values(this.sidePool)) arr.forEach(m => { m.visible = false; });
    for (const arr of Object.values(this.obstaclePool)) arr.forEach(m => { m.visible = false; });
    for (const arr of Object.values(this.collectiblePool)) arr.forEach(m => { m.visible = false; });
    this.particlePool.forEach(m => { m.visible = false; });

    const sideIdx = { cactus: 0, pencilCup: 0, bookStack: 0, bookshelf: 0 };
    for (const sp of state.sideProps) {
      const k = this.sidePool[sp.kind] ? sp.kind : 'bookshelf';
      const mesh = this.sidePool[k][sideIdx[k]++];
      if (!mesh) continue;
      mesh.visible = true;
      mesh.scale.setScalar(1.38);
      mesh.position.set(-sp.side * Math.max(5.5, sp.xOff), 0, sp.z);
    }

    const obsIdx = { low: 0, high: 0, full: 0 };
    for (const o of state.obstacles) {
      const k = this.obstaclePool[o.kind] ? o.kind : 'full';
      const mesh = this.obstaclePool[k][obsIdx[k]++];
      if (!mesh) continue;
      mesh.visible = true;
      mesh.position.set(-[-1.62, 0, 1.62][o.lane], 0, o.z);
    }

    const colIdx = { star: 0, gem: 0, bulb: 0 };
    const bobNow = performance.now() * 0.006;
    for (const c of state.collectibles) {
      const k = this.collectiblePool[c.type] ? c.type : 'star';
      const mesh = this.collectiblePool[k][colIdx[k]++];
      if (!mesh) continue;
      mesh.visible = true;
      const cx = -[-1.62, 0, 1.62][c.lane];
      const y = 0.45 + (c.yOff || 0) + Math.sin(bobNow + c.z) * 0.08;
      mesh.position.set(cx, y, c.z);
      mesh.rotation.y = c.spin;
    }

    if (state.activeGateGroup) {
      const grp = state.activeGateGroup;
      grp.lanes.forEach((gate, idx) => {
        const gm = this.gateMeshes[idx];
        gm.group.visible = true;
        gm.group.position.set(-[-1.62, 0, 1.62][idx], 0, grp.z);
        const texKey = `${gate.text}|${gate.palette.main}`;
        if (gm.lastKey !== texKey) {
          gm.frontMat.map = this._getSignTexture(gate.text, gate.palette.main);
          gm.frontMat.needsUpdate = true;
          const sideM = this._mat(gate.palette.dark);
          gm.board.material[0] = sideM;
          gm.board.material[1] = sideM;
          gm.board.material[2] = sideM;
          gm.board.material[3] = sideM;
          gm.board.material[4] = sideM;
          gm.lastKey = texKey;
        }
      });
    } else {
      this.gateMeshes.forEach(gm => { gm.group.visible = false; });
    }

    for (let i = 0; i < state.particles.length && i < this.particlePool.length; i++) {
      const pt = state.particles[i];
      const pm = this.particlePool[i];
      pm.visible = true;
      pm.position.set(-pt.x, pt.y, pt.z);
      pm.scale.setScalar(Math.max(0.4, pt.size * 11));
      pm.material.color.set(pt.color);
      pm.material.opacity = Math.min(1, pt.life * 2.5);
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.labelTextures.forEach(tex => tex.dispose());
    this.labelTextures.clear();
    this._geoms.forEach(g => g.dispose());
    this._geoms = [];
    this._matCache.forEach(m => m.dispose());
    this._matCache.clear();
    this.shadowMat?.dispose();
    this.particlePool.forEach(p => p.material?.dispose());
    this.gateMeshes.forEach(gm => gm.frontMat?.dispose());
    this.renderer?.dispose();
  }
}
