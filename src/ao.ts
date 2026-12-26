import * as THREE from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const quad = 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy,1.,1.); }';

/** Soft shade where surfaces meet: under the beard, between presents, where walls stand in the snow. */
export class ShadePass extends Pass {
  private solid = new THREE.WebGLRenderTarget(1, 1, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  private shade = new THREE.WebGLRenderTarget(1, 1);
  private normals = new THREE.MeshNormalMaterial();
  private black = new THREE.Color(0);
  private was = new THREE.Color();
  private look = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { nor: { value: this.solid.texture }, dep: { value: this.solid.depthTexture }, proj: { value: new THREE.Matrix4() }, inv: { value: new THREE.Matrix4() }, radius: { value: 0.42 } },
    vertexShader: quad,
    fragmentShader: `varying vec2 u; uniform sampler2D nor, dep; uniform mat4 proj, inv; uniform float radius;
      vec3 at(vec2 p){ vec4 v = inv*vec4(vec3(p,texture2D(dep,p).r)*2.-1.,1.); return v.xyz/v.w; }
      void main(){
        if (texture2D(dep,u).r > .99999) { gl_FragColor = vec4(1.); return; }
        vec3 p = at(u), n = normalize(texture2D(nor,u).xyz*2.-1.);
        float a0 = 6.2832*fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), sum = 0.;
        vec3 t = normalize(abs(n.y)<.9 ? cross(n,vec3(0,1,0)) : cross(n,vec3(1,0,0))), b = cross(n,t);
        for (int i=0;i<14;i++) { float k=(float(i)+.5)/14., a=a0+float(i)*2.39996, r=sqrt(k), z=sqrt(1.-k*.92);
          vec3 q = p + n*.012 + (t*cos(a)*r + b*sin(a)*r + n*z)*radius*mix(.12,1.,k*k);
          vec4 s = proj*vec4(q,1.); vec2 w = s.xy/s.w*.5+.5; float d = at(w).z - q.z;
          sum += step(.015,d)*smoothstep(radius*2.2,radius*.5,d); }
        gl_FragColor = vec4(vec3(mix(1.-sum/14.,1.,smoothstep(16.,34.,-p.z))),1.); }`,
  });
  private blend = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, toneMapped: false,
    uniforms: { img: { value: null as THREE.Texture | null }, sh: { value: this.shade.texture }, dep: { value: this.solid.depthTexture }, px: { value: new THREE.Vector2() }, near: { value: 0.1 }, far: { value: 400 } },
    vertexShader: quad,
    fragmentShader: `varying vec2 u; uniform sampler2D img, sh, dep; uniform vec2 px; uniform float near, far;
      float z(vec2 p){ float d = texture2D(dep,p).r; return near*far/(far-d*(far-near)); }
      void main(){ vec4 c = texture2D(img,u); float z0=z(u), s=0., w=0.;
        for (int y=-2;y<2;y++) for (int x=-2;x<2;x++) { vec2 q=u+(vec2(x,y)+.5)*px; float k=exp(-abs(z(q)-z0)*9.); s+=texture2D(sh,q).r*k; w+=k; }
        float a = w>.001 ? s/w : 1.; a = pow(a,1.5);
        a = mix(a,1.,smoothstep(.9,1.8,max(c.r,max(c.g,c.b)))); // things that glow have no dark corners
        gl_FragColor = vec4(c.rgb*mix(vec3(.30,.22,.34),vec3(1.),a),c.a); }`,
  });
  private q = new FullScreenQuad();
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  constructor(scene: THREE.Scene, camera: THREE.PerspectiveCamera) { super(); this.scene = scene; this.camera = camera; }
  setSize(w: number, h: number) {
    const a = Math.max(1, Math.round(w / 2)), b = Math.max(1, Math.round(h / 2));
    this.solid.setSize(a, b); this.shade.setSize(a, b); this.blend.uniforms.px.value.set(1 / a, 1 / b);
  }
  render(r: THREE.WebGLRenderer, out: THREE.WebGLRenderTarget, img: THREE.WebGLRenderTarget) {
    r.getClearColor(this.was); const alpha = r.getClearAlpha(), over = this.scene.overrideMaterial;
    this.scene.overrideMaterial = this.normals; r.setClearColor(this.black, 1);
    r.setRenderTarget(this.solid); r.clear(); r.render(this.scene, this.camera);
    this.scene.overrideMaterial = over; r.setClearColor(this.was, alpha);
    this.look.uniforms.proj.value.copy(this.camera.projectionMatrix); this.look.uniforms.inv.value.copy(this.camera.projectionMatrixInverse);
    this.q.material = this.look; r.setRenderTarget(this.shade); this.q.render(r);
    this.blend.uniforms.img.value = img.texture; this.blend.uniforms.near.value = this.camera.near; this.blend.uniforms.far.value = this.camera.far;
    this.q.material = this.blend; r.setRenderTarget(this.renderToScreen ? null : out); this.q.render(r);
  }
}
