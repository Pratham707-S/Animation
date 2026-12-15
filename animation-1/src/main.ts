import './styles/main.css';
import * as THREE from 'three';
import { DepthGauge } from './ui/DepthGauge';
import { BathysAudio } from './audio/BathysAudio';
import { OceanEnvironment, DISCOVERY_ZONES } from './scene/OceanEnvironment';
import { SubmersibleRig } from './scene/SubmersibleRig';
import { CameraRig, CameraStage } from './scene/CameraRig';

interface TourCopy {
  eyebrow: string;
  title: string;
  body: string;
}

const TOUR_CAPTIONS: Partial<Record<CameraStage, TourCopy>> = {
  HOLD_1: {
    eyebrow: '01 · PANORAMIC BOW',
    title: '220° Cast Acrylic Viewport',
    body: 'A seamless pressure dome sweeps from the upper deck to the lower chin, giving two pilots an unobstructed abyssal horizon.',
  },
  HOLD_2: {
    eyebrow: '02 · UPPER CANOPY & PROPULSION',
    title: 'Carbon-Titanium Spine & Shrouded Drive',
    body: 'Twin dorsal sonar masts, an observation hatch dome, and four angled rim-drive thrusters deliver whisper-quiet station keeping.',
  },
};

/**
 * Generates a subtle procedural PMREM underwater + instrument reflection environment map
 * so Viewport_Glass catches delicate curved reflections and cockpit gunmetal/brass bezels glint organically.
 */
function createAbyssalEnvMap(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();

  const domeGeo = new THREE.SphereGeometry(20, 32, 20);
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float y = vDir.y;
        // Lighter twilight ocean gradient above, rich teal-blue mid-water below
        vec3 abyss = vec3(0.045, 0.14, 0.24);
        vec3 moonlight = vec3(0.18, 0.44, 0.64);
        vec3 col = mix(abyss, moonlight, smoothstep(-0.1, 0.92, y));

        float moonPatch = pow(max(0.0, dot(normalize(vDir), normalize(vec3(0.2, 0.85, 0.35)))), 9.0);
        col += vec3(0.35, 0.65, 0.85) * moonPatch * 0.85;

        // Subtle warm/cyan instrument bounce in lower hemisphere (casts realistic faint reflections on curved glass!)
        float lowerCyan = pow(max(0.0, dot(normalize(vDir), normalize(vec3(-0.35, -0.58, 0.45)))), 8.0);
        float lowerAmber = pow(max(0.0, dot(normalize(vDir), normalize(vec3(0.28, -0.62, 0.42)))), 9.0);
        col += vec3(0.12, 0.48, 0.62) * lowerCyan * 0.45;
        col += vec3(0.62, 0.38, 0.14) * lowerAmber * 0.42;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();
  domeGeo.dispose();
  domeMat.dispose();
  return envRT.texture;
}

class BathysApp {
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly ocean: OceanEnvironment;
  private readonly sub: SubmersibleRig;
  private readonly cameraRig: CameraRig;
  private readonly audio: BathysAudio;
  private readonly gauge: DepthGauge;

  // UI elements
  private readonly illuminatePrompt = document.getElementById('illuminate-prompt')!;
  private readonly illuminateBtn = document.getElementById('illuminate-btn')!;
  private readonly header = document.getElementById('site-header')!;
  private readonly heroOverlay = document.getElementById('hero-overlay')!;
  private readonly exploreCta = document.getElementById('explore-cta')!;
  private readonly logoStrip = document.getElementById('logo-strip')!;
  private readonly tourCaption = document.getElementById('tour-caption')!;
  private readonly tourEyebrow = document.getElementById('tour-eyebrow')!;
  private readonly tourTitle = document.getElementById('tour-title')!;
  private readonly tourBody = document.getElementById('tour-body')!;
  private readonly exploreHud = document.getElementById('explore-hud')!;
  private readonly speedReadout = document.getElementById('speed-readout')!;
  private readonly depthReadout = document.getElementById('depth-readout')!;
  private readonly viewReadout = document.getElementById('view-readout')!;
  private readonly cockpitSwitchBtn = document.getElementById('cockpit-switch-btn')!;
  private readonly exitDiveBtn = document.getElementById('exit-dive-btn')!;
  private readonly hudExitBtn = document.getElementById('hud-exit-btn')!;
  private readonly exitVeil = document.getElementById('exit-veil')!;
  private readonly soundToggleBtn = document.getElementById('sound-toggle')!;
  private readonly soundLabel = document.getElementById('sound-label')!;
  private readonly stageDots = Array.from(document.querySelectorAll<HTMLButtonElement>('.stage-dot'));
  private readonly discoveryCard = document.getElementById('discovery-card')!;
  private readonly discoveryTag = document.getElementById('discovery-tag')!;
  private readonly discoveryTitle = document.getElementById('discovery-title')!;
  private readonly discoveryBody = document.getElementById('discovery-body')!;
  private readonly switchTooltip = document.getElementById('switch-tooltip')!;

  // Lighting & animation state
  private modelLoaded = false;
  private illuminated = false;
  private illumAmount = 0;
  private clock = new THREE.Clock();

  // Scroll throttling
  private wheelAccum = 0;
  private scrollCooldownUntil = 0;
  private touchStartY = 0;

  // Playable movement physics
  private readonly keys = new Set<string>();
  private forwardSpeed = 0;
  private yawRate = 0;
  private headingYaw = 0;

  // Discovery zone tracking
  private activeDiscoveryId: string | null = null;
  private discoveryTimer: number | null = null;
  private lastShownZones = new Map<string, number>();

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2();
  private readonly tmpForwardVec = new THREE.Vector3();
  private isHoveringHeadlampSwitch = false;
  private isExiting = false;
  private lastHudSpeedText = '';
  private lastHudDepthText = '';
  private lastHudViewText = 'EXTERIOR';

  constructor() {
    this.canvas = document.getElementById('ocean-canvas') as HTMLCanvasElement;
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    // Capped at 1.5x pixel ratio for sharp visuals + silky 60/120fps on Retina displays
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    const envMap = createAbyssalEnvMap(this.renderer);

    this.ocean = new OceanEnvironment(this.scene, envMap);
    this.sub = new SubmersibleRig(this.scene, envMap);
    this.audio = new BathysAudio();

    this.cameraRig = new CameraRig(
      this.canvas,
      window.innerWidth / Math.max(1, window.innerHeight),
      (stage) => this.handleStageChange(stage),
    );

    this.gauge = new DepthGauge(() => {
      this.showPreIlluminationPrompt();
    });

    this.bindUI();
    this.loadAssets();
    this.animate();
  }

  private loadAssets(): void {
    let subRatio = 0;
    let envRatio = 0;
    const syncGauge = () => {
      this.gauge.setProgress(subRatio * 0.24 + envRatio * 0.76);
    };

    void Promise.all([
      this.sub.load((r) => {
        subRatio = r;
        syncGauge();
      }),
      this.ocean.loadModels((r) => {
        envRatio = r;
        syncGauge();
      }),
    ])
      .then(() => {
        // Pre-compile all WebGL shaders & upload GLB textures while still behind the loading gauge -> ZERO mid-dive stutters!
        this.renderer.compile(this.scene, this.cameraRig.camera);
        this.modelLoaded = true;
        this.gauge.setProgress(1);
      })
      .catch((err) => {
        console.error('Failed to load 3D scene GLB assets', err);
      });
  }

  private showPreIlluminationPrompt(): void {
    this.illuminatePrompt.hidden = false;
    requestAnimationFrame(() => {
      this.illuminatePrompt.classList.add('is-visible');
    });
  }

  private triggerIllumination(): void {
    if (this.illuminated || !this.modelLoaded) return;
    this.illuminated = true;

    // Start Web Audio on the opening click
    this.audio.start();
    this.audio.playHeadlampSwitch();
    this.audio.playIlluminationSwell();

    // Switch on submersible headlamps & expand blue underwater glow
    this.sub.setIlluminated(true);
    this.cameraRig.unlockHero();

    // Fade out prompt
    this.illuminatePrompt.classList.remove('is-visible');
    window.setTimeout(() => {
      this.illuminatePrompt.hidden = true;
    }, 650);

    // Reveal header, hero copy, CTA, and logo strip smoothly with blue glow expansion
    window.setTimeout(() => {
      this.header.hidden = false;
      this.heroOverlay.hidden = false;
      this.logoStrip.hidden = false;
      requestAnimationFrame(() => {
        this.header.classList.add('is-visible');
        this.heroOverlay.classList.add('is-visible');
        this.logoStrip.classList.add('is-visible');
      });
      this.updateStageDots(0);
    }, 520);
  }

  private raycastCockpitSwitch(clientX: number, clientY: number): boolean {
    if (this.cameraRig.getStage() !== 'EXPLORE' || this.cameraRig.getCockpitBlend() < 0.65) {
      return false;
    }
    const target = this.sub.headlampHitTarget;
    if (!target) return false;

    this.pointerNdc.set(
      (clientX / Math.max(1, window.innerWidth)) * 2 - 1,
      -(clientY / Math.max(1, window.innerHeight)) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointerNdc, this.cameraRig.camera);
    const hits = this.raycaster.intersectObject(target, false);
    return hits.length > 0;
  }

  private updateSwitchHoverState(hovered: boolean): void {
    if (this.isHoveringHeadlampSwitch === hovered) return;
    this.isHoveringHeadlampSwitch = hovered;
    this.sub.setSwitchHovered(hovered);

    if (hovered) {
      this.canvas.style.cursor = 'pointer';
      const stateTxt = this.sub.isHeadlampsEnabled() ? 'ON' : 'OFF';
      this.switchTooltip.textContent = `HEADLAMPS ${stateTxt} · CLICK TO TOGGLE`;
      this.switchTooltip.hidden = false;
      requestAnimationFrame(() => this.switchTooltip.classList.add('is-visible'));
    } else {
      this.canvas.style.cursor = '';
      this.switchTooltip.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!this.isHoveringHeadlampSwitch) {
          this.switchTooltip.hidden = true;
        }
      }, 220);
    }
  }

  private bindUI(): void {
    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      this.cameraRig.camera.aspect = w / h;
      this.cameraRig.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });

    // Hover detection for the clickable 3D cockpit HEADLAMPS toggle switch
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.cameraRig.getStage() === 'EXPLORE' && this.cameraRig.getCockpitBlend() > 0.65) {
        const hit = this.raycastCockpitSwitch(e.clientX, e.clientY);
        this.updateSwitchHoverState(hit);
      } else if (this.isHoveringHeadlampSwitch) {
        this.updateSwitchHoverState(false);
      }
    });

    // Click prompt button OR click directly on the 3D submersible model to illuminate;
    // Inside cockpit view, clicking the 3D HEADLAMPS toggle switch controls the exterior beams!
    this.illuminateBtn.addEventListener('click', () => this.triggerIllumination());
    this.canvas.addEventListener('click', (e) => {
      if (!this.modelLoaded) return;

      if (!this.illuminated) {
        this.pointerNdc.set(
          (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1,
          -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1,
        );
        this.raycaster.setFromCamera(this.pointerNdc, this.cameraRig.camera);
        const hits = this.raycaster.intersectObject(this.sub.root, true);
        if (hits.length > 0) {
          this.triggerIllumination();
        }
        return;
      }

      // Clickable cockpit headlight toggle switch
      if (this.raycastCockpitSwitch(e.clientX, e.clientY)) {
        const nowOn = this.sub.toggleHeadlamps();
        this.audio.playHeadlampSwitch();
        this.switchTooltip.textContent = `HEADLAMPS ${nowOn ? 'ON' : 'OFF'} · CLICK TO TOGGLE`;
      }
    });

    // Hero CTA triggers Move 1
    this.exploreCta.addEventListener('click', () => {
      this.audio.playUiBlip(720);
      this.advanceTourMove();
    });

    // Sound toggle button
    this.soundToggleBtn.addEventListener('click', () => {
      if (!this.illuminated) return;
      const nextMuted = !this.audio.isMuted();
      this.audio.setMuted(nextMuted);
      this.soundToggleBtn.setAttribute('aria-pressed', String(!nextMuted));
      this.soundLabel.textContent = nextMuted ? 'SOUND OFF' : 'SOUND ON';
      if (!nextMuted) {
        this.audio.playUiBlip(740);
      }
    });

    // Cockpit toggle & Exit Dive buttons
    this.cockpitSwitchBtn.addEventListener('click', () => this.toggleCockpitView());
    this.exitDiveBtn.addEventListener('click', () => this.exitToHero());
    this.hudExitBtn.addEventListener('click', () => this.exitToHero());

    // Header stage indicator dots allow returning to Hero (0), advancing tour, or entering Explore (3)
    for (const dot of this.stageDots) {
      dot.addEventListener('click', () => {
        if (!this.illuminated || this.cameraRig.isAnimatingMove() || this.isExiting) return;
        const target = Number(dot.dataset.stage ?? '0');
        const current = this.getStageIndex(this.cameraRig.getStage());
        if (target === 0 && current !== 0) {
          this.exitToHero();
        } else if (target === 3 && current !== 3) {
          this.audio.playUiBlip(740);
          this.cameraRig.enterExploreImmediate(this.sub.root);
        } else if (target > current) {
          this.advanceTourMove();
        }
      });
    }

    // Deliberate wheel scroll triggers exactly ONE complete camera move, then holds
    window.addEventListener(
      'wheel',
      (e) => {
        if (!this.illuminated || this.cameraRig.isAnimatingMove()) return;
        const stage = this.cameraRig.getStage();
        if (stage !== 'HERO' && stage !== 'HOLD_1' && stage !== 'HOLD_2') return;
        if (performance.now() < this.scrollCooldownUntil) return;
        if (Math.abs(e.deltaY) < 4) return;

        if (e.deltaY > 0) {
          this.wheelAccum += e.deltaY;
          if (this.wheelAccum >= 36) {
            this.wheelAccum = 0;
            this.advanceTourMove();
          }
        } else {
          this.wheelAccum = 0;
        }
      },
      { passive: true },
    );

    // Touch swipe support for tour
    window.addEventListener(
      'touchstart',
      (e) => {
        this.touchStartY = e.touches[0]?.clientY ?? 0;
      },
      { passive: true },
    );
    window.addEventListener(
      'touchend',
      (e) => {
        const endY = e.changedTouches[0]?.clientY ?? this.touchStartY;
        if (this.touchStartY - endY > 45) {
          this.advanceTourMove();
        }
      },
      { passive: true },
    );

    // Keyboard controls (WASD + E + R + ESC + Arrow keys)
    window.addEventListener('keydown', (e) => {
      const key = e.key.toLowerCase();
      this.keys.add(key);

      if (key === 'escape' && !e.repeat) {
        const st = this.cameraRig.getStage();
        if (this.illuminated && st !== 'HERO' && st !== 'PRE_ILLUMINATE') {
          this.exitToHero();
        }
      } else if (key === 'e' && !e.repeat && this.cameraRig.getStage() === 'EXPLORE') {
        this.toggleCockpitView();
      } else if (key === 'r' && !e.repeat && this.cameraRig.getStage() === 'EXPLORE') {
        this.cameraRig.resetExploreOrbit();
      } else if ((key === 'arrowdown' || key === 'pagedown') && !e.repeat) {
        this.advanceTourMove();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  private advanceTourMove(): void {
    if (!this.illuminated || this.cameraRig.isAnimatingMove()) return;
    const stage = this.cameraRig.getStage();

    let moveNum: 1 | 2 | 3 | null = null;
    if (stage === 'HERO') moveNum = 1;
    else if (stage === 'HOLD_1') moveNum = 2;
    else if (stage === 'HOLD_2') moveNum = 3;

    if (!moveNum) return;

    this.audio.playUiBlip(540 + moveNum * 65);
    const sweep = this.cameraRig.triggerMove(moveNum, this.sub.root);
    if (sweep) {
      this.audio.triggerCameraMoveSweep(sweep.panStart, sweep.panEnd, sweep.duration);
    }
  }

  private toggleCockpitView(): void {
    if (this.cameraRig.getStage() !== 'EXPLORE') return;
    const inCockpit = this.cameraRig.toggleCockpit();
    this.audio.setCockpitMode(inCockpit);
    this.audio.playUiBlip(inCockpit ? 460 : 660);
    const label = inCockpit ? 'COCKPIT' : this.cameraRig.isExploreOrbitActive() ? '360° ORBIT' : 'EXTERIOR';
    this.lastHudViewText = label;
    this.viewReadout.textContent = label;
    if (!inCockpit) {
      this.updateSwitchHoverState(false);
    }
  }

  /**
   * Smoothly exits playable exploration (or mid-tour holds) and returns to the illuminated BATHYS Hero overview.
   */
  private exitToHero(): void {
    if (!this.illuminated || this.isExiting) return;
    const st = this.cameraRig.getStage();
    if (st === 'HERO' || st === 'PRE_ILLUMINATE') return;

    this.isExiting = true;
    this.keys.clear();
    this.updateSwitchHoverState(false);
    this.audio.playUiBlip(420);
    this.audio.setCockpitMode(false);
    this.audio.updateThrusterSpeed(0);

    // Smooth abyssal crossfade curtain while resetting vehicle & camera to pristine Hero overview
    this.exitVeil.classList.add('is-active');

    window.setTimeout(() => {
      this.forwardSpeed = 0;
      this.yawRate = 0;
      this.headingYaw = 0;
      this.sub.root.position.set(0, 0, 0);
      this.sub.root.rotation.set(0, 0, 0);
      this.sub.modelContainer.rotation.set(0, 0, 0);
      this.sub.root.updateMatrixWorld(true);

      // Clear discovery card & HUD overlays
      if (this.discoveryTimer !== null) {
        clearTimeout(this.discoveryTimer);
        this.discoveryTimer = null;
      }
      this.activeDiscoveryId = null;
      this.discoveryCard.classList.remove('is-visible');
      this.discoveryCard.hidden = true;

      this.exploreHud.classList.remove('is-visible');
      this.exploreHud.hidden = true;
      this.tourCaption.classList.remove('is-visible');
      this.tourCaption.hidden = true;

      this.lastHudViewText = 'EXTERIOR';
      this.viewReadout.textContent = 'EXTERIOR';
      this.lastHudSpeedText = '0.0';
      this.speedReadout.innerHTML = '0.0 <small>KTS</small>';

      this.cameraRig.resetToHero(this.sub.root);

      // Restore Hero headline, CTA & bottom logo strip
      this.heroOverlay.hidden = false;
      this.logoStrip.hidden = false;
      requestAnimationFrame(() => {
        this.heroOverlay.classList.add('is-visible');
        this.logoStrip.classList.add('is-visible');
      });

      window.setTimeout(() => {
        this.exitVeil.classList.remove('is-active');
        this.isExiting = false;
      }, 90);
    }, 340);
  }

  private getStageIndex(stage: CameraStage): number {
    switch (stage) {
      case 'HERO':
      case 'PRE_ILLUMINATE':
        return 0;
      case 'MOVE_1':
      case 'HOLD_1':
        return 1;
      case 'MOVE_2':
      case 'HOLD_2':
        return 2;
      case 'MOVE_3':
      case 'EXPLORE':
        return 3;
    }
  }

  private updateStageDots(activeIdx: number): void {
    this.stageDots.forEach((dot, idx) => {
      dot.classList.toggle('is-active', idx === activeIdx);
    });
  }

  private handleStageChange(stage: CameraStage): void {
    this.scrollCooldownUntil = performance.now() + 650;
    this.wheelAccum = 0;
    this.updateStageDots(this.getStageIndex(stage));

    // Hide hero overlay & logo strip once tour leaves HERO; toggle header EXIT DIVE button
    if (stage !== 'HERO' && stage !== 'PRE_ILLUMINATE') {
      this.heroOverlay.classList.remove('is-visible');
      this.logoStrip.classList.remove('is-visible');
      window.setTimeout(() => {
        if (this.cameraRig.getStage() !== 'HERO') {
          this.heroOverlay.hidden = true;
          this.logoStrip.hidden = true;
        }
      }, 650);

      this.exitDiveBtn.hidden = false;
      requestAnimationFrame(() => {
        this.exitDiveBtn.classList.add('is-visible');
      });
    } else {
      this.exitDiveBtn.classList.remove('is-visible');
      window.setTimeout(() => {
        const cur = this.cameraRig.getStage();
        if (cur === 'HERO' || cur === 'PRE_ILLUMINATE') {
          this.exitDiveBtn.hidden = true;
        }
      }, 360);
    }

    // Tour captions for HOLD_1 & HOLD_2
    const copy = TOUR_CAPTIONS[stage];
    if (copy) {
      this.tourEyebrow.textContent = copy.eyebrow;
      this.tourTitle.textContent = copy.title;
      this.tourBody.textContent = copy.body;
      this.tourCaption.hidden = false;
      requestAnimationFrame(() => {
        this.tourCaption.classList.add('is-visible');
      });
      this.audio.playUiBlip(620);
    } else {
      this.tourCaption.classList.remove('is-visible');
      window.setTimeout(() => {
        if (!TOUR_CAPTIONS[this.cameraRig.getStage()]) {
          this.tourCaption.hidden = true;
        }
      }, 450);
    }

    // Playable exploration HUD on EXPLORE
    if (stage === 'EXPLORE') {
      this.exploreHud.hidden = false;
      requestAnimationFrame(() => {
        this.exploreHud.classList.add('is-visible');
      });
      this.audio.playUiBlip(780);
    }
  }

  private updateSubmersiblePhysics(dt: number): {
    speedKnots: number;
    speedNorm: number;
    thrustInput: number;
    steerNorm: number;
  } {
    if (this.cameraRig.getStage() !== 'EXPLORE') {
      return { speedKnots: 0, speedNorm: 0, thrustInput: 0, steerNorm: 0 };
    }

    const expLerp = (rate: number) => 1 - Math.exp(-rate * dt);

    const thrustInput =
      this.keys.has('w') || this.keys.has('arrowup')
        ? 1
        : this.keys.has('s') || this.keys.has('arrowdown')
          ? -0.45
          : 0;
    const steerInput =
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) -
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0);

    // Gradual acceleration & smooth underwater inertia
    const maxForward = 10.0;
    if (thrustInput !== 0) {
      const targetSpeed = thrustInput * maxForward;
      this.forwardSpeed = THREE.MathUtils.lerp(this.forwardSpeed, targetSpeed, expLerp(1.85));
    } else {
      this.forwardSpeed *= Math.exp(-0.72 * dt);
      if (Math.abs(this.forwardSpeed) < 0.02) this.forwardSpeed = 0;
    }

    const maxYawRate = 0.88;
    if (steerInput !== 0) {
      this.yawRate = THREE.MathUtils.lerp(this.yawRate, steerInput * maxYawRate, expLerp(3.2));
    } else {
      this.yawRate *= Math.exp(-2.8 * dt);
    }

    this.headingYaw += this.yawRate * dt;
    this.sub.root.rotation.y = this.headingYaw;

    // Move freely across the endless streaming living ocean (zero artificial invisible walls!)
    this.tmpForwardVec.set(Math.sin(this.headingYaw), 0, Math.cos(this.headingYaw));
    this.sub.root.position.addScaledVector(this.tmpForwardVec, this.forwardSpeed * dt);

    // Smoothly hover at low survey altitude above seabed & streaming reef patches
    const floorY = this.ocean.getSeabedHeight(this.sub.root.position.x, this.sub.root.position.z);
    const desiredY = Math.max(-5.2, floorY + 3.9);
    this.sub.root.position.y = THREE.MathUtils.lerp(this.sub.root.position.y, desiredY, expLerp(2.0));

    // Natural 3D sliding collision around the sunken steel shipwreck hull & superstructure
    if (this.ocean.resolveWreckCollision(this.sub.root.position, 3.6)) {
      this.forwardSpeed *= Math.exp(-2.8 * dt);
    }

    // Realistic hydro-banking into turns & subtle nose pitch on thrust
    const targetRoll = -this.yawRate * 0.24;
    const targetPitch = -thrustInput * 0.045;
    this.sub.modelContainer.rotation.z = THREE.MathUtils.lerp(this.sub.modelContainer.rotation.z, targetRoll, expLerp(3.6));
    this.sub.modelContainer.rotation.x = THREE.MathUtils.lerp(this.sub.modelContainer.rotation.x, targetPitch, expLerp(3.0));

    // Update live HUD speed & depth only when displayed value changes (avoids unnecessary DOM layout thrash!)
    const speedKnots = Math.abs(this.forwardSpeed) * 1.9438;
    const speedTxt = speedKnots.toFixed(1);
    if (speedTxt !== this.lastHudSpeedText) {
      this.lastHudSpeedText = speedTxt;
      this.speedReadout.innerHTML = `${speedTxt} <small>KTS</small>`;
    }
    const depthM = Math.round(3420 - this.sub.root.position.y * 8.5);
    const depthTxt = depthM.toLocaleString();
    if (depthTxt !== this.lastHudDepthText) {
      this.lastHudDepthText = depthTxt;
      this.depthReadout.innerHTML = `${depthTxt} <small>M</small>`;
    }

    const speedNorm = Math.min(1, Math.abs(this.forwardSpeed) / maxForward);
    this.audio.updateThrusterSpeed(speedNorm);
    this.checkDiscoveryZones();

    return { speedKnots, speedNorm, thrustInput, steerNorm: this.yawRate / maxYawRate };
  }

  private checkDiscoveryZones(): void {
    const pos = this.sub.root.position;
    const now = performance.now();

    for (const zone of DISCOVERY_ZONES) {
      const dist = pos.distanceTo(zone.position);
      if (dist < zone.radius) {
        const lastShown = this.lastShownZones.get(zone.id) ?? 0;
        if (this.activeDiscoveryId !== zone.id && now - lastShown > 22000) {
          this.showDiscovery(zone.id, zone.tag, zone.title, zone.description);
        }
        return;
      }
    }
  }

  private showDiscovery(id: string, tag: string, title: string, description: string): void {
    this.activeDiscoveryId = id;
    this.lastShownZones.set(id, performance.now());

    if (this.discoveryTimer !== null) {
      clearTimeout(this.discoveryTimer);
    }

    this.discoveryTag.textContent = tag;
    this.discoveryTitle.textContent = title;
    this.discoveryBody.textContent = description;
    this.discoveryCard.hidden = false;

    requestAnimationFrame(() => {
      this.discoveryCard.classList.add('is-visible');
    });
    this.audio.playUiBlip(820);

    this.discoveryTimer = window.setTimeout(() => {
      this.discoveryCard.classList.remove('is-visible');
      this.activeDiscoveryId = null;
      window.setTimeout(() => {
        if (!this.discoveryCard.classList.contains('is-visible')) {
          this.discoveryCard.hidden = true;
        }
      }, 650);
    }, 6800);
  }

  private animate = (): void => {
    requestAnimationFrame(this.animate);

    const delta = Math.min(0.05, this.clock.getDelta());
    const elapsed = this.clock.elapsedTime;

    if (this.illuminated && this.illumAmount < 1) {
      this.illumAmount = Math.min(1, this.illumAmount + delta * 0.42);
      const easedIllum = 1 - Math.pow(1 - this.illumAmount, 3);
      this.ocean.setIllumination(easedIllum);
    }

    const { speedKnots, speedNorm, thrustInput, steerNorm } = this.updateSubmersiblePhysics(delta);
    const inTourOrPlay = this.cameraRig.getStage() !== 'PRE_ILLUMINATE' && this.cameraRig.getStage() !== 'HERO';

    this.sub.update(
      elapsed,
      delta,
      speedKnots,
      speedNorm,
      thrustInput,
      steerNorm,
      this.headingYaw,
      inTourOrPlay,
      this.cameraRig.getCockpitBlend(),
      this.illuminated,
    );

    this.cameraRig.update(
      delta,
      this.sub.root,
      this.sub.modelContainer,
      speedNorm,
      thrustInput,
      (x, z) => this.ocean.getSeabedHeight(x, z),
    );

    // Keep HUD VIEW readout cleanly synced between EXTERIOR, 360° ORBIT, and COCKPIT
    if (this.cameraRig.getStage() === 'EXPLORE') {
      const nextView = this.cameraRig.isCockpitView()
        ? 'COCKPIT'
        : this.cameraRig.isExploreOrbitActive()
          ? '360° ORBIT'
          : 'EXTERIOR';
      if (nextView !== this.lastHudViewText) {
        this.lastHudViewText = nextView;
        this.viewReadout.textContent = nextView;
      }
    }

    this.ocean.update(elapsed, delta, this.sub.root.position, this.headingYaw, this.cameraRig.camera);

    this.renderer.render(this.scene, this.cameraRig.camera);
  };
}

new BathysApp();
