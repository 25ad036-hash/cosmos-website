import './scene/Intro.js';
import './scene/DeepSpaceSection.js';
import './scene/FactsSection.js';
import './scene/QuizSection.js';
import './scene/IndiaSection.js';
import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { PLANETS } from './data/planets.js';
import { SpaceScene } from './scene/SpaceScene.js';
import { SolarSystemScene } from './scene/SolarSystemScene.js';
import { GalaxySectionScene } from './scene/GalaxySectionScene.js';
import { AstronautScene } from './scene/AstronautScene.js';

gsap.registerPlugin(ScrollTrigger);

function initApp() {
  const cosmosCanvas = document.getElementById('cosmos-canvas');
  const solarCanvas = document.getElementById('solar-canvas');
  const galaxyCanvas = document.getElementById('galaxy-canvas');
  const astronautCanvas = document.getElementById('astronaut-canvas');

  const homeSection = document.getElementById('home');
  const solarSection = document.getElementById('solar-system');
  const galaxySection = document.getElementById('galaxy');
  const astronautsSection = document.getElementById('astronauts');
  const astronautStage = document.getElementById('astronaut-stage');

  if (
    !cosmosCanvas ||
    !solarCanvas ||
    !galaxyCanvas ||
    !astronautCanvas ||
    !homeSection ||
    !solarSection ||
    !galaxySection ||
    !astronautsSection ||
    !astronautStage
  ) {
    throw new Error('Required COSMOS DOM containers could not be found.');
  }

  // Unified Lenis smooth scrolling synced with GSAP ScrollTrigger
  const lenis = new Lenis({
    duration: 1.15,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
    wheelMultiplier: 0.95,
    touchMultiplier: 1.4,
  });

  lenis.on('scroll', ScrollTrigger.update);
  const tickLenis = (time) => {
    lenis.raf(time * 1000);
  };
  gsap.ticker.add(tickLenis);
  gsap.ticker.lagSmoothing(0);

  // Stage 1: Hero 3D Galaxy & Starfield
  const spaceScene = new SpaceScene(cosmosCanvas);

  const introTl = gsap.timeline({ defaults: { ease: 'power3.out' } });
  introTl
    .from('#navbar', { y: -24, opacity: 0, duration: 0.9 })
    .from('.hero-title', { y: 28, opacity: 0, duration: 0.9 }, '-=0.45')
    .from('.hero-subtitle', { y: 20, opacity: 0, duration: 0.8 }, '-=0.55')
    .from('.cta-button', { y: 16, opacity: 0, scale: 0.95, duration: 0.75 }, '-=0.5')
    .from('.scroll-hint', { opacity: 0, y: 10, duration: 0.7 }, '-=0.4');

  // Stage 2: Interactive Solar System
  const hoverLabel = document.getElementById('planet-hover-label');
  const planetPanel = document.getElementById('planet-panel');
  const panelType = document.getElementById('panel-type');
  const panelName = document.getElementById('panel-name');
  const panelDesc = document.getElementById('panel-desc');
  const statDiameter = document.getElementById('stat-diameter');
  const statTemp = document.getElementById('stat-temp');
  const statMoons = document.getElementById('stat-moons');
  const statDay = document.getElementById('stat-day');
  const panelGravity = document.getElementById('panel-gravity');
  const weightPlanetName = document.getElementById('weight-planet-name');
  const earthWeightInput = document.getElementById('earth-weight-input');
  const planetWeightOutput = document.getElementById('planet-weight-output');
  const backToSystemBtn = document.getElementById('back-to-system-btn');
  const planetDock = document.getElementById('planet-dock');

  let activePlanet = null;

  function updateWeightCalculation() {
    if (!activePlanet || !earthWeightInput || !planetWeightOutput) return;
    const raw = parseFloat(earthWeightInput.value);
    if (!Number.isFinite(raw) || raw < 0) {
      planetWeightOutput.textContent = '—';
      return;
    }
    const calculated = raw * activePlanet.gravity;
    planetWeightOutput.textContent = `${calculated.toFixed(1)} kg`;
  }

  function updateDockActiveState(planetId) {
    if (!planetDock) return;
    planetDock.querySelectorAll('.planet-dock-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.planetId === planetId);
    });
  }

  function openPlanetPanel(planet) {
    activePlanet = planet;

    if (panelType) panelType.textContent = planet.type;
    if (panelName) panelName.textContent = planet.name;
    if (panelDesc) panelDesc.textContent = planet.description;
    if (statDiameter) statDiameter.textContent = planet.diameter;
    if (statTemp) statTemp.textContent = planet.temperature;
    if (statMoons) statMoons.textContent = planet.moons;
    if (statDay) statDay.textContent = planet.dayLength;
    if (panelGravity) panelGravity.textContent = `${planet.gravity}× Earth`;
    if (weightPlanetName) weightPlanetName.textContent = planet.name;

    updateWeightCalculation();
    updateDockActiveState(planet.id);

    solarSection.classList.add('panel-open');
    planetPanel?.classList.add('open');
    planetPanel?.setAttribute('aria-hidden', 'false');
  }

  function closePlanetPanel() {
    activePlanet = null;
    updateDockActiveState(null);
    solarSection.classList.remove('panel-open');
    planetPanel?.classList.remove('open');
    planetPanel?.setAttribute('aria-hidden', 'true');
  }

  const solarScene = new SolarSystemScene(solarCanvas, solarSection, {
    onHoverChange(planet, pos) {
      if (!hoverLabel) return;
      if (!planet || !pos) {
        hoverLabel.classList.remove('visible');
        return;
      }
      hoverLabel.textContent = planet.name;
      hoverLabel.style.left = `${pos.x}px`;
      hoverLabel.style.top = `${pos.y}px`;
      hoverLabel.classList.add('visible');
    },
    onSelectPlanet(planet) {
      if (planet) {
        openPlanetPanel(planet);
      } else {
        closePlanetPanel();
      }
    },
  });

  if (planetDock) {
    PLANETS.forEach((planet) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'planet-dock-btn';
      btn.dataset.planetId = planet.id;

      const dot = document.createElement('span');
      dot.className = 'planet-dock-dot';
      dot.style.backgroundColor = planet.accentColor;
      dot.style.boxShadow = `0 0 8px ${planet.accentColor}`;

      const label = document.createElement('span');
      label.textContent = planet.name;

      btn.append(dot, label);
      btn.addEventListener('click', () => {
        solarScene.selectPlanet(planet);
      });
      planetDock.appendChild(btn);
    });
  }

  earthWeightInput?.addEventListener('input', updateWeightCalculation);
  backToSystemBtn?.addEventListener('click', () => {
    solarScene.resetView();
  });

  // Stage 3 Part A: Milky Way Galaxy Section
  const orionMarker = document.getElementById('orion-marker');
  const galaxyScene = new GalaxySectionScene(galaxyCanvas, galaxySection, ({ x, y, visible }) => {
    if (!orionMarker) return;
    if (!visible) {
      orionMarker.classList.remove('visible');
      return;
    }
    orionMarker.style.left = `${x}px`;
    orionMarker.style.top = `${y}px`;
    orionMarker.classList.add('visible');
  });

  // Stage 3 Part B: Astronauts Section
  const astronautScene = new AstronautScene(astronautCanvas, astronautStage);

  // Scroll-triggered fade-in for the 4 Astronaut Facts cards
  const factCards = gsap.utils.toArray('.astronaut-card');
  const cardsTween = gsap.fromTo(
    factCards,
    { opacity: 0, y: 28 },
    {
      opacity: 1,
      y: 0,
      duration: 0.75,
      stagger: 0.14,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '#astronaut-cards',
        start: 'top 84%',
        once: true,
      },
    }
  );

  // Scroll-triggered subtle reveal for Galaxy panel and Life in Space strip
  const galaxyPanelTween = gsap.fromTo(
    '.galaxy-glass-panel',
    { opacity: 0, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: galaxySection,
        start: 'top 62%',
        once: true,
      },
    }
  );

  const lifeStripTween = gsap.fromTo(
    '.life-in-space',
    { opacity: 0, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 0.8,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.life-in-space',
        start: 'top 88%',
        once: true,
      },
    }
  );

  // Smooth scroll helper
  function scrollToSection(targetEl) {
    if (!targetEl) return;
    lenis.scrollTo(targetEl, { duration: 1.25 });
  }

  // "Begin the Journey" button smoothly travels to Solar System
  const beginBtn = document.getElementById('begin-journey-btn');
  if (beginBtn) {
    beginBtn.addEventListener('click', () => {
      gsap.fromTo(
        beginBtn,
        { scale: 0.97 },
        { scale: 1.03, duration: 0.22, yoyo: true, repeat: 1, ease: 'power2.out' }
      );
      scrollToSection(solarSection);
    });
  }

  // Mobile navigation toggle
  const navToggle = document.getElementById('nav-toggle');
  const navLinksContainer = document.getElementById('nav-links');

  if (navToggle && navLinksContainer) {
    navToggle.addEventListener('click', () => {
      const isOpen = navLinksContainer.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', String(isOpen));
    });
  }

  const navLinks = document.querySelectorAll('.nav-link');
  function setActiveNavLink(sectionName) {
    navLinks.forEach((item) => {
      item.classList.toggle('active', item.dataset.section === sectionName);
    });
  }

  const sectionMap = {
    Home: homeSection,
    'Solar System': solarSection,
    Galaxy: galaxySection,
    Astronauts: astronautsSection,
  };

  navLinks.forEach((link) => {
    link.addEventListener('click', (event) => {
      event.preventDefault();
      const section = link.dataset.section || 'Home';
      setActiveNavLink(section);

      const target = sectionMap[section];
      if (target) {
        scrollToSection(target);
      }

      if (navLinksContainer && navLinksContainer.classList.contains('open')) {
        navLinksContainer.classList.remove('open');
        navToggle?.setAttribute('aria-expanded', 'false');
      }
    });
  });

  // Scroll spy across sections
  if (typeof IntersectionObserver !== 'undefined') {
    const navObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          if (entry.target === homeSection) setActiveNavLink('Home');
          else if (entry.target === solarSection) setActiveNavLink('Solar System');
          else if (entry.target === galaxySection) setActiveNavLink('Galaxy');
          else if (entry.target === astronautsSection) setActiveNavLink('Astronauts');
        });
      },
      { threshold: 0.42 }
    );
    navObserver.observe(homeSection);
    navObserver.observe(solarSection);
    navObserver.observe(galaxySection);
    navObserver.observe(astronautsSection);
  }

  // Clean up on hot module reload in Vite dev mode
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      gsap.ticker.remove(tickLenis);
      lenis.destroy();
      cardsTween.scrollTrigger?.kill();
      galaxyPanelTween.scrollTrigger?.kill();
      lifeStripTween.scrollTrigger?.kill();
      spaceScene.dispose();
      solarScene.dispose();
      galaxyScene.dispose();
      astronautScene.dispose();
    });
  }
}

initApp();
