import * as THREE from 'three';
import gsap from 'gsap';
import { PLANETS } from '../data/planets.js';
import { getPerformanceConfig } from '../utils/device.js';
import { createStars } from './createStars.js';
import { createPlanetTexture, createSaturnRingTexture } from './proceduralTextures.js';

const SUN_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  void main() {
    vNormal = normalize(normalMatrix * normal);
    vPosition = position;
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vPosition;
  varying vec2 vUv;

  // Compact 3D value noise for animated solar granulation
  float hash(vec3 p) {
    p = fract(p * 0.3183099 + 0.1);
    p *= 17.0;
    return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
  }

  float noise(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);

    return mix(
      mix(
        mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
        mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
        mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 4; i++) {
      v += a * noise(p);
      p = p * 2.05 + vec3(1.7, 9.2, 4.3);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 p = normalize(vPosition) * 3.1;
    float n1 = fbm(p + vec3(uTime * 0.18, -uTime * 0.12, uTime * 0.14));
    float n2 = fbm(p * 2.2 - vec3(uTime * 0.24, uTime * 0.16, -uTime * 0.1));
    float plasma = clamp(n1 * 0.65 + n2 * 0.45, 0.0, 1.0);

    vec3 deepOrange = vec3(0.95, 0.32, 0.04);
    vec3 brightAmber = vec3(1.0, 0.66, 0.08);
    vec3 hotCore = vec3(1.0, 0.96, 0.8);

    vec3 col = mix(deepOrange, brightAmber, smoothstep(0.2, 0.65, plasma));
    col = mix(col, hotCore, smoothstep(0.62, 0.95, plasma));

    // Subtle limb brightening
    float fresnel = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.2);
    col += vec3(1.0, 0.55, 0.12) * fresnel * 0.45;

    gl_FragColor = vec4(col, 1.0);
  }
`;

const CORONA_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CORONA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    float d = distance(vUv, vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    float pulse = 0.95 + 0.05 * sin(uTime * 2.1);
    float inner = exp(-d * 4.2) * 0.85 * pulse;
    float outer = pow(max(0.0, 1.0 - d), 3.6) * 0.42;
    float edgeMask = smoothstep(1.0, 0.58, d);

    vec3 glowColor = mix(vec3(1.0, 0.52, 0.06), vec3(1.0, 0.92, 0.68), exp(-d * 4.5));
    gl_FragColor = vec4(glowColor, clamp((inner + outer) * edgeMask, 0.0, 1.0));
  }
`;

/**
 * Remaps RingGeometry planar UVs so U goes radially from 0 (inner) to 1 (outer).
 */
function applyRadialRingUVs(geometry, innerRadius, outerRadius) {
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const v3 = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v3.fromBufferAttribute(pos, i);
    const radius = v3.length();
    const u = THREE.MathUtils.clamp(
      (radius - innerRadius) / Math.max(outerRadius - innerRadius, 0.0001),
      0,
      1
    );
    const angle = (Math.atan2(v3.y, v3.x) + Math.PI) / (Math.PI * 2);
    uv.setXY(i, u, angle);
  }
  uv.needsUpdate = true;
}

export class SolarSystemScene {
  /**
   * @param {HTMLCanvasElement} canvas
   * @param {HTMLElement} sectionEl
   * @param {{
   *   onHoverChange?: (planet: object | null, pos?: { x: number, y: number }) => void,
   *   onSelectPlanet?: (planet: object | null) => void,
   * }} callbacks
   */
  constructor(canvas, sectionEl, callbacks = {}) {
    this.canvas = canvas;
    this.sectionEl = sectionEl;
    this.callbacks = callbacks;
    this.perf = getPerformanceConfig();

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#02030a');

    this.width = this.sectionEl.clientWidth || window.innerWidth;
    this.height = this.sectionEl.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(48, this.width / Math.max(this.height, 1), 0.1, 350);
    this.overviewPos = this.computeOverviewPosition();
    this.camera.position.copy(this.overviewPos);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.perf.isMobile,
      powerPreference: 'high-performance',
    });

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    // Interaction & camera state
    this.raycaster = new THREE.Raycaster();
    this.pointerNDC = new THREE.Vector2(-99, -99);
    this.pointerInside = false;
    this.parallaxTarget = { x: 0, y: 0 };
    this.parallaxCurrent = { x: 0, y: 0 };

    this.hoveredPlanet = null;
    this.selectedPlanet = null;
    this.zoomState = { progress: 0 };
    this.currentLookAt = new THREE.Vector3(0, 0, 0);
    this.tempVec = new THREE.Vector3();
    this.tempTargetCam = new THREE.Vector3();
    this.tempTargetLook = new THREE.Vector3();

    this.disposables = [];
    this.planetEntries = [];
    this.hitMeshes = [];

    this.buildLights();
    this.buildStars();
    this.buildSun();
    this.buildPlanets();

    this.clock = new THREE.Clock();
    this.rafId = null;
    this.isSectionVisible = false;

    this.bindEvents();
    this.observeVisibility();

    // Render one initial frame immediately so it's ready before scroll
    this.renderFrame(0);
    this.start();
  }

  computeOverviewPosition() {
    const aspect = this.width / Math.max(this.height, 1);
    if (aspect < 0.85) {
      return new THREE.Vector3(0, 34, 62);
    }
    if (aspect < 1.25) {
      return new THREE.Vector3(0, 26, 48);
    }
    return new THREE.Vector3(0, 22, 42);
  }

  buildLights() {
    const sunLight = new THREE.PointLight('#fff3db', 2.8, 220, 0);
    sunLight.position.set(0, 0, 0);
    this.scene.add(sunLight);

    const ambientLight = new THREE.AmbientLight('#36446e', 0.72);
    this.scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight('#88b8ff', '#161129', 0.42);
    this.scene.add(hemiLight);
  }

  buildStars() {
    this.stars = createStars(this.perf.solarStarCount, this.pixelRatio);
    this.scene.add(this.stars.mesh);
  }

  buildSun() {
    const sunGeo = new THREE.SphereGeometry(2.65, this.perf.sphereSegments, this.perf.sphereSegments);
    this.sunMaterial = new THREE.ShaderMaterial({
      vertexShader: SUN_VERTEX_SHADER,
      fragmentShader: SUN_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
      },
    });
    this.sunMesh = new THREE.Mesh(sunGeo, this.sunMaterial);
    this.sunMesh.name = 'Sun';
    this.scene.add(this.sunMesh);
    this.disposables.push(sunGeo, this.sunMaterial);

    // Volumetric glow corona billboard that always faces the camera
    const coronaGeo = new THREE.PlaneGeometry(11.5, 11.5);
    this.coronaMaterial = new THREE.ShaderMaterial({
      vertexShader: CORONA_VERTEX_SHADER,
      fragmentShader: CORONA_FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.coronaMesh = new THREE.Mesh(coronaGeo, this.coronaMaterial);
    this.scene.add(this.coronaMesh);
    this.disposables.push(coronaGeo, this.coronaMaterial);
  }

  buildPlanets() {
    const segs = this.perf.sphereSegments;
    const texSize = this.perf.textureSize;
    const orbitSegs = this.perf.orbitSegments;

    PLANETS.forEach((planet) => {
      // Faint orbit ring
      const orbitPoints = [];
      for (let i = 0; i < orbitSegs; i++) {
        const theta = (i / orbitSegs) * Math.PI * 2;
        orbitPoints.push(
          new THREE.Vector3(
            Math.cos(theta) * planet.orbitRadius,
            0,
            Math.sin(theta) * planet.orbitRadius
          )
        );
      }
      const orbitGeo = new THREE.BufferGeometry().setFromPoints(orbitPoints);
      const orbitMat = new THREE.LineBasicMaterial({
        color: '#6ec6ff',
        transparent: true,
        opacity: 0.16,
      });
      const orbitLine = new THREE.LineLoop(orbitGeo, orbitMat);
      this.scene.add(orbitLine);
      this.disposables.push(orbitGeo, orbitMat);

      // Planet orbital container
      const planetGroup = new THREE.Group();
      planetGroup.position.set(
        Math.cos(planet.initialAngle) * planet.orbitRadius,
        0,
        Math.sin(planet.initialAngle) * planet.orbitRadius
      );
      this.scene.add(planetGroup);

      // Axial tilt container
      const tiltGroup = new THREE.Group();
      tiltGroup.rotation.z = planet.axialTilt;
      planetGroup.add(tiltGroup);

      // Planet sphere with procedural texture
      const map = createPlanetTexture(planet.id, texSize);
      const sphereGeo = new THREE.SphereGeometry(planet.radius, segs, segs);
      const sphereMat = new THREE.MeshStandardMaterial({
        map,
        roughness: 0.72,
        metalness: 0.05,
      });
      const mesh = new THREE.Mesh(sphereGeo, sphereMat);
      mesh.name = planet.name;
      tiltGroup.add(mesh);
      this.disposables.push(map, sphereGeo, sphereMat);

      // Invisible enlarged hit-sphere for easy hovering & clicking
      const hitRadius = Math.max(planet.radius * 1.48, 0.92);
      const hitGeo = new THREE.SphereGeometry(hitRadius, 12, 12);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.planet = planet;
      planetGroup.add(hitMesh);
      this.hitMeshes.push(hitMesh);
      this.disposables.push(hitGeo, hitMat);

      // Saturn's rings
      if (planet.hasRings) {
        const innerR = planet.radius * 1.38;
        const outerR = planet.radius * 2.48;
        const ringGeo = new THREE.RingGeometry(innerR, outerR, segs);
        applyRadialRingUVs(ringGeo, innerR, outerR);
        const ringTex = createSaturnRingTexture(texSize);
        const ringMat = new THREE.MeshStandardMaterial({
          map: ringTex,
          side: THREE.DoubleSide,
          transparent: true,
          depthWrite: false,
          roughness: 0.85,
        });
        const ringMesh = new THREE.Mesh(ringGeo, ringMat);
        ringMesh.rotation.x = Math.PI / 2;
        tiltGroup.add(ringMesh);
        this.disposables.push(ringGeo, ringTex, ringMat);
      }

      // Earth's orbiting Moon
      let moonPivot = null;
      let moonMesh = null;
      if (planet.hasMoon) {
        moonPivot = new THREE.Group();
        moonPivot.rotation.z = 0.14;
        planetGroup.add(moonPivot);

        const moonTex = createPlanetTexture('moon', Math.max(128, Math.floor(texSize / 2)));
        const moonGeo = new THREE.SphereGeometry(0.21, Math.max(16, Math.floor(segs / 2)), Math.max(16, Math.floor(segs / 2)));
        const moonMat = new THREE.MeshStandardMaterial({
          map: moonTex,
          roughness: 0.88,
          metalness: 0.02,
        });
        moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(planet.radius * 2.15, 0, 0);
        moonPivot.add(moonMesh);
        this.disposables.push(moonTex, moonGeo, moonMat);
      }

      this.planetEntries.push({
        data: planet,
        angle: planet.initialAngle,
        group: planetGroup,
        mesh,
        orbitMat,
        moonPivot,
        moonMesh,
      });
    });
  }

  bindEvents() {
    this.onPointerMove = this.handlePointerMove.bind(this);
    this.onPointerLeave = this.handlePointerLeave.bind(this);
    this.onClick = this.handleClick.bind(this);
    this.onResize = this.handleResize.bind(this);
    this.onKeyDown = this.handleKeyDown.bind(this);

    this.canvas.addEventListener('pointermove', this.onPointerMove, { passive: true });
    this.canvas.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
    this.canvas.addEventListener('click', this.onClick);
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
  }

  observeVisibility() {
    if (typeof IntersectionObserver === 'undefined') {
      this.isSectionVisible = true;
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          this.isSectionVisible = entry.isIntersecting;
          if (this.isSectionVisible) {
            // Reset delta spike when returning to view
            this.clock.getDelta();
          }
        });
      },
      { threshold: 0.04 }
    );
    this.observer.observe(this.sectionEl);
  }

  updatePointerCoordinates(event) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.pointerNDC.set(x, y);
    this.parallaxTarget.x = THREE.MathUtils.clamp(x, -1, 1);
    this.parallaxTarget.y = THREE.MathUtils.clamp(y, -1, 1);
    this.pointerInside = true;
  }

  performRaycast() {
    if (!this.pointerInside) return null;
    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const hits = this.raycaster.intersectObjects(this.hitMeshes, false);
    if (hits.length > 0) {
      return hits[0].object.userData.planet || null;
    }
    return null;
  }

  handlePointerMove(event) {
    this.updatePointerCoordinates(event);
    const hitPlanet = this.performRaycast();
    this.setHoveredPlanet(hitPlanet);
  }

  handlePointerLeave() {
    this.pointerInside = false;
    this.parallaxTarget.x = 0;
    this.parallaxTarget.y = 0;
    this.setHoveredPlanet(null);
  }

  handleClick(event) {
    this.updatePointerCoordinates(event);
    const hitPlanet = this.performRaycast();
    if (hitPlanet) {
      this.selectPlanet(hitPlanet);
    }
  }

  handleKeyDown(event) {
    if (event.key === 'Escape' && this.selectedPlanet) {
      this.resetView();
    }
  }

  setHoveredPlanet(planet) {
    if (this.hoveredPlanet?.id === planet?.id) return;
    this.hoveredPlanet = planet;
    this.canvas.style.cursor = planet ? 'pointer' : 'default';

    if (!planet && this.callbacks.onHoverChange) {
      this.callbacks.onHoverChange(null);
    }
  }

  selectPlanet(planet) {
    this.selectedPlanet = planet;
    this.setHoveredPlanet(null);

    gsap.killTweensOf(this.zoomState);
    gsap.to(this.zoomState, {
      progress: 1,
      duration: 1.25,
      ease: 'power3.inOut',
    });

    if (this.callbacks.onSelectPlanet) {
      this.callbacks.onSelectPlanet(planet);
    }
  }

  resetView() {
    if (!this.selectedPlanet && this.zoomState.progress === 0) return;
    this.selectedPlanet = null;

    gsap.killTweensOf(this.zoomState);
    gsap.to(this.zoomState, {
      progress: 0,
      duration: 1.2,
      ease: 'power3.inOut',
    });

    if (this.callbacks.onSelectPlanet) {
      this.callbacks.onSelectPlanet(null);
    }
  }

  handleResize() {
    this.width = this.sectionEl.clientWidth || window.innerWidth;
    this.height = this.sectionEl.clientHeight || window.innerHeight;
    this.perf = getPerformanceConfig();

    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.perf.maxPixelRatio);
    this.camera.aspect = this.width / Math.max(this.height, 1);
    this.camera.updateProjectionMatrix();
    this.overviewPos = this.computeOverviewPosition();

    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.setSize(this.width, this.height, false);
    this.stars.setPixelRatio(this.pixelRatio);
  }

  projectToScreen(worldPos) {
    this.tempVec.copy(worldPos).project(this.camera);
    return {
      x: (this.tempVec.x * 0.5 + 0.5) * this.width,
      y: (-this.tempVec.y * 0.5 + 0.5) * this.height,
    };
  }

  renderFrame(delta) {
    const elapsedTime = this.clock.elapsedTime;

    // Update animated Sun & keep corona facing camera
    this.sunMaterial.uniforms.uTime.value = elapsedTime;
    this.coronaMaterial.uniforms.uTime.value = elapsedTime;
    this.sunMesh.rotation.y += delta * 0.08;
    this.coronaMesh.quaternion.copy(this.camera.quaternion);

    // Update twinkling background stars
    this.stars.update(elapsedTime);
    this.stars.mesh.rotation.y = elapsedTime * 0.005;

    // Update planet orbits, axial rotations, Moon, and orbit ring highlights
    let selectedEntry = null;
    let hoveredEntry = null;

    for (const entry of this.planetEntries) {
      entry.angle += entry.data.orbitSpeed * delta;
      entry.group.position.set(
        Math.cos(entry.angle) * entry.data.orbitRadius,
        0,
        Math.sin(entry.angle) * entry.data.orbitRadius
      );

      entry.mesh.rotation.y += entry.data.rotationSpeed * delta;

      if (entry.moonPivot && entry.moonMesh) {
        entry.moonPivot.rotation.y += delta * 1.25;
        entry.moonMesh.rotation.y += delta * 0.5;
      }

      const isSelected = this.selectedPlanet?.id === entry.data.id;
      const isHovered = this.hoveredPlanet?.id === entry.data.id;
      if (isSelected) selectedEntry = entry;
      if (isHovered) hoveredEntry = entry;

      const targetOpacity = isSelected ? 0.58 : isHovered ? 0.45 : 0.16;
      entry.orbitMat.opacity += (targetOpacity - entry.orbitMat.opacity) * 0.15;
    }

    // Smooth parallax in overview mode
    const damping = 1 - Math.exp(-4.5 * Math.max(delta, 0.016));
    this.parallaxCurrent.x += (this.parallaxTarget.x - this.parallaxCurrent.x) * damping;
    this.parallaxCurrent.y += (this.parallaxTarget.y - this.parallaxCurrent.y) * damping;

    const overviewCamX = this.overviewPos.x + this.parallaxCurrent.x * 2.2;
    const overviewCamY = this.overviewPos.y + this.parallaxCurrent.y * 1.2;
    const overviewCamZ = this.overviewPos.z;

    if (selectedEntry && this.zoomState.progress > 0.001) {
      const pPos = selectedEntry.group.position;
      const r = selectedEntry.data.radius;
      const ringBoost = selectedEntry.data.hasRings ? 2.1 : 0;
      const zoomDist = Math.max(r * 4.4 + ringBoost, 3.6);

      // Place camera on a sunlit 3/4 angle so the illuminated side and terminator are both visible
      const radialDir = this.tempVec.copy(pPos).normalize();
      const sideDir = new THREE.Vector3(-radialDir.z, 0, radialDir.x);

      this.tempTargetCam.set(
        pPos.x - radialDir.x * zoomDist * 0.46 + sideDir.x * zoomDist * 0.9,
        pPos.y + r * 1.25 + 0.85,
        pPos.z - radialDir.z * zoomDist * 0.46 + sideDir.z * zoomDist * 0.9
      );

      // Compute camera screen-right vector so the planet sits cleanly left of the right info panel
      const camForward = new THREE.Vector3().subVectors(pPos, this.tempTargetCam).normalize();
      const camRight = new THREE.Vector3().crossVectors(camForward, new THREE.Vector3(0, 1, 0)).normalize();

      const panelOffsetX = this.perf.isMobile ? 0 : r * 0.8 + 0.65;
      const panelOffsetY = this.perf.isMobile ? -r * 0.55 - 0.35 : 0;

      this.tempTargetLook.set(
        pPos.x + camRight.x * panelOffsetX,
        pPos.y + panelOffsetY,
        pPos.z + camRight.z * panelOffsetX
      );

      const t = this.zoomState.progress;
      this.camera.position.set(
        THREE.MathUtils.lerp(overviewCamX, this.tempTargetCam.x, t),
        THREE.MathUtils.lerp(overviewCamY, this.tempTargetCam.y, t),
        THREE.MathUtils.lerp(overviewCamZ, this.tempTargetCam.z, t)
      );
      this.currentLookAt.set(
        THREE.MathUtils.lerp(0, this.tempTargetLook.x, t),
        THREE.MathUtils.lerp(0, this.tempTargetLook.y, t),
        THREE.MathUtils.lerp(0, this.tempTargetLook.z, t)
      );
    } else {
      this.camera.position.set(overviewCamX, overviewCamY, overviewCamZ);
      this.currentLookAt.set(0, 0, 0);
    }

    this.camera.lookAt(this.currentLookAt);

    // Project hover label above the hovered planet
    if (hoveredEntry && this.callbacks.onHoverChange) {
      const labelWorldPos = hoveredEntry.group.position
        .clone()
        .add(new THREE.Vector3(0, hoveredEntry.data.radius + 0.65, 0));
      const screenPos = this.projectToScreen(labelWorldPos);
      this.callbacks.onHoverChange(hoveredEntry.data, screenPos);
    }

    this.renderer.render(this.scene, this.camera);
  }

  start() {
    const animate = () => {
      this.rafId = window.requestAnimationFrame(animate);
      if (!this.isSectionVisible) return;

      const delta = Math.min(this.clock.getDelta(), 0.05);
      this.renderFrame(delta);
    };
    animate();
  }

  dispose() {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
    }
    this.observer?.disconnect();
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave);
    this.canvas.removeEventListener('click', this.onClick);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);

    this.stars?.dispose();
    for (const item of this.disposables) {
      item.dispose?.();
    }
    this.renderer.dispose();
  }
}
