export default function effect(stage) {
  const { THREE, root } = stage;
  const mat = (color, roughness = 0.75) => new THREE.MeshStandardMaterial({ color, roughness });
  const white = mat('#fff8ee'), black = mat('#1c1b24', 0.6), red = mat('#e0142a', 0.9), cream = mat('#ffffff', 0.9);
  const pink = mat('#ff8fa6'), shiny = mat('#08080c', 0.08), eyeWhite = mat('#ffffff', 0.2);
  const glint = new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 2 });
  const ballGeo = new THREE.SphereGeometry(1, 36, 26);
  const group = (parent, x, y, z) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    parent.add(g);
    return g;
  };
  const ball = (parent, m, x, y, z, sx, sy = sx, sz = sx) => {
    const b = new THREE.Mesh(ballGeo, m);
    b.position.set(x, y, z);
    b.scale.set(sx, sy, sz);
    b.castShadow = true;
    parent.add(b);
    return b;
  };

  const panda = group(root, 2.45, 0, 0.8);
  const body = group(panda, 0, 0, 0);
  ball(body, white, 0, 0.72, 0, 0.56, 0.588, 0.504);
  // black shoulder band
  const band = new THREE.Mesh(new THREE.SphereGeometry(1, 36, 12, 0, Math.PI * 2, 0, 1.12), black);
  band.position.set(0, 0.72, 0);
  band.scale.set(0.572, 0.6, 0.516);
  band.castShadow = true;
  body.add(band);
  ball(body, white, 0, 0.5, -0.5, 0.13);

  // legs and arms
  const legGeo = new THREE.CapsuleGeometry(0.18, 0.12, 8, 20);
  const armGeo = new THREE.CapsuleGeometry(0.14, 0.36, 8, 20);
  const legs = [], arms = [];
  for (const s of [-1, 1]) {
    const leg = group(body, s * 0.28, 0.36, 0.08);
    const l = new THREE.Mesh(legGeo, black);
    l.position.y = -0.1;
    l.castShadow = true;
    leg.add(l);
    ball(leg, black, 0, -0.23, 0.14, 0.19, 0.125, 0.27);
    legs.push(leg);
    const arm = group(body, s * 0.44, 1.0, 0.05);
    const a = new THREE.Mesh(armGeo, black);
    a.position.y = -0.24;
    a.castShadow = true;
    arm.add(a);
    ball(arm, black, 0, -0.46, 0.02, 0.165);
    ball(arm, pink, 0, -0.48, 0.15, 0.075, 0.07, 0.04);
    arms.push(arm);
  }

  // head
  const head = group(body, 0, 1.5, 0);
  ball(head, white, 0, 0, 0, 0.506, 0.437, 0.46);
  const ears = [], eyes = [];
  for (const s of [-1, 1]) {
    const ear = group(head, s * 0.36, 0.3, 0);
    ball(ear, black, s * 0.03, 0.06, 0, 0.17, 0.17, 0.1);
    ball(ear, pink, s * 0.03, 0.06, 0.075, 0.085, 0.085, 0.04);
    ears.push(ear);
    ball(head, black, s * 0.19, 0.04, 0.385, 0.12, 0.155, 0.075).rotation.z = -s * 0.45;
    const eye = group(head, s * 0.175, 0.06, 0.45);
    ball(eye, eyeWhite, 0, 0, 0, 0.085);
    ball(eye, shiny, -s * 0.008, 0, 0.036, 0.066);
    ball(eye, glint, 0.02, 0.028, 0.09, 0.02);
    eyes.push(eye);
    ball(head, pink, s * 0.33, -0.11, 0.315, 0.075, 0.05, 0.04);
  }
  ball(head, white, 0, -0.13, 0.4, 0.195, 0.14, 0.13);
  ball(head, shiny, 0, -0.06, 0.52, 0.06, 0.042, 0.04);
  const smile = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.015, 8, 20, Math.PI), shiny);
  smile.position.set(0, -0.135, 0.53);
  smile.rotation.z = Math.PI;
  head.add(smile);
  ball(head, mat('#ff4d6a', 0.4), 0, -0.2, 0.505, 0.042, 0.04, 0.025);

  // knitted scarf: rows of slanted stitches over a ring
  const scarf = group(body, 0, 1.14, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.09, 14, 48), red);
  ring.rotation.x = Math.PI / 2;
  ring.castShadow = true;
  scarf.add(ring);
  const cols = 48, rows = 10;
  const knit = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), mat('#ffffff', 0.95), cols * rows);
  const d = new THREE.Object3D();
  const cRed = new THREE.Color('#e0142a'), cWhite = new THREE.Color('#ffffff');
  d.rotation.order = 'YXZ';
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i / cols * Math.PI * 2, b = j / rows * Math.PI * 2, r = 0.42 + Math.cos(b) * 0.09;
    d.position.set(Math.sin(a) * r, Math.sin(b) * 0.09, Math.cos(a) * r);
    d.rotation.set(-b, a, i % 2 ? 0.5 : -0.5);
    d.scale.set(0.03, 0.042, 0.024);
    d.updateMatrix();
    knit.setMatrixAt(i * rows + j, d.matrix);
    knit.setColorAt(i * rows + j, i % 8 > 4 ? cWhite : cRed);
  }
  knit.castShadow = true;
  scarf.add(knit);
  ball(scarf, red, 0.17, -0.03, 0.46, 0.1, 0.095, 0.08);
  const tails = [];
  const fringeGeo = new THREE.CapsuleGeometry(0.014, 0.06, 4, 8);
  for (let k = 0; k < 2; k++) {
    const tail = group(scarf, 0.13 + k * 0.1, -0.08, 0.49 + k * 0.025);
    const n = 6 + k * 2;
    for (let i = 0; i < n; i++) ball(tail, i % 3 === 2 ? cream : red, 0, -0.03 - i * 0.05, 0.01, 0.085, 0.036, 0.04);
    for (let i = -2; i <= 2; i++) {
      const f = new THREE.Mesh(fringeGeo, cream);
      f.position.set(i * 0.032, -0.05 - n * 0.05, 0.01);
      tail.add(f);
    }
    tails.push(tail);
  }

  return {
    update(dt, t) {
      const p = t * 4.6;                       // one landing every PI
      const side = Math.sin(p), air = Math.abs(Math.cos(p));
      const squash = Math.pow(1 - air, 3);
      panda.position.x = 2.45 + side * 0.38;
      panda.position.y = air * 0.26;
      body.scale.set(1 + squash * 0.12, 1 - squash * 0.15 + air * 0.04, 1 + squash * 0.12);
      body.rotation.z = -side * 0.16;
      // a happy twirl every few seconds
      const c = t % 7, u = Math.min(Math.max((c - 5.6) / 1.2, 0), 1);
      panda.rotation.y = -0.15 + side * 0.18 + u * u * (3 - 2 * u) * Math.PI * 2;
      head.rotation.z = Math.sin(p - 0.7) * 0.2;
      head.rotation.x = Math.sin(p * 2 - 0.5) * 0.07;
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        arms[i].rotation.z = s * (1.75 + Math.sin(p + (i ? 0 : Math.PI)) * 0.65 + Math.sin(p * 2) * 0.15);
        arms[i].rotation.x = -0.25 + Math.sin(p * 2 + i) * 0.2;
        legs[i].rotation.z = s * air * 0.3;
        legs[i].rotation.x = -Math.max(0, -s * side) * 0.55;
        ears[i].rotation.z = Math.sin(p * 2 - 1 + i * 0.5) * 0.18;
        const blink = t % 3.1;
        eyes[i].scale.y = blink < 0.14 ? 0.12 : 1;
        tails[i].rotation.z = Math.sin(p - 1 - i * 0.4) * 0.4;
        tails[i].rotation.x = -0.1 - air * 0.35;
      }
    },
    dispose() {}
  };
}