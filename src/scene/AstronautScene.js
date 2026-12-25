import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { getPerformanceConfig } from '../utils/device.js';
import { createStars } from './createStars.js';
import { createPlanetTexture } from './proceduralTextures.js';

// ---- Easy settings for the realistic astronaut model ----
const MODEL_URL = `${import.meta.env.BASE_URL}models/astronaut.glb`;
const MODEL_TARGET_SIZE = 2.9;   // make bigger/smaller (e.g. 2.4 or 3.4)
const MODEL_ROTATION_Y = 0;      // if it faces away, change 0 to Math.PI
const MODEL_OFFSET_Y = 0.2;      // move the model up/down

const ATMOSPHERE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const ATMOSPHERE_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;

  void main() {
    float d = distance(vUv, vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    // Peak soft atmospheric glow around Earth's limb (~0.62) fading smoothly to zero
    float limb = exp(-pow((d - 0.58) * 3.8, 2.0)) * 0.72;
    float outer = pow(max(0.0, 1.0 - d), 2.8) * 0.45;
    float mask = smoothstep(1.0, 0.72, d);

    vec3 atmoColor = mix(vec3(0.22, 0.62, 1.0), vec3(0.30, 0.79, 0.94), clamp(d, 0.0, 1.0));
    gl_FragColor = vec4(atmoColor, clamp((limb + outer) * mask, 0.0, 1.0));
  }
`;

/**
 * Generates a procedural gold/blue space reflection texture for the helmet visor.
 */
function createVisorEnvTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 256, 128);
  grad.addColorStop(0.0, '#07142b');
  grad.addColorStop(0.28, '#1e60a8');
  grad.addColorStop(0.48, '#4cc9f0');
  grad.addColorStop(0.65, '#ff9e00');
  grad.addColorStop(0.82, '#ffd166');
  grad.addColorStop(1.0, '#120826');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Specular solar glint & horizon band
  const glint = ctx.createRadialGradient(170, 44, 4, 170, 44, 58);
  glint.addColorStop(0, 'rgba(255, 250, 224, 0.95)');
  glint.addColorStop(0.45, 'rgba(255, 170, 40, 0.55)');
  glint.addColorStop(1, 'rgba(255, 158, 0, 0)');
  ctx.fillStyle = glint;
  ctx.fillRect(0, 0, 256, 128);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export class AstronautScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} containerEl
   */
  constructor(canvas, containerEl) {
    this.canvas = canvas;
    this.containerEl = containerEl;
    this.perf = getPerformanceConfig();
    this.isDisposed = false;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');

    this.width = this.containerEl.clientWidth || window.innerWidth;
    this.height = this.containerEl.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(46, this.width / Math.max(this.height, 1), 0.1, 240);
    this.camera.position.set(0, 0.4, this.computeCameraZ());

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.perf.isMobile,
      powerPreference: 'high-performance',
    });

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.disposables = [];
    this.mouseTarget = { x: 0, y: 0 };
    this.mouseCurrent = { x: 0, y: 0 };

    this.buildLights();
    this.stars = createStars(this.perf.astronautStarCount, this.pixelRatio);
    this.scene.add(this.stars.mesh);

    this.buildBackgroundEarth();
    this.buildAstronaut();
    this.buildTether();

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isVisible = false;

    this.bindEvents();
    this.observeVisibility();

    this.renderFrame(0);
    this.start();
  }

  computeCameraZ() {
    const aspect = this.width / Math.max(this.height, 1);
    return aspect < 0.85 ? 8.8 : 7.0;
  }

  buildLights() {
    const keyLight = new THREE.DirectionalLight('#fff5e0', 2.4);
    keyLight.position.set(6, 5, 7);
    this.scene.add(keyLight);

    const earthBounce = new THREE.DirectionalLight('#4cc9f0', 1.15);
    earthBounce.position.set(-6, 2, -4);
    this.scene.add(earthBounce);

    const purpleRim = new THREE.DirectionalLight('#7b2ff7', 0.85);
    purpleRim.position.set(4, -5, -5);
    this.scene.add(purpleRim);

    const ambient = new THREE.AmbientLight('#45527a', 0.65);
    this.scene.add(ambient);
  }

  buildBackgroundEarth() {
    const segs = this.perf.sphereSegments;
    const tex = createPlanetTexture('earth', this.perf.textureSize);
    const earthGeo = new THREE.SphereGeometry(2.15, segs, segs);
    const earthMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.05,
    });

    this.earthGroup = new THREE.Group();
    this.earthGroup.position.set(-3.3, -0.45, -10.0);
    this.scene.add(this.earthGroup);

    this.earthMesh = new THREE.Mesh(earthGeo, earthMat);
    this.earthMesh.rotation.z = 0.32;
    this.earthGroup.add(this.earthMesh);

    const atmoGeo = new THREE.PlaneGeometry(7.2, 7.2);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: ATMOSPHERE_VERTEX_SHADER,
      fragmentShader: ATMOSPHERE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.earthAtmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.earthAtmoMesh.position.set(0, 0, -0.35);
    this.earthGroup.add(this.earthAtmoMesh);

    this.disposables.push(tex, earthGeo, earthMat, atmoGeo, atmoMat);
  }

  buildAstronaut() {
    this.astronautRoot = new THREE.Group();
    this.astronautRoot.position.set(this.width < 768 ? 0 : 1.15, 0.15, 0);
    this.scene.add(this.astronautRoot);

    this.astronautTilt = new THREE.Group();
    this.astronautRoot.add(this.astronautTilt);

    const suitMat = new THREE.MeshStandardMaterial({
      color: '#f1f5ff',
      roughness: 0.42,
      metalness: 0.08,
    });
    const jointMat = new THREE.MeshStandardMaterial({
      color: '#252c44',
      roughness: 0.55,
      metalness: 0.25,
    });
    const cyanTrimMat = new THREE.MeshStandardMaterial({
      color: '#4cc9f0',
      emissive: '#1e6e8c',
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.3,
    });
    const orangeTrimMat = new THREE.MeshStandardMaterial({
      color: '#ff9e00',
      emissive: '#b85a00',
      emissiveIntensity: 0.7,
      roughness: 0.35,
      metalness: 0.3,
    });

    const visorEnv = createVisorEnvTexture();
    const visorMat = new THREE.MeshStandardMaterial({
      color: '#d99b26',
      emissive: '#0c2340',
      emissiveIntensity: 0.35,
      metalness: 0.94,
      roughness: 0.08,
      envMap: visorEnv,
      envMapIntensity: 1.5,
    });

    this.disposables.push(suitMat, jointMat, cyanTrimMat, orangeTrimMat, visorEnv, visorMat);

    const addPart = (geo, mat, parent, pos = [0, 0, 0], rot = [0, 0, 0]) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      parent.add(mesh);
      this.disposables.push(geo);
      return mesh;
    };

    // Torso
    addPart(new THREE.CapsuleGeometry(0.46, 0.62, 10, 20), suitMat, this.astronautTilt, [0, 0.05, 0]);

    // Chest Control Pack
    addPart(new THREE.BoxGeometry(0.46, 0.34, 0.16), suitMat, this.astronautTilt, [0, 0.14, 0.44]);
    addPart(new THREE.BoxGeometry(0.11, 0.05, 0.04), cyanTrimMat, this.astronautTilt, [-0.11, 0.2, 0.52]);
    addPart(new THREE.BoxGeometry(0.11, 0.05, 0.04), orangeTrimMat, this.astronautTilt, [0.11, 0.2, 0.52]);
    addPart(new THREE.BoxGeometry(0.28, 0.04, 0.03), jointMat, this.astronautTilt, [0, 0.08, 0.52]);

    // Waist belt + tether anchor
    addPart(new THREE.CylinderGeometry(0.44, 0.44, 0.12, 20), jointMat, this.astronautTilt, [0, -0.34, 0]);
    this.tetherAnchor = new THREE.Object3D();
    this.tetherAnchor.position.set(-0.42, -0.34, -0.18);
    this.astronautTilt.add(this.tetherAnchor);

    // Backpack (PLSS)
    addPart(new THREE.BoxGeometry(0.68, 0.88, 0.38), suitMat, this.astronautTilt, [0, 0.14, -0.44]);
    addPart(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 14), jointMat, this.astronautTilt, [-0.2, 0.12, -0.62]);
    addPart(new THREE.CylinderGeometry(0.11, 0.11, 0.72, 14), jointMat, this.astronautTilt, [0.2, 0.12, -0.62]);
    addPart(new THREE.BoxGeometry(0.32, 0.06, 0.06), cyanTrimMat, this.astronautTilt, [0, 0.46, -0.64]);
    // Comm antenna
    addPart(new THREE.CylinderGeometry(0.015, 0.02, 0.55, 8), jointMat, this.astronautTilt, [0.26, 0.82, -0.52]);
    addPart(new THREE.SphereGeometry(0.038, 10, 10), orangeTrimMat, this.astronautTilt, [0.26, 1.1, -0.52]);

    // Helmet & reflective gold/blue visor
    addPart(new THREE.TorusGeometry(0.34, 0.055, 10, 24), jointMat, this.astronautTilt, [0, 0.68, 0.02], [Math.PI / 2, 0, 0]);
    addPart(new THREE.SphereGeometry(0.44, 24, 24), suitMat, this.astronautTilt, [0, 0.96, 0.02]);
    const visor = addPart(new THREE.SphereGeometry(0.37, 24, 20), visorMat, this.astronautTilt, [0, 0.96, 0.15]);
    visor.scale.set(1.02, 0.88, 0.92);

    // Left Arm (floating out & slightly forward)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.56, 0.4, 0.02);
    leftArm.rotation.set(-0.35, 0.12, 0.52);
    this.astronautTilt.add(leftArm);
    addPart(new THREE.CapsuleGeometry(0.14, 0.34, 8, 14), suitMat, leftArm, [0, -0.2, 0]);
    addPart(new THREE.SphereGeometry(0.13, 12, 12), jointMat, leftArm, [0, -0.44, 0]);
    const leftForearm = new THREE.Group();
    leftForearm.position.set(0, -0.46, 0);
    leftForearm.rotation.set(-0.65, 0, -0.18);
    leftArm.add(leftForearm);
    addPart(new THREE.CapsuleGeometry(0.125, 0.3, 8, 14), suitMat, leftForearm, [0, -0.2, 0]);
    addPart(new THREE.SphereGeometry(0.125, 12, 12), jointMat, leftForearm, [0, -0.42, 0]);

    // Right Arm (floating slightly raised in zero-G)
    const rightArm = new THREE.Group();
    rightArm.position.set(0.56, 0.4, 0.04);
    rightArm.rotation.set(-0.55, -0.18, -0.62);
    this.astronautTilt.add(rightArm);
    addPart(new THREE.CapsuleGeometry(0.14, 0.34, 8, 14), suitMat, rightArm, [0, -0.2, 0]);
    addPart(new THREE.SphereGeometry(0.13, 12, 12), jointMat, rightArm, [0, -0.44, 0]);
    const rightForearm = new THREE.Group();
    rightForearm.position.set(0, -0.46, 0);
    rightForearm.rotation.set(-0.78, 0, 0.22);
    rightArm.add(rightForearm);
    addPart(new THREE.CapsuleGeometry(0.125, 0.3, 8, 14), suitMat, rightForearm, [0, -0.2, 0]);
    addPart(new THREE.SphereGeometry(0.125, 12, 12), jointMat, rightForearm, [0, -0.42, 0]);

    // Left Leg (relaxed zero-G bend)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.23, -0.45, 0);
    leftLeg.rotation.set(-0.22, 0.08, 0.14);
    this.astronautTilt.add(leftLeg);
    addPart(new THREE.CapsuleGeometry(0.17, 0.42, 8, 14), suitMat, leftLeg, [0, -0.28, 0]);
    addPart(new THREE.SphereGeometry(0.15, 12, 12), jointMat, leftLeg, [0, -0.56, 0]);
    const leftShin = new THREE.Group();
    leftShin.position.set(0, -0.58, 0);
    leftShin.rotation.set(0.45, 0, 0);
    leftLeg.add(leftShin);
    addPart(new THREE.CapsuleGeometry(0.15, 0.38, 8, 14), suitMat, leftShin, [0, -0.24, 0]);
    addPart(new THREE.BoxGeometry(0.24, 0.16, 0.36), jointMat, leftShin, [0, -0.52, 0.08]);

    // Right Leg (extended slightly further back)
    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.23, -0.45, 0);
    rightLeg.rotation.set(0.18, -0.06, -0.14);
    this.astronautTilt.add(rightLeg);
    addPart(new THREE.CapsuleGeometry(0.17, 0.42, 8, 14), suitMat, rightLeg, [0, -0.28, 0]);
    addPart(new THREE.SphereGeometry(0.15, 12, 12), jointMat, rightLeg, [0, -0.56, 0]);
    const rightShin = new THREE.Group();
    rightShin.position.set(0, -0.58, 0);
    rightShin.rotation.set(0.32, 0, 0);
    rightLeg.add(rightShin);
    addPart(new THREE.CapsuleGeometry(0.15, 0.38, 8, 14), suitMat, rightShin, [0, -0.24, 0]);
    addPart(new THREE.BoxGeometry(0.24, 0.16, 0.36), jointMat, rightShin, [0, -0.52, 0.08]);

    // Remember the shape-built parts so we can hide them once the real model loads
    this.fallbackParts = this.astronautTilt.children.filter((child) => child !== this.tetherAnchor);

    this.loadRealAstronaut();
  }

  /**
   * Loads the realistic astronaut (public/models/astronaut.glb).
   * If loading fails, the shape-built astronaut stays visible.
   */
  loadRealAstronaut() {
    const loader = new GLTFLoader();
    loader.load(
      MODEL_URL,
      (gltf) => {
        if (this.isDisposed) return;

        const model = gltf.scene;

        // Measure the model, then center and scale it to fit
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z) || 1;

        model.position.sub(center);

        const pivot = new THREE.Group();
        pivot.add(model);
        pivot.scale.setScalar(MODEL_TARGET_SIZE / maxDim);
        pivot.rotation.y = MODEL_ROTATION_Y;
        pivot.position.set(0, MODEL_OFFSET_Y, 0);

        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.frustumCulled = false;
          }
        });

        this.astronautTilt.add(pivot);
        this.realModel = pivot;

        // Soft extra light so the white suit and visor look good
        const fill = new THREE.HemisphereLight('#bcd8ff', '#1a1f3a', 0.9);
        this.scene.add(fill);
        this.disposables.push(fill);

        // Hide the old shape astronaut
        this.fallbackParts.forEach((part) => {
          part.visible = false;
        });

        // Attach the tether near the lower back of the real model
        this.tetherAnchor.position.set(-0.3, -0.5, -0.25);
      },
      undefined,
      (error) => {
        console.warn('Could not load /models/astronaut.glb, using the shape astronaut instead.', error);
      }
    );
  }

  buildTether() {
    this.tetherSegments = 28;
    const points = new Array(this.tetherSegments + 1).fill(null).map(() => new THREE.Vector3());
    this.tetherGeo = new THREE.BufferGeometry().setFromPoints(points);
    this.tetherMat = new THREE.LineBasicMaterial({
      color: '#7fe3ff',
      transparent: true,
      opacity: 0.72,
    });
    this.tetherLine = new THREE.Line(this.tetherGeo, this.tetherMat);
    this.scene.add(this.tetherLine);
    this.disposables.push(this.tetherGeo, this.tetherMat);

    this.tetherStart = new THREE.Vector3();
    this.tetherEnd = new THREE.Vector3(-3.3, -1.35, -7.8);
  }

  updateTether(elapsedTime) {
    this.astronautRoot.updateMatrixWorld(true);
    this.tetherAnchor.getWorldPosition(this.tetherStart);

    const positions = this.tetherGeo.attributes.position;
    for (let i = 0; i <= this.tetherSegments; i++) {
      const t = i / this.tetherSegments;
      const x = THREE.MathUtils.lerp(this.tetherStart.x, this.tetherEnd.x, t);
      const y =
        THREE.MathUtils.lerp(this.tetherStart.y, this.tetherEnd.y, t) -
        Math.sin(t * Math.PI) * (0.95 + 0.16 * Math.sin(elapsedTime * 1.1 + t * 2.0));
      const z =
        THREE.MathUtils.lerp(this.tetherStart.z, this.tetherEnd.z, t) +
        Math.sin(t * Math.PI * 1.3 + elapsedTime * 0.65) * 0.28;
      positions.setXYZ(i, x, y, z);
    }
    positions.needsUpdate = true;
  }

  bindEvents() {
    this.onPointerMove = (event) => {
      const nx = (event.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      const ny = -(event.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
      this.mouseTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
      this.mouseTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
    };

    this.onPointerLeave = () => {
      this.mouseTarget.x = 0;
      this.mouseTarget.y = 0;
    };

    this.onResize = () => {
      this.width = this.containerEl.clientWidth || window.innerWidth;
      this.height = this.containerEl.clientHeight || window.innerHeight;
      this.perf = getPerformanceConfig();
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);

      this.camera.aspect = this.width / Math.max(this.height, 1);
      this.camera.position.z = this.computeCameraZ();
      this.camera.updateProjectionMatrix();

      if (this.astronautRoot) {
        this.astronautRoot.position.x = this.width < 768 ? 0 : 1.15;
      }

      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
      this.stars.setPixelRatio(this.pixelRatio);
    };

    this.containerEl.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.containerEl.addEventListener('mouseleave', this.onPointerLeave, { passive: true });
    window.addEventListener('resize', this.onResize);
  }

  observeVisibility() {
    if (typeof IntersectionObserver === 'undefined') {
      this.isVisible = true;
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          this.isVisible = entry.isIntersecting;
          if (this.isVisible) {
            this.clock.getDelta();
          }
        });
      },
      { threshold: 0.02 }
    );
    this.observer.observe(this.containerEl);
  }

  renderFrame(delta) {
    const elapsedTime = this.clock.elapsedTime;

    this.stars.update(elapsedTime);
    this.stars.mesh.rotation.y = elapsedTime * 0.005;

    if (this.earthMesh) {
      this.earthMesh.rotation.y += delta * 0.045;
    }
    if (this.earthAtmoMesh) {
      this.earthAtmoMesh.quaternion.copy(this.camera.quaternion);
    }

    // Smooth mouse tilt
    const damping = 1 - Math.exp(-5.0 * Math.max(delta, 0.016));
    this.mouseCurrent.x += (this.mouseTarget.x - this.mouseCurrent.x) * damping;
    this.mouseCurrent.y += (this.mouseTarget.y - this.mouseCurrent.y) * damping;

    // Zero-gravity floating & slow rotation + mouse tilt
    this.astronautRoot.position.y = 0.15 + Math.sin(elapsedTime * 0.85) * 0.24;
    this.astronautRoot.rotation.y = Math.sin(elapsedTime * 0.38) * 0.34 - 0.24;
    this.astronautRoot.rotation.z = Math.cos(elapsedTime * 0.52) * 0.08 + 0.06;

    this.astronautTilt.rotation.y = this.mouseCurrent.x * 0.28;
    this.astronautTilt.rotation.x = -this.mouseCurrent.y * 0.2;

    this.updateTether(elapsedTime);

    this.camera.lookAt(0, 0.15, 0);
    this.renderer.render(this.scene, this.camera);
  }

  start() {
    const animate = () => {
      this.rafId = window.requestAnimationFrame(animate);
      if (!this.isVisible) return;

      const delta = Math.min(this.clock.getDelta(), 0.05);
      this.renderFrame(delta);
    };
    animate();
  }

  dispose() {
    this.isDisposed = true;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.observer?.disconnect();
    this.containerEl.removeEventListener('pointermove', this.onPointerMove);
    this.containerEl.removeEventListener('mouseleave', this.onPointerLeave);
    window.removeEventListener('resize', this.onResize);

    this.stars.dispose();
    for (const item of this.disposables) {
      item.dispose?.();
    }

    if (this.realModel) {
      this.realModel.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m?.dispose?.());
        }
      });
    }

    this.renderer.dispose();
  }
}