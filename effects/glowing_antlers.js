export default function effect(stage) {
  const { THREE, head } = stage;
  const all = new THREE.Group();
  head.add(all);

  const antlerMat = new THREE.MeshStandardMaterial({ color: '#9a5a2b', roughness: 0.55, emissive: '#5a2a0c', emissiveIntensity: 0.35 });
  const bandMat = new THREE.MeshStandardMaterial({ color: '#7a3d1a', roughness: 0.7 });
  const wireMat = new THREE.MeshStandardMaterial({ color: '#1f6b35', roughness: 0.5 });

  // Four blinking groups: two warm white, two red
  const bulbMats = ['#ffc987', '#ff2418', '#ffc987', '#ff2418'].map((c) =>
    new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.5, roughness: 0.3 }));
  const bulbGeo = new THREE.SphereGeometry(0.052, 16, 12);
  bulbGeo.scale(1, 1.25, 1);

  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // Tube that narrows toward its tip
  function branch(points, r0, r1) {
    const curve = new THREE.CatmullRomCurve3(points);
    const seg = 28, rad = 12;
    const geo = new THREE.TubeGeometry(curve, seg, 1, rad, false);
    const p = geo.attributes.position;
    const c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= seg; i++) {
      curve.getPointAt(i / seg, c);
      const r = r0 + (r1 - r0) * (i / seg);
      for (let j = 0; j <= rad; j++) {
        const k = i * (rad + 1) + j;
        v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c);
        p.setXYZ(k, v.x, v.y, v.z);
      }
    }
    p.needsUpdate = true;
    return { curve, geo, r0, r1, tip: new THREE.SphereGeometry(r1, 12, 10) };
  }

  const branches = [
    branch([V(0.46, 0.3, 0), V(0.7, 0.52, 0), V(1.02, 0.78, 0), V(1.18, 1.12, 0.02), V(1.08, 1.5, 0.05)], 0.095, 0.04),
    branch([V(0.68, 0.5, 0), V(0.68, 0.72, 0.08), V(0.6, 0.98, 0.14)], 0.065, 0.032),
    branch([V(0.98, 0.74, 0), V(0.9, 0.98, 0.05), V(0.82, 1.28, 0.08)], 0.065, 0.032),
    branch([V(1.0, 0.76, 0), V(1.24, 0.82, 0.03), V(1.46, 1.02, 0.06)], 0.065, 0.032),
    branch([V(1.17, 1.1, 0.02), V(1.32, 1.22, 0.04), V(1.42, 1.44, 0.06)], 0.055, 0.03)
  ];
  const lightSpots = [[0.2, 0.4, 0.6, 0.8, 1], [0.55, 1], [0.5, 1], [0.55, 1], [1]];

  const sides = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.46, 0.3, 0);
    const g = new THREE.Group();
    g.scale.x = s;
    g.position.set(-s * 0.46, -0.3, 0);
    pivot.add(g);
    all.add(pivot);
    sides.push({ pivot, s });
    let n = s > 0 ? 0 : 1;
    branches.forEach((b, bi) => {
      const m = new THREE.Mesh(b.geo, antlerMat);
      m.castShadow = true;
      g.add(m);
      const tip = new THREE.Mesh(b.tip, antlerMat);
      tip.position.copy(b.curve.getPointAt(1));
      g.add(tip);
      for (const u of lightSpots[bi]) {
        const bulb = new THREE.Mesh(bulbGeo, bulbMats[n++ % 4]);
        bulb.position.copy(b.curve.getPointAt(u));
        if (u === 1) bulb.position.y += 0.05;
        else bulb.position.z += b.r0 + (b.r1 - b.r0) * u + 0.025;
        g.add(bulb);
      }
    });
    // Green light string winding around the main beam
    const pts = [];
    for (let i = 0; i <= 60; i++) {
      const u = 0.08 + 0.88 * i / 60, a = i / 60 * Math.PI * 10;
      const q = branches[0].curve.getPointAt(u);
      const r = 0.095 - 0.055 * u + 0.012;
      q.x += Math.cos(a) * r;
      q.z += Math.sin(a) * r;
      pts.push(q);
    }
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 140, 0.011, 6, false), wireMat));
    const base = new THREE.Mesh(new THREE.SphereGeometry(0.13, 20, 14), bandMat);
    base.position.set(0.48, 0.32, 0);
    base.scale.y = 0.8;
    g.add(base);
  }

  const glow = new THREE.PointLight('#ffb070', 1.5, 4, 2);
  glow.position.set(0, 1.2, 0.9);
  all.add(glow);

  return {
    update(dt, t) {
      const k = Math.min(1, t / 0.8);
      const pop = k >= 1 ? 1 : 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);
      const voice = stage.audioLevel();
      for (const { pivot, s } of sides) {
        pivot.scale.setScalar(Math.max(0.01, pop));
        pivot.rotation.z = s * (Math.sin(t * 2.1 + s * 0.4) * 0.025 + voice * 0.05);
        pivot.rotation.x = Math.sin(t * 1.6 + s) * 0.03;
      }
      let sum = 0;
      for (let i = 0; i < 4; i++) {
        const w = 0.5 + 0.5 * Math.sin(t * 2.4 + i * Math.PI / 2);
        const e = w * w * (3 - 2 * w);
        bulbMats[i].emissiveIntensity = 0.5 + e * 2.8 + voice * 0.5;
        sum += e;
      }
      glow.intensity = (0.8 + sum * 0.3) * k;
    },
    dispose() {}
  };
}
