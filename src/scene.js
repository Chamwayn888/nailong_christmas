import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const CARD_COUNT = 16;
const MIN_ZOOM = 0.55;
const MAX_ZOOM = 1.85;
const DEFAULT_ZOOM = 1.0;

const easeCubic = (x) => x * x * (3 - 2 * x);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const TREE_POINT_VERT = `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSize;
attribute float aPhase;
attribute vec3 aColor;
varying vec3 vColor;
varying float vPulse;
void main() {
  vColor = aColor;
  vPulse = 0.65 + 0.35 * sin(uTime * 1.8 + aPhase);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio * (26.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}`;

const TREE_POINT_FRAG = `
uniform float uOpacity;
varying vec3 vColor;
varying float vPulse;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float alpha = smoothstep(0.5, 0.06, d);
  gl_FragColor = vec4(vColor * vPulse, alpha * uOpacity * 0.6);
}`;

const SNOW_VERT = `
uniform float uTime;
uniform float uPixelRatio;
attribute float aSize;
attribute float aSpeed;
attribute float aPhase;
varying float vA;
void main() {
  vec3 p = position;
  p.y = mod(p.y - uTime * aSpeed, 16.0) - 6.0;
  p.x += sin(uTime * 0.5 + aPhase) * 0.35;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = aSize * uPixelRatio * (26.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
  vA = 0.55 + 0.45 * sin(uTime * 2.0 + aPhase);
}`;

const SNOW_FRAG = `
uniform float uOpacity;
varying float vA;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float d = length(uv);
  float alpha = smoothstep(0.5, 0.08, d);
  gl_FragColor = vec4(0.82, 0.9, 1.0, alpha * 0.5 * vA * uOpacity);
}`;

function makeGlowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(255,238,190,1)');
  g.addColorStop(0.25, 'rgba(255,196,110,0.55)');
  g.addColorStop(0.6, 'rgba(255,150,60,0.12)');
  g.addColorStop(1, 'rgba(255,140,50,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ChristmasScene {
  constructor(container) {
    this.container = container;
    this.time = 0;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    container.appendChild(this.renderer.domElement);
    this.domElement = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x03060c);

    this.camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);
    this.camera.position.set(0, 0.9, 8.6);
    this.camera.lookAt(0, 0.25, 0);

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.heart = false;
    this.yaw = 0;
    this.pitch = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.interactAt = 0;

    this.zoomTarget = DEFAULT_ZOOM;
    this.scale = DEFAULT_ZOOM;

    this.cards = [];
    this.cardMeshes = [];
    this.opacityTargets = { body: 1, lights: 1 };

    this.buildLights();
    this.buildStars();
    this.buildTreeParticles();
    this.buildCards();
    this.buildBulb();
    this.buildSnow();
    this.buildComposer();

    window.addEventListener('resize', () => this.resize());
  }

  get cardCount() {
    return CARD_COUNT;
  }

  get heartMode() {
    return this.heart;
  }

  get zoomPercent() {
    return Math.round((this.scale / DEFAULT_ZOOM) * 100);
  }

  buildLights() {
    this.scene.add(new THREE.AmbientLight(0x2a3a4d, 1.2));
    const hemi = new THREE.HemisphereLight(0x7f9dff, 0x1a0d05, 0.5);
    this.scene.add(hemi);
  }

  buildStars() {
    const count = 1400;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [
      [1, 1, 1],
      [1, 0.92, 0.72],
      [0.75, 0.85, 1],
      [0.95, 0.8, 0.5],
    ];
    for (let i = 0; i < count; i++) {
      const r = 28 + Math.random() * 34;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi) * 0.6 + 2;
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = palette[(Math.random() * palette.length) | 0];
      const b = 0.35 + Math.random() * 0.65;
      colors[i * 3] = c[0] * b;
      colors[i * 3 + 1] = c[1] * b;
      colors[i * 3 + 2] = c[2] * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.18,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(geo, mat));
  }

  makePointMaterial() {
    return new THREE.ShaderMaterial({
      vertexShader: TREE_POINT_VERT,
      fragmentShader: TREE_POINT_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
  }

  buildTreeParticles() {
    const bodyCount = 2600;
    const pos = new Float32Array(bodyCount * 3);
    const col = new Float32Array(bodyCount * 3);
    const size = new Float32Array(bodyCount);
    const phase = new Float32Array(bodyCount);

    for (let i = 0; i < bodyCount; i++) {
      const t = 1 - Math.sqrt(Math.random());
      const y = -2.5 + t * 4.9;
      const radius = (1 - t) * 1.8 + 0.1;
      const r = radius * (0.8 + Math.random() * 0.2);
      const a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r;
      pos[i * 3 + 1] = y + (Math.random() - 0.5) * 0.14;
      pos[i * 3 + 2] = Math.sin(a) * r;

      const roll = Math.random();
      if (roll < 0.05) {
        col[i * 3] = 0.85;
        col[i * 3 + 1] = 0.68;
        col[i * 3 + 2] = 0.3;
      } else {
        const deep = Math.random() * 0.5;
        col[i * 3] = 0.05 + deep * 0.06;
        col[i * 3 + 1] = 0.3 + deep * 0.16;
        col[i * 3 + 2] = 0.15 + deep * 0.09;
      }
      size[i] = 0.6 + Math.random() * 1.3;
      phase[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.bodyMat = this.makePointMaterial();
    this.bodyPoints = new THREE.Points(geo, this.bodyMat);
    this.root.add(this.bodyPoints);

    const lightCount = 190;
    const lpos = new Float32Array(lightCount * 3);
    const lcol = new Float32Array(lightCount * 3);
    const lsize = new Float32Array(lightCount);
    const lphase = new Float32Array(lightCount);
    for (let i = 0; i < lightCount; i++) {
      const t = 0.02 + (i / (lightCount - 1)) * 0.94;
      const y = -2.4 + t * 4.62;
      const radius = (1 - t) * 1.74 + 0.16;
      const a = t * Math.PI * 2 * 5 + (Math.random() - 0.5) * 0.06;
      lpos[i * 3] = Math.cos(a) * radius;
      lpos[i * 3 + 1] = y;
      lpos[i * 3 + 2] = Math.sin(a) * radius;
      if (i % 4 === 0) {
        lcol[i * 3] = 1;
        lcol[i * 3 + 1] = 0.92;
        lcol[i * 3 + 2] = 0.7;
      } else {
        lcol[i * 3] = 1;
        lcol[i * 3 + 1] = 0.68;
        lcol[i * 3 + 2] = 0.28;
      }
      lsize[i] = 0.8 + Math.random() * 1.3;
      lphase[i] = Math.random() * Math.PI * 2;
    }
    const lgeo = new THREE.BufferGeometry();
    lgeo.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    lgeo.setAttribute('aColor', new THREE.BufferAttribute(lcol, 3));
    lgeo.setAttribute('aSize', new THREE.BufferAttribute(lsize, 1));
    lgeo.setAttribute('aPhase', new THREE.BufferAttribute(lphase, 1));
    this.lightsMat = this.makePointMaterial();
    this.lightsPoints = new THREE.Points(lgeo, this.lightsMat);
    this.root.add(this.lightsPoints);
  }

  buildCards() {
    const dummy = new THREE.Object3D();
    const geometry = new THREE.PlaneGeometry(1, 1);

    const HEART_STEPS = 720;
    const heartCurve = [];
    let heartLen = 0;
    let prevX = 0;
    let prevY = 0;
    for (let s = 0; s <= HEART_STEPS; s++) {
      const t = (s / HEART_STEPS) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3) * 0.14;
      let y =
        (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) *
          0.14 +
        0.3;
      y -= Math.exp(-Math.pow(x / 0.5, 2)) * 0.4;
      if (s > 0) heartLen += Math.hypot(x - prevX, y - prevY);
      heartCurve.push({ x, y, z: Math.sin(t * 2.5) * 0.22, len: heartLen });
      prevX = x;
      prevY = y;
    }

    for (let i = 0; i < CARD_COUNT; i++) {
      const t = 0.03 + (i / (CARD_COUNT - 1)) * 0.94;
      const y = -2.2 + t * 4.2;
      const radius = (1 - t) * 1.78 + 0.2;
      const angle = t * Math.PI * 2 * 2.2 + 0.5;
      const size = 1.45 * (1 - 0.5 * t);

      const material = new THREE.MeshBasicMaterial({ toneMapped: false, color: 0xd6d6d6 });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.userData.cardIndex = i;
      this.root.add(mesh);
      this.cardMeshes.push(mesh);

      const treePos = new THREE.Vector3(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.position.copy(treePos);
      dummy.lookAt(treePos.x * 2, treePos.y + 0.4, treePos.z * 2);
      dummy.updateMatrix();
      const treeQuat = dummy.quaternion.clone();

      const target = (i / CARD_COUNT) * heartLen;
      let sample = heartCurve[heartCurve.length - 1];
      for (let s = 1; s < heartCurve.length; s++) {
        if (heartCurve[s].len >= target) {
          sample = heartCurve[s];
          break;
        }
      }
      const heartPos = new THREE.Vector3(sample.x, sample.y, sample.z);
      dummy.position.copy(heartPos);
      dummy.lookAt(this.camera.position);
      dummy.updateMatrix();
      const heartQuat = dummy.quaternion.clone();

      this.cards.push({
        mesh,
        size,
        treePos,
        treeQuat,
        heartPos,
        heartQuat,
        mix: 0,
      });
      mesh.position.copy(treePos);
      mesh.quaternion.copy(treeQuat);
      mesh.scale.setScalar(size);
    }
  }

  buildBulb() {
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff0c8,
      emissive: 0xffb457,
      emissiveIntensity: 3,
      roughness: 0.35,
      metalness: 0.1,
    });
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 24), bulbMat);
    this.bulb.position.set(0, 2.62, 0);
    this.root.add(this.bulb);

    const glowTex = makeGlowTexture();
    this.glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffcf8a,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
      })
    );
    this.glow.position.copy(this.bulb.position);
    this.glow.scale.setScalar(0.85);
    this.root.add(this.glow);

    this.bulbLight = new THREE.PointLight(0xffb060, 16, 14, 2);
    this.bulbLight.position.copy(this.bulb.position);
    this.root.add(this.bulbLight);
  }

  buildSnow() {
    const count = 900;
    const pos = new Float32Array(count * 3);
    const size = new Float32Array(count);
    const speed = new Float32Array(count);
    const phase = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 14;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 9;
      size[i] = 0.6 + Math.random() * 0.9;
      speed[i] = 0.35 + Math.random() * 0.8;
      phase[i] = Math.random() * Math.PI * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    this.snowMat = new THREE.ShaderMaterial({
      vertexShader: SNOW_VERT,
      fragmentShader: SNOW_FRAG,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
        uOpacity: { value: 1 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.scene.add(new THREE.Points(geo, this.snowMat));
  }

  buildComposer() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.55,
      0.45,
      0.86
    );
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
  }

  setCardTexture(index, texture) {
    const card = this.cards[index];
    if (!card) return;
    if (card.mesh.material.map) card.mesh.material.map.dispose();
    card.mesh.material.map = texture;
    card.mesh.material.needsUpdate = true;
  }

  setHeartMode(on) {
    if (this.heart === on) return;
    this.heart = on;
    if (on) {
      this.targetYaw = Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2;
      this.targetPitch = 0;
    }
    this.interactAt = performance.now() / 1000;
  }

  zoomBy(factor) {
    this.zoomTarget = clamp(this.zoomTarget * factor, MIN_ZOOM, MAX_ZOOM);
    this.interactAt = performance.now() / 1000;
  }

  stepZoom(dir) {
    this.zoomBy(dir > 0 ? 1.15 : 1 / 1.15);
  }

  rotateBy(dx, dy) {
    if (this.heart) return;
    this.targetYaw += dx * 7.0;
    this.targetPitch = clamp(this.targetPitch + dy * 5.0, -0.38, 0.55);
    this.interactAt = performance.now() / 1000;
  }

  resetView() {
    this.zoomTarget = DEFAULT_ZOOM;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.setHeartMode(false);
    this.interactAt = performance.now() / 1000;
  }

  pickCard(clientX, clientY) {
    const ndc = new THREE.Vector2(
      (clientX / window.innerWidth) * 2 - 1,
      -(clientY / window.innerHeight) * 2 + 1
    );
    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(ndc, this.camera);
    const hits = raycaster.intersectObjects(this.cardMeshes, false);
    if (!hits.length) return null;
    return hits[0].object.userData.cardIndex;
  }

  update(dt) {
    this.time += dt;

    const now = performance.now() / 1000;
    if (!this.heart && now - this.interactAt > 2.5) {
      this.targetYaw += dt * 0.12;
    }
    const kYaw = 1 - Math.exp(-dt * 6.5);
    const kPitch = 1 - Math.exp(-dt * 6.5);
    this.yaw += (this.targetYaw - this.yaw) * kYaw;
    this.pitch += (this.targetPitch - this.pitch) * kPitch;
    this.root.rotation.y = this.yaw;
    this.root.rotation.x = this.pitch;

    const targetScale = this.zoomTarget;
    this.scale += (targetScale - this.scale) * (1 - Math.exp(-dt * 7));
    this.root.scale.setScalar(this.scale);

    const targetMix = this.heart ? 1 : 0;
    for (let i = 0; i < this.cards.length; i++) {
      const card = this.cards[i];
      card.mix += (targetMix - card.mix) * Math.min(1, dt * (2.2 + (i % 5) * 0.22));
      card.mix = clamp(card.mix, 0, 1);
      const e = easeCubic(card.mix);

      card.mesh.position.lerpVectors(card.treePos, card.heartPos, e);
      card.mesh.position.y +=
        Math.sin(this.time * 1.3 + i * 0.7) * (0.02 * (1 - e) + 0.028 * e);
      card.mesh.quaternion.slerpQuaternions(card.treeQuat, card.heartQuat, e);
      const base = card.size + (0.9 - card.size) * e;
      const s = base * (1 + 0.16 * Math.sin(Math.PI * e)) * (1 + 0.1 * e);
      card.mesh.scale.setScalar(s);
    }

    const bodyTarget = this.heart ? 0.12 : 1;
    const lightTarget = this.heart ? 0.28 : 1;
    this.bodyMat.uniforms.uOpacity.value +=
      (bodyTarget - this.bodyMat.uniforms.uOpacity.value) * Math.min(1, dt * 4);
    this.lightsMat.uniforms.uOpacity.value +=
      (lightTarget - this.lightsMat.uniforms.uOpacity.value) * Math.min(1, dt * 4);

    this.bodyMat.uniforms.uTime.value = this.time;
    this.lightsMat.uniforms.uTime.value = this.time;
    this.snowMat.uniforms.uTime.value = this.time;

    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.2);
    this.bulb.material.emissiveIntensity = 2.1 + pulse * 0.6;
    this.glow.scale.setScalar(0.8 + pulse * 0.16);
    this.bulbLight.intensity = 13 + pulse * 5;
  }

  render() {
    this.composer.render();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(dpr);
    this.bodyMat.uniforms.uPixelRatio.value = dpr;
    this.lightsMat.uniforms.uPixelRatio.value = dpr;
    this.snowMat.uniforms.uPixelRatio.value = dpr;
  }
}
