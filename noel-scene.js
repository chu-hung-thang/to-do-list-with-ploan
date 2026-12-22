(function () {
  let renderer = null;
  let scene = null;
  let camera = null;
  let animId = null;
  let canvasEl = null;
  let skyEl = null;
  let snowNear = null;
  let snowFar = null;
  let snowNearVel = [];
  let snowFarVel = [];
  let treeGroup = null;
  let lights = [];
  let starGroup = null;
  let treeGlowLight = null;
  let onResizeHandler = null;

  function createCircleTexture(innerColor, outerColor) {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");
    const grad = ctx.createRadialGradient(
      size / 2,
      size / 2,
      0,
      size / 2,
      size / 2,
      size / 2
    );
    grad.addColorStop(0, innerColor);
    grad.addColorStop(0.45, outerColor);
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return new window.THREE.CanvasTexture(c);
  }

  function createStarShape(outerR, innerR, points) {
    const shape = new window.THREE.Shape();
    const step = Math.PI / points;
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = i * step - Math.PI / 2;
      const x = Math.cos(a) * r;
      const y = -Math.sin(a) * r;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    return shape;
  }

  function createSkyOverlay() {
    if (skyEl) return skyEl;
    skyEl = document.createElement("div");
    skyEl.id = "noelSky";
    skyEl.className = "noel-sky";
    skyEl.setAttribute("aria-hidden", "true");
    skyEl.innerHTML = `
      <div class="noel-moon"></div>
      <svg class="noel-garland-svg" viewBox="0 0 1200 70" preserveAspectRatio="none">
        <path d="M0,8 Q150,52 300,12 Q450,52 600,12 Q750,52 900,12 Q1050,52 1200,8" fill="none" stroke="rgba(253,224,71,0.4)" stroke-width="2"/>
      </svg>
      <div class="noel-lights-garland">
        <span class="bulb gold"></span>
        <span class="bulb red"></span>
        <span class="bulb warm"></span>
        <span class="bulb green"></span>
        <span class="bulb gold"></span>
        <span class="bulb red"></span>
        <span class="bulb warm"></span>
        <span class="bulb green"></span>
        <span class="bulb gold"></span>
        <span class="bulb red"></span>
        <span class="bulb warm"></span>
        <span class="bulb green"></span>
      </div>
    `;
    document.body.appendChild(skyEl);
    return skyEl;
  }

  function buildRealisticTree(THREE) {
    const group = new THREE.Group();

    // Đồi tuyết mềm dưới gốc cây
    const moundGeo = new THREE.SphereGeometry(3.4, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
    moundGeo.scale(1, 0.22, 1);
    const moundMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.92,
      metalness: 0.05
    });
    const mound = new THREE.Mesh(moundGeo, moundMat);
    mound.position.y = -0.08;
    group.add(mound);

    // Thân cây gỗ sần nhẹ
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.42, 5.4, 14);
    const trunkMat = new THREE.MeshStandardMaterial({
      color: 0x4a2e1b,
      roughness: 0.95
    });
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 2.7;
    group.add(trunk);

    // Các tầng cành thông 3D tỏa tròn tự nhiên
    const pineColors = [0x0b3b24, 0x115132, 0x14532d, 0x166534, 0x15803d];
    const pineMats = pineColors.map(
      (c) =>
        new THREE.MeshStandardMaterial({
          color: c,
          roughness: 0.78,
          metalness: 0.04
        })
    );
    const snowTipMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.85
    });

    const branchGeo = new THREE.ConeGeometry(0.42, 1.45, 7);
    branchGeo.translate(0, 0.65, 0);
    branchGeo.rotateX(Math.PI / 2); // Hướng dọc trục +Z

    const snowCapGeo = new THREE.ConeGeometry(0.28, 0.85, 6);
    snowCapGeo.translate(0, 0.4, 0);
    snowCapGeo.rotateX(Math.PI / 2);

    const levels = 13;
    const ornamentGeo = new THREE.SphereGeometry(0.115, 16, 16);
    const ornamentMats = [
      new THREE.MeshStandardMaterial({ color: 0xe11d48, metalness: 0.78, roughness: 0.16 }),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.15 }),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, metalness: 0.65, roughness: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, metalness: 0.75, roughness: 0.18 })
    ];

    for (let lvl = 0; lvl < levels; lvl++) {
      const t = lvl / (levels - 1); // 0 ở đáy -> 1 ở đỉnh
      const y = 1.05 + t * 4.55;
      const maxR = 2.25 * (1 - t * 0.84);
      const count = Math.max(5, Math.round(15 * (1 - t * 0.65)));
      const levelScale = 1.05 - t * 0.58;

      for (let b = 0; b < count; b++) {
        const angle = (b / count) * Math.PI * 2 + lvl * 0.55 + (Math.random() - 0.5) * 0.18;
        const branchHolder = new THREE.Group();
        branchHolder.position.set(0, y, 0);
        branchHolder.rotation.y = angle;

        // Cành chính hướng ra ngoài và hơi rủ xuống
        const mat = pineMats[(lvl + b) % pineMats.length];
        const branch = new THREE.Mesh(branchGeo, mat);
        branch.scale.set(levelScale, levelScale, levelScale * (0.95 + Math.random() * 0.25));
        branch.rotation.x = 0.24 + (1 - t) * 0.16;
        branchHolder.add(branch);

        // Nhánh phụ tạo độ dày tự nhiên
        const subLeft = new THREE.Mesh(branchGeo, pineMats[(lvl + b + 1) % pineMats.length]);
        subLeft.scale.set(levelScale * 0.65, levelScale * 0.65, levelScale * 0.78);
        subLeft.position.set(-0.12 * levelScale, -0.05, 0.28 * levelScale);
        subLeft.rotation.set(0.28, -0.38, 0);
        branchHolder.add(subLeft);

        const subRight = new THREE.Mesh(branchGeo, pineMats[(lvl + b + 2) % pineMats.length]);
        subRight.scale.set(levelScale * 0.65, levelScale * 0.65, levelScale * 0.78);
        subRight.position.set(0.12 * levelScale, -0.05, 0.28 * levelScale);
        subRight.rotation.set(0.28, 0.38, 0);
        branchHolder.add(subRight);

        // Phủ tuyết nhẹ trên đầu một số cành
        if ((lvl + b) % 2 === 0) {
          const snowCap = new THREE.Mesh(snowCapGeo, snowTipMat);
          snowCap.scale.set(levelScale * 0.75, levelScale * 0.45, levelScale * 0.8);
          snowCap.position.set(0, 0.06 * levelScale, 0.52 * levelScale);
          snowCap.rotation.x = 0.24 + (1 - t) * 0.16;
          branchHolder.add(snowCap);
        }

        // Quả châu 3D kim loại treo ở đầu cành ngoài
        if (lvl < levels - 1 && (lvl + b) % 3 === 0) {
          const orb = new THREE.Mesh(
            ornamentGeo,
            ornamentMats[(lvl + b) % ornamentMats.length]
          );
          const dist = maxR * 0.88;
          orb.position.set(0, -0.26 * levelScale, dist);
          branchHolder.add(orb);
        }

        group.add(branchHolder);
      }
    }

    // Dây kim tuyến vàng xoắn 3D quanh cây
    const spiralPoints = [];
    const spiralSteps = 90;
    for (let i = 0; i <= spiralSteps; i++) {
      const t = i / spiralSteps;
      const y = 1.0 + t * 4.55;
      const r = 2.28 * (1 - t * 0.82) + 0.08;
      const a = t * Math.PI * 10;
      spiralPoints.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    const spiralCurve = new THREE.CatmullRomCurve3(spiralPoints);
    const garlandGeo = new THREE.TubeGeometry(spiralCurve, 100, 0.032, 8, false);
    const garlandMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.45,
      metalness: 0.8,
      roughness: 0.2
    });
    const garland = new THREE.Mesh(garlandGeo, garlandMat);
    group.add(garland);

    // Hộp quà 3D có nơ ruy-băng dưới gốc cây
    const gifts = [
      { x: -1.15, z: 0.95, w: 0.56, h: 0.46, d: 0.56, boxColor: 0xe11d48, ribColor: 0xfacc15 },
      { x: 1.05, z: 0.9, w: 0.5, h: 0.56, d: 0.5, boxColor: 0x1d4ed8, ribColor: 0xfef08a },
      { x: -0.35, z: 1.38, w: 0.44, h: 0.36, d: 0.44, boxColor: 0xf59e0b, ribColor: 0xffffff },
      { x: 0.48, z: 1.32, w: 0.4, h: 0.34, d: 0.4, boxColor: 0x15803d, ribColor: 0xf43f5e }
    ];
    gifts.forEach((g) => {
      const gift = new THREE.Group();
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(g.w, g.h, g.d),
        new THREE.MeshStandardMaterial({ color: g.boxColor, roughness: 0.35, metalness: 0.1 })
      );
      gift.add(box);

      const ribMat = new THREE.MeshStandardMaterial({
        color: g.ribColor,
        roughness: 0.25,
        metalness: 0.6
      });
      const rib1 = new THREE.Mesh(new THREE.BoxGeometry(g.w + 0.02, g.h + 0.02, g.d * 0.18), ribMat);
      const rib2 = new THREE.Mesh(new THREE.BoxGeometry(g.w * 0.18, g.h + 0.02, g.d + 0.02), ribMat);
      gift.add(rib1);
      gift.add(rib2);

      gift.position.set(g.x, 0.22 + g.h / 2, g.z);
      gift.rotation.y = Math.random() * 0.7;
      group.add(gift);
    });

    // Ngôi sao 5 cánh vàng phát sáng trên đỉnh
    starGroup = new THREE.Group();
    starGroup.position.y = 6.02;

    const starShape = createStarShape(0.42, 0.19, 5);
    const starGeo = new THREE.ExtrudeGeometry(starShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.035,
      bevelSegments: 3
    });
    starGeo.center();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.95,
      metalness: 0.7,
      roughness: 0.2
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starGroup.add(starMesh);

    const glowTex = createCircleTexture(
      "rgba(254, 240, 138, 0.95)",
      "rgba(250, 204, 21, 0.28)"
    );
    const starHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        transparent: true,
        blending: THREE.AdditiveBlending
      })
    );
    starHalo.scale.set(2.1, 2.1, 1);
    starGroup.add(starHalo);
    group.add(starGroup);

    // Đèn bokeh lấp lánh dọc theo dây xoắn
    lights = [];
    const lightColors = [
      { hex: 0xfef08a, glow: "rgba(254,240,138,0.88)" },
      { hex: 0xfb7185, glow: "rgba(251,113,133,0.88)" },
      { hex: 0x38bdf8, glow: "rgba(56,189,248,0.88)" },
      { hex: 0xfacc15, glow: "rgba(250,204,21,0.88)" }
    ];
    const totalLights = 68;
    for (let i = 0; i < totalLights; i++) {
      const t = i / totalLights;
      const y = 1.05 + t * 4.55;
      const radius = 2.3 * (1 - t * 0.82) + 0.14;
      const angle = t * Math.PI * 10 + 0.2;
      const palette = lightColors[i % lightColors.length];

      const spriteTex = createCircleTexture("#ffffff", palette.glow);
      const spriteMat = new THREE.SpriteMaterial({
        map: spriteTex,
        color: palette.hex,
        transparent: true,
        blending: THREE.AdditiveBlending
      });
      const bulb = new THREE.Sprite(spriteMat);
      bulb.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      bulb.userData = {
        phase: Math.random() * Math.PI * 2,
        speed: 2.0 + Math.random() * 2.5,
        baseSize: 0.34 + Math.random() * 0.18
      };
      group.add(bulb);
      lights.push(bulb);
    }

    return group;
  }

  function initThree() {
    if (typeof window.THREE === "undefined") {
      return false;
    }

    const THREE = window.THREE;

    canvasEl = document.createElement("canvas");
    canvasEl.id = "noelCanvas";
    canvasEl.className = "noel-canvas";
    document.body.appendChild(canvasEl);

    renderer = new THREE.WebGLRenderer({
      canvas: canvasEl,
      alpha: true,
      antialias: true
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(
      40,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    camera.position.set(0, 1.8, 11.8);
    camera.lookAt(0, 1.1, -1.5);

    const ambientLight = new THREE.AmbientLight(0xcbd5e1, 0.75);
    scene.add(ambientLight);

    const moonLight = new THREE.DirectionalLight(0x93c5fd, 0.85);
    moonLight.position.set(-6, 8, -4);
    scene.add(moonLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.15);
    keyLight.position.set(5, 7, 7);
    scene.add(keyLight);

    treeGlowLight = new THREE.PointLight(0xfde047, 1.8, 14);
    treeGlowLight.position.set(2.5, 2.2, 2.2);
    scene.add(treeGlowLight);

    treeGroup = buildRealisticTree(THREE);
    const isMobile = window.innerWidth <= 768;
    treeGroup.position.set(isMobile ? 0 : 3.5, -2.05, -1.5);
    treeGroup.scale.setScalar(isMobile ? 0.84 : 1.0);
    scene.add(treeGroup);

    // Tuyết rơi mềm mại 2 lớp (gần + xa)
    const snowTex = createCircleTexture(
      "rgba(255, 255, 255, 1)",
      "rgba(224, 242, 254, 0.45)"
    );

    function createSnowLayer(count, size, opacity, speedMin, speedMax) {
      const positions = new Float32Array(count * 3);
      const vels = [];
      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 22;
        positions[i * 3 + 1] = Math.random() * 16 - 5;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 10;
        vels.push({
          y: speedMin + Math.random() * (speedMax - speedMin),
          xPhase: Math.random() * Math.PI * 2,
          xAmp: 0.004 + Math.random() * 0.007
        });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      const mat = new THREE.PointsMaterial({
        map: snowTex,
        size: size,
        transparent: true,
        opacity: opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      });
      const points = new THREE.Points(geo, mat);
      scene.add(points);
      return { points, vels };
    }

    const near = createSnowLayer(160, 0.24, 0.9, 0.02, 0.036);
    const far = createSnowLayer(240, 0.13, 0.65, 0.01, 0.02);
    snowNear = near.points;
    snowNearVel = near.vels;
    snowFar = far.points;
    snowFarVel = far.vels;

    onResizeHandler = function () {
      if (!renderer || !camera) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);

      if (treeGroup) {
        const mobile = window.innerWidth <= 768;
        treeGroup.position.x = mobile ? 0 : 3.5;
        treeGroup.scale.setScalar(mobile ? 0.84 : 1.0);
      }
    };
    window.addEventListener("resize", onResizeHandler);

    return true;
  }

  function updateSnow(points, vels, t) {
    if (!points) return;
    const posAttr = points.geometry.getAttribute("position");
    const arr = posAttr.array;
    for (let i = 0; i < vels.length; i++) {
      const v = vels[i];
      arr[i * 3 + 1] -= v.y;
      arr[i * 3] += Math.sin(t * 1.4 + v.xPhase) * v.xAmp;
      if (arr[i * 3 + 1] < -6) {
        arr[i * 3 + 1] = 9;
        arr[i * 3] = (Math.random() - 0.5) * 22;
      }
    }
    posAttr.needsUpdate = true;
  }

  function animate(now) {
    animId = requestAnimationFrame(animate);
    const t = now * 0.001;

    if (treeGroup) {
      treeGroup.rotation.y = t * 0.16;
    }

    if (treeGlowLight) {
      treeGlowLight.intensity = 1.6 + Math.sin(t * 2.4) * 0.35;
    }

    if (starGroup) {
      starGroup.rotation.y = -t * 0.8;
      const pulse = 1 + Math.sin(t * 3.0) * 0.1;
      starGroup.scale.set(pulse, pulse, pulse);
    }

    for (let i = 0; i < lights.length; i++) {
      const bulb = lights[i];
      const { phase, speed, baseSize } = bulb.userData;
      const factor = 0.65 + 0.7 * Math.abs(Math.sin(t * speed + phase));
      bulb.scale.setScalar(baseSize * factor);
      bulb.material.opacity = 0.55 + 0.45 * Math.abs(Math.sin(t * speed + phase));
    }

    updateSnow(snowNear, snowNearVel, t);
    updateSnow(snowFar, snowFarVel, t);

    if (renderer && scene && camera) {
      renderer.render(scene, camera);
    }
  }

  function start() {
    createSkyOverlay();
    skyEl.hidden = false;

    if (!renderer) {
      const ok = initThree();
      if (!ok) return;
    } else if (canvasEl) {
      canvasEl.hidden = false;
    }

    if (!animId) {
      animId = requestAnimationFrame(animate);
    }
  }

  function stop() {
    if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
    if (canvasEl) {
      canvasEl.hidden = true;
    }
    if (skyEl) {
      skyEl.hidden = true;
    }
  }

  window.NOEL_SCENE = { start, stop };

  if (document.documentElement.getAttribute("data-theme") === "noel") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start);
    } else {
      start();
    }
  }
})();
