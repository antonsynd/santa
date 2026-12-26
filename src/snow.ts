import * as THREE from 'three';

const COUNT = 9000;

/** Falling snow, moved entirely on the GPU. Near flakes are big and soft, far ones small. */
export function createSnow() {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(COUNT * 3), seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 34; pos[i * 3 + 1] = Math.random() * 14; pos[i * 3 + 2] = 7.5 - Math.random() ** 0.8 * 30;
    seed[i] = Math.random();
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, px: { value: 1 }, wind: { value: 0.5 } },
    vertexShader: `attribute float seed; uniform float time, px, wind; varying float a;
      void main(){ vec3 p = position; float sp = .55 + seed*.75;
        p.y = mod(p.y - time*sp, 14.) - .3;
        p.x += sin(time*(.4+seed*.6)+seed*40.)*.5 + wind*sin(time*.13)*2.;
        p.z += cos(time*(.3+seed*.5)+seed*70.)*.3;
        vec4 v = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*v;
        float d = -v.z; float edge = smoothstep(.3,.8,abs(gl_Position.x/gl_Position.w)); // big soft flakes stay out of Santa's face
        gl_PointSize = clamp((.014+seed*.026)*1500.*px/d, 1., mix(5.,24.,edge)*px);
        a = (.35+seed*.6)*smoothstep(.6,2.4,d)*smoothstep(34.,14.,d)*smoothstep(-.3,.2,p.y); }`,
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord-.5); gl_FragColor = vec4(vec3(1.02,1.05,1.12), a*smoothstep(.5,.08,r)); }',
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  points.renderOrder = 5;
  let shown = 0;
  return {
    object: points,
    amount: 0.5,
    update(dt: number, t: number) {
      m.uniforms.time.value = t;
      m.uniforms.px.value = Math.min(window.devicePixelRatio, 2) * (window.innerHeight / 1080);
      shown += (this.amount - shown) * Math.min(1, dt * 1.5);
      m.uniforms.wind.value = shown;
      g.setDrawRange(0, Math.floor(COUNT * shown));
    },
    dispose() { g.dispose(); m.dispose(); points.removeFromParent(); },
  };
}
