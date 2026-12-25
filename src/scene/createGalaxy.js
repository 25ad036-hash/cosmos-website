import * as THREE from 'three';

const GALAXY_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aScale;
  attribute float aAlpha;
  attribute float aPhase;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;

    // Subtle shimmer in outer dust and hot core stars
    float shimmer = 0.86 + 0.14 * sin(uTime * 1.4 + aPhase);
    vAlpha = aAlpha * shimmer;

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 1.0);

    gl_PointSize = clamp(aScale * uPixelRatio * (34.0 / dist), 1.0, 22.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const GALAXY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Smooth radial glow falloff for additive blending
    float glow = pow(max(0.0, 1.0 - d * 2.0), 2.35);
    float hotCenter = exp(-d * 8.5) * 0.65;
    float alpha = (glow + hotCenter) * vAlpha;

    gl_FragColor = vec4(vColor, alpha);
  }
`;

const CORE_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const CORE_HALO_FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    float d = distance(vUv, vec2(0.5)) * 2.0;
    if (d > 1.0) discard;

    float core = exp(-d * 4.2) * 0.55;
    float outer = pow(max(0.0, 1.0 - d), 3.0) * 0.25;
    vec3 warmCore = mix(vec3(1.0, 0.62, 0.05), vec3(1.0, 0.94, 0.78), exp(-d * 5.0));

    gl_FragColor = vec4(warmCore, core + outer);
  }
`;

/**
 * Generates a 4-arm glowing spiral galaxy (~60,000 particles on desktop)
 * with a yellow-orange core fading toward cyan-blue and deep purple edges.
 * @param {number} count Particle count
 * @param {number} pixelRatio Initial renderer pixel ratio
 */
export function createGalaxy(count = 60000, pixelRatio = 1, options = {}) {
  const group = new THREE.Group();
  group.name = 'SpiralGalaxy';

  const params = {
    radius: options.radius ?? 13.5,
    branches: options.branches ?? 4,
    spin: options.spin ?? 1.18,
    randomness: options.randomness ?? 0.42,
    randomnessPower: options.randomnessPower ?? 2.6,
    rotationSpeed: options.rotationSpeed ?? 0.055,
  };

  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const alphas = new Float32Array(count);
  const phases = new Float32Array(count);

  const colorCoreHot = new THREE.Color('#fff2c9'); // Luminous white-gold nucleus
  const colorCore = new THREE.Color('#ff9e00');    // Warm yellow-orange
  const colorMid = new THREE.Color('#4cc9f0');     // Cyan-blue mid-arms
  const colorEdge = new THREE.Color('#8f43ff');    // Luminous violet-purple outer arms
  const colorDeep = new THREE.Color('#5a189a');    // Deep purple rim
  const tempColor = new THREE.Color();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;

    // Bias particles toward the core and inner arms while keeping long sweeping tails
    const radiusNorm = Math.pow(Math.random(), 1.38);
    const radius = radiusNorm * params.radius;

    // 4 spiral arms
    const branchAngle = ((i % params.branches) / params.branches) * Math.PI * 2;
    const spinAngle = radius * params.spin;

    // Scatter grows gently with radius, with an extra tight bulge near the center
    const scatterScale = params.randomness * (0.35 + radiusNorm * 0.95);
    const randomAngle = Math.random() * Math.PI * 2;
    const radialOffset = Math.pow(Math.random(), params.randomnessPower) * scatterScale * 2.2;

    const randomX =
      Math.cos(randomAngle) * radialOffset +
      (Math.random() - 0.5) * Math.pow(Math.random(), 2.2) * scatterScale;
    const randomZ =
      Math.sin(randomAngle) * radialOffset +
      (Math.random() - 0.5) * Math.pow(Math.random(), 2.2) * scatterScale;

    // Central bulge is thicker vertically, flattening smoothly into the galactic disk
    const diskThickness = 0.22 + 1.05 * Math.exp(-radius * 0.42) + radiusNorm * 0.25;
    const randomY =
      (Math.random() < 0.5 ? 1 : -1) *
      Math.pow(Math.random(), 2.6) *
      diskThickness;

    const angle = branchAngle + spinAngle;
    positions[i3] = Math.cos(angle) * radius + randomX;
    positions[i3 + 1] = randomY;
    positions[i3 + 2] = Math.sin(angle) * radius + randomZ;

    // Color transition: yellow-orange core -> cyan-blue transition -> purple outer arms
    if (radiusNorm < 0.14) {
      tempColor.lerpColors(colorCoreHot, colorCore, radiusNorm / 0.14);
    } else if (radiusNorm < 0.42) {
      tempColor.lerpColors(colorCore, colorMid, (radiusNorm - 0.14) / 0.28);
    } else if (radiusNorm < 0.74) {
      tempColor.lerpColors(colorMid, colorEdge, (radiusNorm - 0.42) / 0.32);
    } else {
      tempColor.lerpColors(colorEdge, colorDeep, (radiusNorm - 0.74) / 0.26);
    }

    // Slight organic color variation per particle
    const tint = 0.9 + Math.random() * 0.22;
    colors[i3] = Math.min(1.0, tempColor.r * tint);
    colors[i3 + 1] = Math.min(1.0, tempColor.g * tint);
    colors[i3 + 2] = Math.min(1.0, tempColor.b * tint);

    // Core particles and bright arm stars vary nicely in size
    const starPop = Math.random() > 0.965 ? 2.15 : 1.0;
    scales[i] = (0.8 + Math.pow(Math.random(), 2.1) * 2.1) * starPop * (1.15 - radiusNorm * 0.3);

    // Fade outer edge opacity gently so the galaxy dissolves into deep space
    const edgeFade = 1.0 - Math.pow(radiusNorm, 2.5) * 0.42;
    alphas[i] = (0.42 + Math.random() * 0.52) * edgeFade;
    phases[i] = Math.random() * Math.PI * 2;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: GALAXY_VERTEX_SHADER,
    fragmentShader: GALAXY_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const galaxyPoints = new THREE.Points(geometry, material);
  group.add(galaxyPoints);

  // Soft volumetric core halo aligned along the disk plane
  const haloGeo = new THREE.PlaneGeometry(7.5, 7.5);
  const haloMat = new THREE.ShaderMaterial({
    vertexShader: CORE_HALO_VERTEX_SHADER,
    fragmentShader: CORE_HALO_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const haloMesh = new THREE.Mesh(haloGeo, haloMat);
  haloMesh.rotation.x = -Math.PI / 2;
  group.add(haloMesh);

  // Tilt the galaxy for a dramatic cinematic perspective behind the hero text
  group.rotation.x = 0.42;
  group.rotation.z = -0.18;
  group.position.set(0, -0.5, 0);

  return {
    mesh: group,
    getArmPosition(branchIndex = 0, radiusFraction = 0.54) {
      const r = params.radius * radiusFraction;
      const branchAngle = ((branchIndex % params.branches) / params.branches) * Math.PI * 2;
      const angle = branchAngle + r * params.spin;
      return new THREE.Vector3(Math.cos(angle) * r, 0.08, Math.sin(angle) * r);
    },
    update(elapsedTime, delta) {
      material.uniforms.uTime.value = elapsedTime;
      // Slow celestial rotation
      group.rotation.y += delta * params.rotationSpeed;
    },
    setPixelRatio(ratio) {
      material.uniforms.uPixelRatio.value = ratio;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      haloGeo.dispose();
      haloMat.dispose();
    },
  };
}
