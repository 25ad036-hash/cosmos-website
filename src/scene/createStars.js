import * as THREE from 'three';

const STAR_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;

  attribute float aSize;
  attribute float aPhase;
  attribute float aSpeed;
  attribute vec3 aColor;

  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vColor = aColor;

    // Gentle organic twinkling per star
    float wave = sin(uTime * aSpeed + aPhase) * 0.5 + 0.5;
    vTwinkle = 0.52 + 0.48 * pow(wave, 1.3);

    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    float dist = max(-mvPosition.z, 1.0);

    gl_PointSize = clamp(aSize * uPixelRatio * (195.0 / dist) * (0.85 + 0.3 * vTwinkle), 1.4, 16.0);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

const STAR_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vTwinkle;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Bright pinpoint core + soft halo
    float core = exp(-d * 8.2) * 1.15;
    float halo = pow(max(0.0, 1.0 - d * 2.0), 2.2) * 0.8;
    float alpha = clamp((core + halo) * vTwinkle, 0.0, 1.0);

    gl_FragColor = vec4(vColor, alpha);
  }
`;

/**
 * Generates a deep-space twinkling starfield in white, pale blue, and pale yellow.
 * @param {number} count Number of star particles
 * @param {number} pixelRatio Initial renderer pixel ratio
 */
export function createStars(count = 8000, pixelRatio = 1) {
  const geometry = new THREE.BufferGeometry();

  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const speeds = new Float32Array(count);

  const palette = [
    new THREE.Color('#ffffff'), // Crisp white
    new THREE.Color('#f4f8ff'), // Cool white
    new THREE.Color('#bfe3ff'), // Pale blue
    new THREE.Color('#9cd1ff'), // Soft cyan-blue
    new THREE.Color('#fff2c6'), // Pale yellow
    new THREE.Color('#ffe8a3'), // Warm pale yellow
  ];

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;

    // Uniform spherical distribution between r = 38 and r = 175
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const radius = 38 + Math.cbrt(Math.random()) * 137;

    positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i3 + 2] = radius * Math.cos(phi);

    // Weighted selection: mostly white & pale blue, accented with pale yellow
    const r = Math.random();
    let baseColor;
    if (r < 0.46) {
      baseColor = palette[Math.random() < 0.5 ? 0 : 1];
    } else if (r < 0.78) {
      baseColor = palette[Math.random() < 0.6 ? 2 : 3];
    } else {
      baseColor = palette[Math.random() < 0.65 ? 4 : 5];
    }

    const brightness = 0.72 + Math.random() * 0.28;
    colors[i3] = baseColor.r * brightness;
    colors[i3 + 1] = baseColor.g * brightness;
    colors[i3 + 2] = baseColor.b * brightness;

    // Power distribution so most stars are crisp pinpoints and a few shine brighter
    sizes[i] = 0.65 + Math.pow(Math.random(), 3.2) * 3.1;
    phases[i] = Math.random() * Math.PI * 2;
    speeds[i] = 0.8 + Math.random() * 2.6;
  }

  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX_SHADER,
    fragmentShader: STAR_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = 'DeepSpaceStars';

  return {
    mesh: points,
    update(elapsedTime) {
      material.uniforms.uTime.value = elapsedTime;
    },
    setPixelRatio(ratio) {
      material.uniforms.uPixelRatio.value = ratio;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
