// One three.js WebGLRenderer shared by every picture and 3D node. Pictures live in render targets;
// previews are copied out of the renderer's canvas into each node's own 2D canvas.
import * as THREE from '../vendor/three.module.min.js';
export { THREE };

export const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class GPU {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 1280; this.canvas.height = 720;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // pictures are display values end to end
    this.renderer.autoClear = true;
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
    this.quad.frustumCulled = false;
    this.scene.add(this.quad);
    const black = new Uint8Array([0, 0, 0, 255]);
    this.black = new THREE.DataTexture(black, 1, 1); this.black.needsUpdate = true;
    this.copyMat = this.material(`precision highp float; varying vec2 vUv; uniform sampler2D u_tex; uniform float u_fit; uniform vec2 u_scale;
      void main(){ vec2 p = (vUv - 0.5) / u_scale + 0.5; if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) { gl_FragColor = vec4(0.05,0.06,0.08,1.0); return; }
      gl_FragColor = vec4(texture2D(u_tex, p).rgb, 1.0); }`, { u_tex: { value: this.black }, u_fit: { value: 1 }, u_scale: { value: new THREE.Vector2(1, 1) } });
    this.lost = false;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; });
  }

  material(frag, uniforms = {}) {
    return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
  }

  target(w, h) {
    return new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
  }

  /** Draw a full-screen pass with `mat` into `target` (null = the shared canvas). */
  pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target || null);
    this.renderer.render(this.scene, this.cam);
  }

  /** Copy a texture into a 2D canvas (a node preview or the viewer), letterboxed to the picture's aspect. */
  blit(tex, ctx2d, aspect = 16 / 9) {
    const c = ctx2d.canvas, w = Math.min(c.width, this.canvas.width), h = Math.min(c.height, this.canvas.height);
    if (!w || !h) return;
    const boxA = w / h, sx = aspect > boxA ? 1 : aspect / boxA, sy = aspect > boxA ? boxA / aspect : 1;
    this.copyMat.uniforms.u_tex.value = tex || this.black;
    this.copyMat.uniforms.u_scale.value.set(sx, sy);
    this.renderer.setRenderTarget(null);
    this.renderer.setViewport(0, 0, w, h);
    this.quad.material = this.copyMat;
    this.renderer.render(this.scene, this.cam);
    ctx2d.drawImage(this.canvas, 0, this.canvas.height - h, w, h, 0, 0, c.width, c.height);
    this.renderer.setViewport(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Read a render target's average luminance and motion cheaply (Image Analyze). */
  readSmall(target, size = 16) {
    if (!this._small || this._small.width !== size) { this._small = this.target(size, size); this._buf = new Uint8Array(size * size * 4); }
    this.copyMat.uniforms.u_tex.value = target.texture || target;
    this.copyMat.uniforms.u_scale.value.set(1, 1);
    this.pass(this.copyMat, this._small);
    this.renderer.readRenderTargetPixels(this._small, 0, 0, size, size, this._buf);
    return this._buf;
  }
}
