/**
 * Detects whether the current viewport/device should use reduced mobile particle budgets.
 * @returns {boolean}
 */
export function isMobileDevice() {
  if (typeof window === 'undefined') return false;

  const narrowViewport = window.innerWidth <= 768;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches &&
    window.innerWidth <= 1024;

  return narrowViewport || coarsePointer;
}

/**
 * Returns particle counts and renderer DPR tailored for desktop vs. mobile devices.
 * Desktop targets ~8,000 twinkling stars and ~60,000 spiral galaxy particles.
 * Mobile reduces counts to keep frame rates smooth.
 */
export function getPerformanceConfig() {
  const mobile = isMobileDevice();

  return {
    isMobile: mobile,
    starCount: mobile ? 3200 : 8000,
    galaxyCount: mobile ? 22000 : 60000,
    milkyWayCount: mobile ? 25000 : 80000,
    solarStarCount: mobile ? 1400 : 3400,
    astronautStarCount: mobile ? 1400 : 3500,
    sphereSegments: mobile ? 28 : 48,
    textureSize: mobile ? 256 : 512,
    orbitSegments: mobile ? 96 : 160,
    maxPixelRatio: mobile ? 1.5 : 2,
  };
}
