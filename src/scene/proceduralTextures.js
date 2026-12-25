import * as THREE from 'three';

/**
 * Deterministic pseudo-random generator for reproducible planetary textures.
 */
function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvasTexture(canvas, isSRGB = true) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.colorSpace = isSRGB ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function drawCraters(ctx, width, height, count, rng, darkColor, lightColor) {
  for (let i = 0; i < count; i++) {
    const x = rng() * width;
    const y = (0.1 + rng() * 0.8) * height;
    const r = (0.008 + Math.pow(rng(), 2.3) * 0.045) * width;

    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = darkColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(x - r * 0.16, y - r * 0.16, r * 0.88, 0, Math.PI * 2);
    ctx.strokeStyle = lightColor;
    ctx.lineWidth = Math.max(1, r * 0.15);
    ctx.stroke();
  }
}

function drawBandedPlanet(ctx, width, height, palette, rng, options = {}) {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  palette.forEach(([stop, color]) => grad.addColorStop(stop, color));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const bandCount = options.bands ?? 24;
  for (let i = 0; i < bandCount; i++) {
    const y = rng() * height;
    const bandH = (0.012 + rng() * 0.045) * height;
    const alpha = (options.bandAlpha ?? 0.18) * (0.4 + rng() * 0.8);
    ctx.fillStyle = rng() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(30,18,8,${alpha})`;
    ctx.fillRect(0, y, width, bandH);
  }

  // Subtle wavy zonal turbulence
  const streakCount = options.streaks ?? 36;
  for (let i = 0; i < streakCount; i++) {
    const y = rng() * height;
    const x = rng() * width;
    const len = (0.15 + rng() * 0.35) * width;
    const thickness = (0.004 + rng() * 0.014) * height;
    ctx.beginPath();
    ctx.ellipse(x, y, len, thickness, 0, 0, Math.PI * 2);
    ctx.fillStyle =
      options.streakColor ??
      (rng() > 0.5 ? 'rgba(255, 244, 224, 0.12)' : 'rgba(140, 75, 35, 0.12)');
    ctx.fill();
  }
}

export function createPlanetTexture(planetId, size = 512) {
  const width = size;
  const height = Math.max(128, Math.floor(size / 2));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  switch (planetId) {
    case 'mercury': {
      const rng = createRng(101);
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#8d8780');
      grad.addColorStop(0.5, '#6f6a64');
      grad.addColorStop(1, '#9c958d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(25,22,20,0.1)';
        ctx.beginPath();
        ctx.ellipse(
          rng() * width,
          rng() * height,
          rng() * width * 0.14,
          rng() * height * 0.12,
          rng() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      drawCraters(ctx, width, height, 65, rng, 'rgba(35,32,30,0.34)', 'rgba(225,220,212,0.22)');
      break;
    }

    case 'venus': {
      const rng = createRng(202);
      drawBandedPlanet(
        ctx,
        width,
        height,
        [
          [0, '#d9a45b'],
          [0.25, '#f2cf8d'],
          [0.5, '#e2ab62'],
          [0.75, '#f5d99d'],
          [1, '#c9914b'],
        ],
        rng,
        {
          bands: 20,
          bandAlpha: 0.14,
          streaks: 44,
          streakColor: 'rgba(255, 240, 200, 0.16)',
        }
      );
      break;
    }

    case 'earth': {
      const rng = createRng(303);
      // Deep oceans
      const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
      oceanGrad.addColorStop(0, '#124e89');
      oceanGrad.addColorStop(0.5, '#0b396b');
      oceanGrad.addColorStop(1, '#124e89');
      ctx.fillStyle = oceanGrad;
      ctx.fillRect(0, 0, width, height);

      // Continents
      for (let i = 0; i < 22; i++) {
        const cx = rng() * width;
        const cy = (0.16 + rng() * 0.68) * height;
        const rx = (0.045 + rng() * 0.095) * width;
        const ry = (0.05 + rng() * 0.11) * height;

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rng() * Math.PI);
        const landGrad = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
        landGrad.addColorStop(0, '#5a9c54');
        landGrad.addColorStop(0.65, '#3b7d4a');
        landGrad.addColorStop(1, '#c4a668');
        ctx.fillStyle = landGrad;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Polar ice caps
      ctx.fillStyle = 'rgba(240, 248, 255, 0.9)';
      ctx.fillRect(0, 0, width, height * 0.085);
      ctx.fillRect(0, height * 0.915, width, height * 0.085);

      // Atmospheric cloud wisps
      for (let i = 0; i < 42; i++) {
        ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + rng() * 0.22})`;
        ctx.beginPath();
        ctx.ellipse(
          rng() * width,
          rng() * height,
          (0.05 + rng() * 0.14) * width,
          (0.015 + rng() * 0.03) * height,
          (rng() - 0.5) * 0.4,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      break;
    }

    case 'mars': {
      const rng = createRng(404);
      const grad = ctx.createLinearGradient(0, 0, 0, height);
      grad.addColorStop(0, '#c45b33');
      grad.addColorStop(0.5, '#d96b38');
      grad.addColorStop(1, '#a84424');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      for (let i = 0; i < 32; i++) {
        ctx.fillStyle = rng() > 0.45 ? 'rgba(92, 32, 16, 0.24)' : 'rgba(242, 146, 92, 0.18)';
        ctx.beginPath();
        ctx.ellipse(
          rng() * width,
          (0.1 + rng() * 0.8) * height,
          (0.04 + rng() * 0.12) * width,
          (0.03 + rng() * 0.09) * height,
          rng() * Math.PI,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }

      drawCraters(ctx, width, height, 34, rng, 'rgba(72,24,14,0.28)', 'rgba(255,175,130,0.16)');

      // Polar ice caps
      ctx.fillStyle = 'rgba(255, 245, 240, 0.78)';
      ctx.fillRect(0, 0, width, height * 0.055);
      ctx.fillRect(0, height * 0.945, width, height * 0.055);
      break;
    }

    case 'jupiter': {
      const rng = createRng(505);
      drawBandedPlanet(
        ctx,
        width,
        height,
        [
          [0.0, '#b98b63'],
          [0.16, '#edd5b5'],
          [0.28, '#c77f4d'],
          [0.42, '#f5e4cb'],
          [0.55, '#d18e58'],
          [0.7, '#eed8bc'],
          [0.85, '#b8764a'],
          [1.0, '#9f6a47'],
        ],
        rng,
        { bands: 30, bandAlpha: 0.22, streaks: 50 }
      );

      // Great Red Spot
      const spotX = width * 0.62;
      const spotY = height * 0.62;
      const spotW = width * 0.082;
      const spotH = height * 0.068;

      const spotGrad = ctx.createRadialGradient(spotX, spotY, spotH * 0.15, spotX, spotY, spotW);
      spotGrad.addColorStop(0, '#c84b31');
      spotGrad.addColorStop(0.65, '#d9643a');
      spotGrad.addColorStop(1, 'rgba(225, 145, 105, 0)');
      ctx.fillStyle = spotGrad;
      ctx.beginPath();
      ctx.ellipse(spotX, spotY, spotW, spotH, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'saturn': {
      const rng = createRng(606);
      drawBandedPlanet(
        ctx,
        width,
        height,
        [
          [0.0, '#cbb282'],
          [0.22, '#ecd9ad'],
          [0.45, '#d9bd88'],
          [0.68, '#f1e1bc'],
          [0.88, '#cfb482'],
          [1.0, '#b59a6c'],
        ],
        rng,
        {
          bands: 24,
          bandAlpha: 0.13,
          streaks: 30,
          streakColor: 'rgba(255, 248, 228, 0.12)',
        }
      );
      break;
    }

    case 'uranus': {
      const rng = createRng(707);
      drawBandedPlanet(
        ctx,
        width,
        height,
        [
          [0.0, '#a3f7eb'],
          [0.35, '#72e6dc'],
          [0.65, '#5ad1cc'],
          [1.0, '#8ff0e8'],
        ],
        rng,
        {
          bands: 12,
          bandAlpha: 0.08,
          streaks: 18,
          streakColor: 'rgba(220, 255, 252, 0.12)',
        }
      );
      break;
    }

    case 'neptune': {
      const rng = createRng(808);
      drawBandedPlanet(
        ctx,
        width,
        height,
        [
          [0.0, '#2a4bd7'],
          [0.35, '#1e3fc4'],
          [0.68, '#2653e0'],
          [1.0, '#18329e'],
        ],
        rng,
        {
          bands: 18,
          bandAlpha: 0.14,
          streaks: 34,
          streakColor: 'rgba(130, 218, 255, 0.22)',
        }
      );
      break;
    }

    case 'moon':
    default: {
      const rng = createRng(909);
      ctx.fillStyle = '#aeb3bc';
      ctx.fillRect(0, 0, width, height);
      drawCraters(ctx, width, height, 48, rng, 'rgba(65,70,78,0.34)', 'rgba(240,244,250,0.24)');
      break;
    }
  }

  return makeCanvasTexture(canvas, true);
}

/**
 * Generates a radial strip texture for Saturn's rings (u = 0 inner, u = 1 outer).
 */
export function createSaturnRingTexture(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, size, 0);
  grad.addColorStop(0.0, 'rgba(180, 155, 115, 0.0)');
  grad.addColorStop(0.08, 'rgba(195, 170, 128, 0.25)');
  grad.addColorStop(0.22, 'rgba(232, 209, 165, 0.72)');
  grad.addColorStop(0.42, 'rgba(247, 228, 189, 0.92)');
  grad.addColorStop(0.56, 'rgba(218, 194, 148, 0.78)');
  grad.addColorStop(0.61, 'rgba(40, 32, 24, 0.12)'); // Cassini division
  grad.addColorStop(0.66, 'rgba(228, 206, 166, 0.72)');
  grad.addColorStop(0.84, 'rgba(205, 182, 142, 0.45)');
  grad.addColorStop(0.95, 'rgba(180, 160, 128, 0.16)');
  grad.addColorStop(1.0, 'rgba(160, 145, 120, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, 32);

  // Fine concentric ringlets
  const rng = createRng(1337);
  for (let i = 0; i < 90; i++) {
    const x = rng() * size;
    const w = Math.max(1, rng() * 3);
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,250,235,0.12)' : 'rgba(40,30,20,0.12)';
    ctx.fillRect(x, 0, w, 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
