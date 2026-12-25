import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getPerformanceConfig } from '../utils/device.js';
import { createStars } from './createStars.js';
import { createGalaxy } from './createGalaxy.js';

gsap.registerPlugin(ScrollTrigger);

const BEACON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BEACON_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float d = distance(vUv, vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    float pulse = 0.85 + 0.15 * sin(uTime * 3.2);
    float core = exp(-d * 6.5) * 1.1;
    float ring = exp(-pow((d - (0.35 + 0.25 * fract(uTime * 0.55))) * 11.0, 2.0)) * (1.0 - d) * 0.85;
    float edgeMask = smoothstep(1.0, 0.55, d);

    vec3 col = mix(vec3(0.3, 0.79, 0.94), vec3(1.0, 0.96, 0.82), exp(-d * 6.0));
    gl_FragColor = vec4(col, clamp((core + ring) * pulse * edgeMask, 0.0, 1.0));
  }
`;

export class GalaxySectionScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} sectionEl
   * @param {(pos: { x: number, y: number, visible: boolean }) => void} onMarkerUpdate
   */
  constructor(canvas, sectionEl, onMarkerUpdate) {
    this.canvas = canvas;
    this.sectionEl = sectionEl;
    this.onMarkerUpdate = onMarkerUpdate;
    this.perf = getPerformanceConfig();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');

    this.width = this.sectionEl.clientWidth || window.innerWidth;
    this.height = this.sectionEl.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(52, this.width / Math.max(this.height, 1), 0.1, 320);
    this.camera.position.set(0, 14.5, 31);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.perf.isMobile,
      powerPreference: 'high-performance',
    });

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Stars + 80k (25k mobile) Milky Way spiral galaxy
    this.stars = createStars(this.perf.solarStarCount, this.pixelRatio);
    this.scene.add(this.stars.mesh);

    this.galaxy = createGalaxy(this.perf.milkyWayCount, this.pixelRatio, {
      radius: 16.5,
      branches: 4,
      spin: 1.02,
      randomness: 0.44,
      rotationSpeed: 0.028,
    });
    this.galaxy.mesh.rotation.x = 0.38;
    this.galaxy.mesh.rotation.y = 0.12;
    this.galaxy.mesh.rotation.z = -0.14;
    this.galaxy.mesh.position.set(0, -0.4, 0);
    this.scene.add(this.galaxy.mesh);

    // Orion Arm "You are here" glowing beacon (~26,000 ly from galactic center)
    this.orionAnchor = new THREE.Object3D();
    const armPoint = this.galaxy.getArmPosition(2, 0.52);
    this.orionAnchor.position.copy(armPoint);
    this.galaxy.mesh.add(this.orionAnchor);

    const dotGeo = new THREE.SphereGeometry(0.14, 16, 16);
    const dotMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    this.orionDot = new THREE.Mesh(dotGeo, dotMat);
    this.orionAnchor.add(this.orionDot);

    const beaconGeo = new THREE.PlaneGeometry(2.1, 2.1);
    this.beaconMat = new THREE.ShaderMaterial({
      vertexShader: BEACON_VERTEX_SHADER,
      fragmentShader: BEACON_FRAGMENT_SHADER,
      uniforms: { uTime: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.orionBeacon = new THREE.Mesh(beaconGeo, this.beaconMat);
    this.orionAnchor.add(this.orionBeacon);

    this.disposables = [dotGeo, dotMat, beaconGeo, this.beaconMat];

    // Camera fly-in state driven by GSAP ScrollTrigger
    this.flyState = { progress: 0 };
    this.mouseTarget = { x: 0, y: 0 };
    this.mouseCurrent = { x: 0, y: 0 };

    this.orionWorldPos = new THREE.Vector3();
    this.projectedVec = new THREE.Vector3();
    this.lookTarget = new THREE.Vector3();

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isVisible = false;

    this.bindEvents();
    this.setupScrollTrigger();
    this.observeVisibility();

    this.renderFrame(0);
    this.start();
  }

  setupScrollTrigger() {
    this.scrollTrigger = gsap.to(this.flyState, {
      progress: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: this.sectionEl,
        start: 'top bottom',
        end: 'center center',
        scrub: 1.1,
      },
    });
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
      this.width = this.sectionEl.clientWidth || window.innerWidth;
      this.height = this.sectionEl.clientHeight || window.innerHeight;
      this.perf = getPerformanceConfig();
      this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);

      this.camera.aspect = this.width / Math.max(this.height, 1);
      this.camera.updateProjectionMatrix();

      this.renderer.setPixelRatio(this.pixelRatio);
      this.renderer.setSize(this.width, this.height, false);
      this.stars.setPixelRatio(this.pixelRatio);
      this.galaxy.setPixelRatio(this.pixelRatio);
    };

    this.sectionEl.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.sectionEl.addEventListener('mouseleave', this.onPointerLeave, { passive: true });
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
    this.observer.observe(this.sectionEl);
  }

  renderFrame(delta) {
    const elapsedTime = this.clock.elapsedTime;

    this.stars.update(elapsedTime);
    this.galaxy.update(elapsedTime, delta);
    this.beaconMat.uniforms.uTime.value = elapsedTime;
    this.orionBeacon.quaternion.copy(this.camera.quaternion);

    // Smooth mouse parallax
    const damping = 1 - Math.exp(-4.0 * Math.max(delta, 0.016));
    this.mouseCurrent.x += (this.mouseTarget.x - this.mouseCurrent.x) * damping;
    this.mouseCurrent.y += (this.mouseTarget.y - this.mouseCurrent.y) * damping;

    // Update Orion Arm world coordinates for camera targeting & 2D label projection
    this.galaxy.mesh.updateMatrixWorld(true);
    this.orionAnchor.getWorldPosition(this.orionWorldPos);

    const t = THREE.MathUtils.clamp(this.flyState.progress, 0, 1);
    const easedT = t * t * (3 - 2 * t);
    const aspect = this.width / Math.max(this.height, 1);
    const mobileDistBoost = aspect < 0.85 ? 7.5 : 0;

    // Fly from outside the Milky Way down toward its spiral arms
    const startCam = new THREE.Vector3(0, 15.5, 31.5 + mobileDistBoost);
    const endCam = new THREE.Vector3(
      1.6,
      5.1,
      13.6 + mobileDistBoost * 0.75
    );

    this.camera.position.set(
      THREE.MathUtils.lerp(startCam.x, endCam.x, easedT) + this.mouseCurrent.x * 1.15,
      THREE.MathUtils.lerp(startCam.y, endCam.y, easedT) + this.mouseCurrent.y * 0.65,
      THREE.MathUtils.lerp(startCam.z, endCam.z, easedT)
    );

    this.lookTarget.set(
      THREE.MathUtils.lerp(0, 1.1, easedT),
      THREE.MathUtils.lerp(-0.3, 0.1, easedT),
      THREE.MathUtils.lerp(0, -0.6, easedT)
    );
    this.camera.lookAt(this.lookTarget);

    // Project Orion Arm marker to screen space
    if (this.onMarkerUpdate) {
      this.projectedVec.copy(this.orionWorldPos).project(this.camera);
      const inFront = this.projectedVec.z > -1 && this.projectedVec.z < 1;
      const sx = (this.projectedVec.x * 0.5 + 0.5) * this.width;
      const sy = (-this.projectedVec.y * 0.5 + 0.5) * this.height;
      const onScreen = sx > 20 && sx < this.width - 20 && sy > 20 && sy < this.height - 20;
      this.onMarkerUpdate({ x: sx, y: sy, visible: inFront && onScreen });
    }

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
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.scrollTrigger?.scrollTrigger?.kill();
    this.scrollTrigger?.kill();
    this.observer?.disconnect();
    this.sectionEl.removeEventListener('pointermove', this.onPointerMove);
    this.sectionEl.removeEventListener('mouseleave', this.onPointerLeave);
    window.removeEventListener('resize', this.onResize);

    this.stars.dispose();
    this.galaxy.dispose();
    for (const item of this.disposables) {
      item.dispose?.();
    }
    this.renderer.dispose();
  }
}
