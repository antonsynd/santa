import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** Last touch on every frame: a warm and cool grade, a vignette, fine grain, and the snow flurry between scenes. */
export function createFinish() {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, aspect: { value: 1.78 }, flurry: { value: 0 }, vignette: { value: 0.34 } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float time, aspect, flurry, vignette;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fb(vec2 p){ return n(p)*.55+n(p*2.1)*.28+n(p*4.3)*.17; }
      float flakes(vec2 p, float s){ vec2 g=floor(p*s), f=fract(p*s)-.5; float r=h(g); f+=vec2(r-.5,h(g+7.)-.5)*.6; return smoothstep(.16*r+.05,.0,length(f))*step(.45,r); }
      void main(){
        vec2 c = (u-.5)*vec2(aspect,1.); float d = length(c);
        vec2 q = u;
        if (flurry > .001) { float a = flurry*flurry*.5*smoothstep(1.2,.0,d); float s=sin(a), k=cos(a); vec2 r=mat2(k,-s,s,k)*c; q = r/vec2(aspect,1.)+.5; }
        vec3 col = texture2D(tDiffuse, clamp(q, .001, .999)).rgb;
        float l = dot(col, vec3(.299,.587,.114));
        col = mix(vec3(l), col, 1.07);
        col += mix(vec3(-.004,.002,.016), vec3(.016,.005,-.012), smoothstep(.12,.8,l));
        col = mix(col, col*col*(3.-2.*col), .16);
        col *= 1. - vignette*smoothstep(.45,1.15,d);
        if (flurry > .001) {
          float ang = atan(c.y,c.x) + (1.-d)*1.6*flurry + time*1.7; vec2 sp = vec2(cos(ang),sin(ang))*d;
          float cloud = fb(sp*3.2+time*.6);
          float cover = smoothstep(1.-flurry*1.35, 1.12-flurry*.75, cloud*.75+.35*flurry);
          float fl = flakes(sp+time*.1,9.)+flakes(sp*1.3-time*.14,17.)*.8+flakes(sp*1.1+time*.2,31.)*.6;
          col = mix(col, mix(vec3(.80,.88,.98), vec3(1.), cloud), clamp(cover,0.,1.));
          col += fl*flurry*.55;
        }
        col += (h(u*vec2(1920.,1080.)+fract(time)*61.)-.5)*.018;
        gl_FragColor = vec4(col,1.);
      }`,
  });
  return pass;
}

/** A soft dark patch, so things stand on the ground instead of hovering over it. */
let blob: THREE.CanvasTexture | null = null;
export function contact(w: number, d: number, opacity = 0.42) {
  if (!blob) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const x = c.getContext('2d')!, g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.45, 'rgba(0,0,0,.62)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    blob = new THREE.CanvasTexture(c);
  }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blob.clone(), color: '#0a1430', transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.012; m.renderOrder = 1;
  return m;
}
