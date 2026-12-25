import * as THREE from 'three';
import gsap from 'gsap';
import { getPerformanceConfig } from '../utils/device.js';
import { createStars } from './createStars.js';
import { createGalaxy } from './createGalaxy.js';

export class SpaceScene {
  /**
   * @param {HTMLCanvasElement} canvas
   */
  constructor(canvas) {
    this.canvas = canvas;
    this.perf = getPerformanceConfig();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');

    this.width = window.innerWidth;
    this.height = window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(55, this.width / this.height, 0.1, 300);
    this.baseCameraPos = this.computeBaseCameraPosition();
    this.camera.position.set(
      this.baseCameraPos.x,
      this.baseCameraPos.y + 3.5,
      this.baseCameraPos.z + 9
    );

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Mouse parallax state (normalized [-1, 1])
    this.mouseTarget = { x: 0, y: 0 };
    this.mouseCurrent = { x: 0, y: 0 };
    this.cameraOffset = { z: 0, y: 0 };
    this.lookTarget = new THREE.Vector3(0, -0.3, 0);

    // Build 3D objects
    this.stars = createStars(this.perf.starCount, this.pixelRatio);
    this.galaxy = createGalaxy(this.perf.galaxyCount, this.pixelRatio);

    this.scene.add(this.stars.mesh);
    this.scene.add(this.galaxy.mesh);

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isVisible = true;

    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerLeave = this.handlePointerLeave.bind(this);
    this.onResize = this.handleResize.bind(this);

    window.addEventListener('pointermove', this.onPointerMove, { passive: true });
    window.addEventListener('mouseleave', this.onPointerLeave, { passive: true });
    window.addEventListener('resize', this.onResize);

    if (typeof IntersectionObserver !== 'undefined' && this.canvas.parentElement) {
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
      this.observer.observe(this.canvas.parentElement);
    }

    this.playIntro();
    this.start();
  }

  computeBaseCameraPosition() {
    const aspect = this.width / Math.max(this.height, 1);
    // Pull back slightly on portrait/mobile viewports so the full 4-arm spiral fits gracefully
    const zDistance = aspect < 0.85 ? 24.5 : aspect < 1.2 ? 20.5 : 17.8;
    return { x: 0, y: 6.2, z: zDistance };
  }

  playIntro() {
    gsap.to(this.camera.position, {
      x: this.baseCameraPos.x,
      y: this.baseCameraPos.y,
      z: this.baseCameraPos.z,
      duration: 2.6,
      ease: 'power3.out',
      overwrite: 'auto',
    });
  }

  /**
   * Cinematic camera glide triggered by "Begin the Journey" or nav interactions.
   * @param {'journey' | 'home' | 'galaxy'} mode
   */
  glideCamera(mode = 'journey') {
    gsap.killTweensOf(this.cameraOffset);

    if (mode === 'journey') {
      gsap
        .timeline()
        .to(this.cameraOffset, {
          z: -4.2,
          y: -1.1,
          duration: 1.5,
          ease: 'power3.inOut',
        })
        .to(this.cameraOffset, {
          z: -2.4,
          y: -0.5,
          duration: 1.4,
          ease: 'power2.out',
        });
    } else if (mode === 'galaxy') {
      gsap.to(this.cameraOffset, {
        z: -3.2,
        y: 1.2,
        duration: 1.4,
        ease: 'power3.out',
      });
    } else {
      gsap.to(this.cameraOffset, {
        z: 0,
        y: 0,
        duration: 1.4,
        ease: 'power3.out',
      });
    }
  }

  handlePointerMove(event) {
    const nx = (event.clientX / Math.max(this.width, 1)) * 2 - 1;
    const ny = -(event.clientY / Math.max(this.height, 1)) * 2 + 1;

    this.mouseTarget.x = THREE.MathUtils.clamp(nx, -1, 1);
    this.mouseTarget.y = THREE.MathUtils.clamp(ny, -1, 1);
  }

  handlePointerLeave() {
    this.mouseTarget.x = 0;
    this.mouseTarget.y = 0;
  }

  handleResize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.perf = getPerformanceConfig();

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.camera.aspect = this.width / Math.max(this.height, 1);
    this.camera.updateProjectionMatrix();

    this.baseCameraPos = this.computeBaseCameraPosition();

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);

    this.stars.setPixelRatio(this.pixelRatio);
    this.galaxy.setPixelRatio(this.pixelRatio);
  }

  start() {
    const animate = () => {
      this.rafId = window.requestAnimationFrame(animate);
      if (!this.isVisible) return;

      const delta = Math.min(this.clock.getDelta(), 0.05);
      const elapsedTime = this.clock.elapsedTime;

      // Smooth damped mouse parallax
      const damping = 1 - Math.exp(-4.2 * delta);
      this.mouseCurrent.x += (this.mouseTarget.x - this.mouseCurrent.x) * damping;
      this.mouseCurrent.y += (this.mouseTarget.y - this.mouseCurrent.y) * damping;

      // Apply subtle camera parallax + any active GSAP offset
      const parallaxX = this.mouseCurrent.x * 1.65;
      const parallaxY = this.mouseCurrent.y * 0.95;

      // Once initial intro settles, smoothly track base + parallax + offset
      if (!gsap.isTweening(this.camera.position)) {
        this.camera.position.x +=
          (this.baseCameraPos.x + parallaxX - this.camera.position.x) * damping;
        this.camera.position.y +=
          (this.baseCameraPos.y + parallaxY + this.cameraOffset.y - this.camera.position.y) *
          damping;
        this.camera.position.z +=
          (this.baseCameraPos.z + this.cameraOffset.z - this.camera.position.z) * damping;
      }

      // Subtle counter-drift on the background starfield for deeper parallax separation
      this.stars.mesh.rotation.y = elapsedTime * 0.008 + this.mouseCurrent.x * 0.025;
      this.stars.mesh.rotation.x = this.mouseCurrent.y * 0.015;

      this.camera.lookAt(
        this.lookTarget.x + this.mouseCurrent.x * 0.35,
        this.lookTarget.y + this.mouseCurrent.y * 0.25,
        this.lookTarget.z
      );

      this.stars.update(elapsedTime);
      this.galaxy.update(elapsedTime, delta);

      this.renderer.render(this.scene, this.camera);
    };

    animate();
  }

  dispose() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.observer?.disconnect();
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('mouseleave', this.onPointerLeave);
    window.removeEventListener('resize', this.onResize);

    this.stars.dispose();
    this.galaxy.dispose();
    this.renderer.dispose();
  }
}
