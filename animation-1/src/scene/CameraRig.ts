import * as THREE from 'three';

export type CameraStage =
  | 'PRE_ILLUMINATE'
  | 'HERO'
  | 'MOVE_1'
  | 'HOLD_1'
  | 'MOVE_2'
  | 'HOLD_2'
  | 'MOVE_3'
  | 'EXPLORE';

interface ActiveMove {
  posCurve: THREE.CatmullRomCurve3;
  lookCurve: THREE.CatmullRomCurve3;
  elapsed: number;
  duration: number;
  targetStage: CameraStage;
}

export class CameraRig {
  public readonly camera: THREE.PerspectiveCamera;

  private stage: CameraStage = 'PRE_ILLUMINATE';
  private activeMove: ActiveMove | null = null;

  // Live world tracking
  private readonly currentPos = new THREE.Vector3(-7.6, 1.35, 2.35);
  private readonly currentLook = new THREE.Vector3(0, 0.0, 0.25);

  // Orbit & pointer parallax offsets (used during HERO, HOLD_1, HOLD_2)
  private orbitYaw = 0;
  private orbitPitch = 0;
  private targetOrbitYaw = 0;
  private targetOrbitPitch = 0;
  private pointerX = 0;
  private pointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;

  // Cockpit toggle state during EXPLORE
  private inCockpit = false;
  private cockpitBlend = 0;

  // Live 360° underwater inspection orbit during EXPLORE exterior view
  private exploreOrbitActive = false;
  private exploreOrbitBlend = 0;
  private exploreOrbitYaw = 0;
  private targetExploreOrbitYaw = 0;
  private exploreOrbitPitch = 0.245;
  private targetExploreOrbitPitch = 0.245;
  private exploreOrbitDist = 9.69;
  private targetExploreOrbitDist = 9.69;

  // Chase camera smoothed offset in world space
  private readonly chasePos = new THREE.Vector3(0, 2.35, -9.4);
  private readonly chaseLook = new THREE.Vector3(0, 0.15, 8.0);

  // Drag tracking
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Scratch vectors to avoid per-frame GC allocations (keeps 60/120Hz silky smooth!)
  private readonly tmpDesiredChasePos = new THREE.Vector3();
  private readonly tmpDesiredChaseLook = new THREE.Vector3();
  private readonly tmpExploreOrbitPos = new THREE.Vector3();
  private readonly tmpExploreOrbitLook = new THREE.Vector3();
  private readonly tmpExteriorPos = new THREE.Vector3();
  private readonly tmpExteriorLook = new THREE.Vector3();
  private readonly tmpHeadOffset = new THREE.Vector3();
  private readonly tmpCockpitPos = new THREE.Vector3();
  private readonly tmpCockpitLook = new THREE.Vector3();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly tmpSph = new THREE.Spherical();
  private readonly tmpOrbitedPos = new THREE.Vector3();
  private readonly tmpCamRight = new THREE.Vector3();
  private readonly tmpParallaxPos = new THREE.Vector3();
  private readonly tmpParallaxLook = new THREE.Vector3();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);

  private onStageChange?: (stage: CameraStage) => void;

  // Base hold camera poses relative to submersible root
  private readonly holdPoses: Record<'HERO' | 'HOLD_1' | 'HOLD_2', { pos: THREE.Vector3; look: THREE.Vector3 }> = {
    HERO: {
      pos: new THREE.Vector3(-7.6, 1.35, 2.35),
      look: new THREE.Vector3(0, 0.0, 0.25),
    },
    HOLD_1: {
      pos: new THREE.Vector3(0.0, 0.12, 6.25),
      look: new THREE.Vector3(0, -0.08, 2.45),
    },
    HOLD_2: {
      pos: new THREE.Vector3(8.6, 0.55, 0.45),
      look: new THREE.Vector3(0, 0.05, 0.0),
    },
  };

  constructor(canvas: HTMLCanvasElement, aspect: number, onStageChange?: (stage: CameraStage) => void) {
    this.camera = new THREE.PerspectiveCamera(46, aspect, 0.08, 240);
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.onStageChange = onStageChange;

    this.bindPointerEvents(canvas);
  }

  private bindPointerEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('pointermove', (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
      this.pointerX = THREE.MathUtils.clamp(nx, -1, 1);
      this.pointerY = THREE.MathUtils.clamp(ny, -1, 1);

      if (this.isDragging && this.canOrbit()) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;

        if (this.stage === 'EXPLORE' && !this.inCockpit) {
          // Unrestricted smooth 360° live underwater orbit around the submersible!
          this.exploreOrbitActive = true;
          this.targetExploreOrbitYaw += dx * 0.0068;
          this.targetExploreOrbitPitch = THREE.MathUtils.clamp(this.targetExploreOrbitPitch + dy * 0.0052, -0.68, 1.15);
        } else {
          this.targetOrbitYaw = THREE.MathUtils.clamp(this.targetOrbitYaw - dx * 0.0055, -1.65, 1.65);
          this.targetOrbitPitch = THREE.MathUtils.clamp(this.targetOrbitPitch + dy * 0.0042, -0.65, 0.85);
        }
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      if (!this.canOrbit()) return;
      this.isDragging = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    });

    canvas.addEventListener(
      'wheel',
      (e) => {
        if (this.stage === 'EXPLORE' && !this.inCockpit) {
          this.exploreOrbitActive = true;
          this.targetExploreOrbitDist = THREE.MathUtils.clamp(
            this.targetExploreOrbitDist + e.deltaY * 0.006,
            5.2,
            15.2,
          );
        }
      },
      { passive: true },
    );

    canvas.addEventListener('dblclick', () => {
      if (this.stage === 'EXPLORE' && !this.inCockpit && this.exploreOrbitActive) {
        this.resetExploreOrbit();
      }
    });

    window.addEventListener('pointerup', () => {
      this.isDragging = false;
    });

    window.addEventListener('pointercancel', () => {
      this.isDragging = false;
    });
  }

  public canOrbit(): boolean {
    if (this.stage === 'EXPLORE') return !this.inCockpit;
    return this.stage === 'HERO' || this.stage === 'HOLD_1' || this.stage === 'HOLD_2';
  }

  public isExploreOrbitActive(): boolean {
    return this.stage === 'EXPLORE' && !this.inCockpit && this.exploreOrbitBlend > 0.12;
  }

  public resetExploreOrbit(): void {
    // Wrap yaw to [-PI, PI] so returning behind stern always takes the shortest arc!
    const wrapped = Math.atan2(Math.sin(this.exploreOrbitYaw), Math.cos(this.exploreOrbitYaw));
    this.exploreOrbitYaw = wrapped;
    this.targetExploreOrbitYaw = 0;
    this.targetExploreOrbitPitch = 0.245;
    this.targetExploreOrbitDist = 9.69;
    this.exploreOrbitActive = false;
  }

  /**
   * Resets camera & state cleanly back to the illuminated HERO overview pose (used on EXIT DIVE).
   */
  public resetToHero(subRoot: THREE.Object3D): void {
    this.activeMove = null;
    this.inCockpit = false;
    this.cockpitBlend = 0;
    this.isDragging = false;
    this.orbitYaw = 0;
    this.orbitPitch = 0;
    this.targetOrbitYaw = 0;
    this.targetOrbitPitch = 0;
    this.exploreOrbitActive = false;
    this.exploreOrbitBlend = 0;
    this.exploreOrbitYaw = 0;
    this.targetExploreOrbitYaw = 0;
    this.exploreOrbitPitch = 0.245;
    this.targetExploreOrbitPitch = 0.245;
    this.exploreOrbitDist = 9.69;
    this.targetExploreOrbitDist = 9.69;

    subRoot.updateMatrixWorld(true);
    this.currentPos.copy(this.holdPoses.HERO.pos).applyMatrix4(subRoot.matrixWorld);
    this.currentLook.copy(this.holdPoses.HERO.look).applyMatrix4(subRoot.matrixWorld);
    this.camera.fov = 46;
    this.camera.updateProjectionMatrix();
    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
    this.setStage('HERO');
  }

  /**
   * Jumps directly to EXPLORE chase camera (e.g., via header stage dot 3).
   */
  public enterExploreImmediate(subRoot: THREE.Object3D): void {
    this.activeMove = null;
    this.inCockpit = false;
    this.cockpitBlend = 0;
    this.exploreOrbitActive = false;
    this.exploreOrbitBlend = 0;
    this.exploreOrbitYaw = 0;
    this.targetExploreOrbitYaw = 0;
    this.exploreOrbitPitch = 0.245;
    this.targetExploreOrbitPitch = 0.245;
    this.exploreOrbitDist = 9.69;
    this.targetExploreOrbitDist = 9.69;

    subRoot.updateMatrixWorld(true);
    this.chasePos.set(0, 2.35, -9.4).applyMatrix4(subRoot.matrixWorld);
    this.chaseLook.set(0, 0.15, 8.0).applyMatrix4(subRoot.matrixWorld);
    this.currentPos.copy(this.chasePos);
    this.currentLook.copy(this.chaseLook);
    this.setStage('EXPLORE');
  }

  public isAnimatingMove(): boolean {
    return this.activeMove !== null;
  }

  public getStage(): CameraStage {
    return this.stage;
  }

  public isCockpitView(): boolean {
    return this.inCockpit;
  }

  public getCockpitBlend(): number {
    return this.cockpitBlend;
  }

  public setStage(stage: CameraStage): void {
    this.stage = stage;
    this.onStageChange?.(stage);
  }

  public unlockHero(): void {
    if (this.stage === 'PRE_ILLUMINATE') {
      this.setStage('HERO');
    }
  }

  /**
   * Starts Move 1, 2, or 3 seamlessly from the visitor's CURRENT live camera viewpoint.
   */
  public triggerMove(moveNum: 1 | 2 | 3, subRoot: THREE.Object3D): { panStart: number; panEnd: number; duration: number } | null {
    if (this.activeMove) return null;

    const toWorld = (v: THREE.Vector3) => v.clone().applyMatrix4(subRoot.matrixWorld);
    const startPos = this.currentPos.clone();
    const startLook = this.currentLook.clone();

    if (moveNum === 1) {
      const p1 = toWorld(new THREE.Vector3(-4.8, 0.85, 5.5));
      const p2 = toWorld(new THREE.Vector3(-1.8, 0.35, 6.7));
      const pEnd = toWorld(this.holdPoses.HOLD_1.pos);
      const lEnd = toWorld(this.holdPoses.HOLD_1.look);

      this.activeMove = {
        posCurve: new THREE.CatmullRomCurve3([startPos, p1, p2, pEnd], false, 'centripetal', 0.5),
        lookCurve: new THREE.CatmullRomCurve3([startLook, toWorld(new THREE.Vector3(0, -0.04, 1.8)), lEnd], false, 'centripetal', 0.5),
        elapsed: 0,
        duration: 2.35,
        targetStage: 'HOLD_1',
      };
      this.setStage('MOVE_1');
      return { panStart: -0.75, panEnd: 0.0, duration: 2.35 };
    }

    if (moveNum === 2) {
      const p1 = toWorld(new THREE.Vector3(0.4, 2.75, 5.2));
      const p2 = toWorld(new THREE.Vector3(1.5, 5.15, 0.6)); // Pass smoothly over canopy roof & masts
      const p3 = toWorld(new THREE.Vector3(5.8, 2.95, -0.6));
      const pEnd = toWorld(this.holdPoses.HOLD_2.pos);
      const lEnd = toWorld(this.holdPoses.HOLD_2.look);

      this.activeMove = {
        posCurve: new THREE.CatmullRomCurve3([startPos, p1, p2, p3, pEnd], false, 'centripetal', 0.5),
        lookCurve: new THREE.CatmullRomCurve3([startLook, toWorld(new THREE.Vector3(0, 0.3, 0.2)), lEnd], false, 'centripetal', 0.5),
        elapsed: 0,
        duration: 2.85,
        targetStage: 'HOLD_2',
      };
      this.setStage('MOVE_2');
      return { panStart: 0.0, panEnd: 0.8, duration: 2.85 };
    }

    // Move 3: Sweep beneath hull -> around stern -> settle behind & above facing open ocean
    const p1 = toWorld(new THREE.Vector3(4.8, -2.55, 1.1));
    const p2 = toWorld(new THREE.Vector3(0.5, -4.35, 0.35)); // Sweep directly beneath underside belly & ventral hatch
    const p3 = toWorld(new THREE.Vector3(-2.6, -2.55, -5.8));
    const p4 = toWorld(new THREE.Vector3(-1.8, 0.85, -8.8)); // Curve cleanly around stern fins & tail cone
    const pEnd = toWorld(new THREE.Vector3(0.0, 2.35, -9.4));
    const lEnd = toWorld(new THREE.Vector3(0.0, 0.15, 8.0));

    this.activeMove = {
      posCurve: new THREE.CatmullRomCurve3([startPos, p1, p2, p3, p4, pEnd], false, 'centripetal', 0.5),
      lookCurve: new THREE.CatmullRomCurve3(
        [startLook, toWorld(new THREE.Vector3(0, -0.35, -0.8)), toWorld(new THREE.Vector3(0, 0.0, -2.2)), lEnd],
        false,
        'centripetal',
        0.5,
      ),
      elapsed: 0,
      duration: 3.3,
      targetStage: 'EXPLORE',
    };
    this.setStage('MOVE_3');
    return { panStart: 0.75, panEnd: -0.25, duration: 3.3 };
  }

  public toggleCockpit(): boolean {
    if (this.stage !== 'EXPLORE') return false;
    this.inCockpit = !this.inCockpit;
    return this.inCockpit;
  }

  public update(
    delta: number,
    subRoot: THREE.Object3D,
    modelContainer: THREE.Object3D,
    speedNorm: number,
    thrustInput = 0,
    getFloorY?: (x: number, z: number) => number,
  ): void {
    const dt = Math.min(0.05, delta);
    const expLerp = (rate: number) => 1 - Math.exp(-rate * dt);

    // Framerate-independent smooth pointer parallax
    this.smoothPointerX = THREE.MathUtils.lerp(this.smoothPointerX, this.pointerX, expLerp(5.5));
    this.smoothPointerY = THREE.MathUtils.lerp(this.smoothPointerY, this.pointerY, expLerp(5.5));

    if (this.activeMove) {
      this.activeMove.elapsed += dt;
      const rawT = Math.min(1, this.activeMove.elapsed / this.activeMove.duration);
      const eased = rawT < 0.5 ? 16 * rawT ** 5 : 1 - Math.pow(-2 * rawT + 2, 5) / 2;

      this.activeMove.posCurve.getPoint(eased, this.currentPos);
      this.activeMove.lookCurve.getPoint(eased, this.currentLook);

      this.orbitYaw = THREE.MathUtils.lerp(this.orbitYaw, 0, expLerp(5.5));
      this.orbitPitch = THREE.MathUtils.lerp(this.orbitPitch, 0, expLerp(5.5));
      this.targetOrbitYaw = 0;
      this.targetOrbitPitch = 0;

      if (rawT >= 1) {
        const nextStage = this.activeMove.targetStage;
        this.activeMove = null;
        if (nextStage === 'EXPLORE') {
          this.chasePos.copy(this.currentPos);
          this.chaseLook.copy(this.currentLook);
          this.exploreOrbitActive = false;
          this.exploreOrbitBlend = 0;
          this.exploreOrbitYaw = 0;
          this.targetExploreOrbitYaw = 0;
          this.exploreOrbitPitch = 0.245;
          this.targetExploreOrbitPitch = 0.245;
          this.exploreOrbitDist = 9.69;
          this.targetExploreOrbitDist = 9.69;
        }
        this.setStage(nextStage);
      }

      if (Math.abs(this.camera.fov - 46) > 0.02) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, 46, expLerp(4.5));
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      return;
    }

    if (this.stage === 'EXPLORE') {
      const targetBlend = this.inCockpit ? 1 : 0;
      this.cockpitBlend = THREE.MathUtils.lerp(this.cockpitBlend, targetBlend, expLerp(4.4));

      // When the pilot presses W/S to move again (and isn't actively dragging), smoothly glide camera back to chase!
      if (Math.abs(thrustInput) > 0.05 && !this.isDragging && this.exploreOrbitActive) {
        this.resetExploreOrbit();
      }

      // Desired rear chase pose in world space (zero GC allocations)
      this.tmpDesiredChasePos.set(0, 2.35, -9.4).applyMatrix4(subRoot.matrixWorld);
      this.tmpDesiredChaseLook.set(0, 0.15, 8.0).applyMatrix4(subRoot.matrixWorld);
      this.chasePos.lerp(this.tmpDesiredChasePos, expLerp(5.2));
      this.chaseLook.lerp(this.tmpDesiredChaseLook, expLerp(6.8));

      // Smooth 360° live underwater vehicle orbit around subRoot when stopped / dragging!
      const orbitTarget = this.exploreOrbitActive && !this.inCockpit ? 1 : 0;
      this.exploreOrbitBlend = THREE.MathUtils.lerp(this.exploreOrbitBlend, orbitTarget, expLerp(4.8));
      this.exploreOrbitYaw = THREE.MathUtils.lerp(this.exploreOrbitYaw, this.targetExploreOrbitYaw, expLerp(7.8));
      this.exploreOrbitPitch = THREE.MathUtils.lerp(this.exploreOrbitPitch, this.targetExploreOrbitPitch, expLerp(7.8));
      this.exploreOrbitDist = THREE.MathUtils.lerp(this.exploreOrbitDist, this.targetExploreOrbitDist, expLerp(6.5));

      const cosEl = Math.cos(this.exploreOrbitPitch);
      const ox = Math.sin(this.exploreOrbitYaw) * cosEl * this.exploreOrbitDist;
      const oy = 0.15 + Math.sin(this.exploreOrbitPitch) * this.exploreOrbitDist;
      const oz = -Math.cos(this.exploreOrbitYaw) * cosEl * this.exploreOrbitDist;
      this.tmpExploreOrbitPos.set(ox, oy, oz).applyMatrix4(subRoot.matrixWorld);
      if (getFloorY) {
        const minCamY = getFloorY(this.tmpExploreOrbitPos.x, this.tmpExploreOrbitPos.z) + 0.85;
        if (this.tmpExploreOrbitPos.y < minCamY) {
          this.tmpExploreOrbitPos.y = minCamY;
        }
      }
      this.tmpExploreOrbitLook.set(0, 0.15, 0.15).applyMatrix4(subRoot.matrixWorld);

      this.tmpExteriorPos.lerpVectors(this.chasePos, this.tmpExploreOrbitPos, this.exploreOrbitBlend);
      this.tmpExteriorLook.lerpVectors(this.chaseLook, this.tmpExploreOrbitLook, this.exploreOrbitBlend);

      // Pilot eye level inside refined GLB Cockpit_Interior
      this.tmpHeadOffset.set(this.smoothPointerX * 0.032, this.smoothPointerY * 0.018, 0);
      this.tmpCockpitPos.set(0.0, -0.025, 2.57).add(this.tmpHeadOffset).applyMatrix4(modelContainer.matrixWorld);
      this.tmpCockpitLook
        .set(this.smoothPointerX * 0.28, -0.24 + this.smoothPointerY * 0.14, 4.65)
        .applyMatrix4(modelContainer.matrixWorld);

      this.currentPos.lerpVectors(this.tmpExteriorPos, this.tmpCockpitPos, this.cockpitBlend);
      this.currentLook.lerpVectors(this.tmpExteriorLook, this.tmpCockpitLook, this.cockpitBlend);

      const targetFov = THREE.MathUtils.lerp(46 + speedNorm * 5.5, 61, this.cockpitBlend);
      if (Math.abs(this.camera.fov - targetFov) > 0.02) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, expLerp(4.8));
        this.camera.updateProjectionMatrix();
      }
      this.camera.position.copy(this.currentPos);
      this.camera.lookAt(this.currentLook);
      return;
    }

    // Static / Interactive Hold States (PRE_ILLUMINATE, HERO, HOLD_1, HOLD_2)
    const poseKey: 'HERO' | 'HOLD_1' | 'HOLD_2' =
      this.stage === 'HOLD_1' ? 'HOLD_1' : this.stage === 'HOLD_2' ? 'HOLD_2' : 'HERO';
    const basePose = this.holdPoses[poseKey];

    this.orbitYaw = THREE.MathUtils.lerp(this.orbitYaw, this.targetOrbitYaw, expLerp(6.8));
    this.orbitPitch = THREE.MathUtils.lerp(this.orbitPitch, this.targetOrbitPitch, expLerp(6.8));

    this.tmpOffset.copy(basePose.pos).sub(basePose.look);
    this.tmpSph.setFromVector3(this.tmpOffset);
    this.tmpSph.theta += this.orbitYaw;
    this.tmpSph.phi = THREE.MathUtils.clamp(this.tmpSph.phi - this.orbitPitch, 0.35, Math.PI - 0.35);
    this.tmpOrbitedPos.setFromSpherical(this.tmpSph).add(basePose.look);

    const parallaxScale = this.stage === 'PRE_ILLUMINATE' ? 0.12 : 1.0;
    this.tmpCamRight.subVectors(basePose.look, this.tmpOrbitedPos).cross(this.upAxis).normalize();

    this.tmpParallaxPos
      .copy(this.tmpOrbitedPos)
      .addScaledVector(this.tmpCamRight, this.smoothPointerX * 0.85 * parallaxScale)
      .addScaledVector(this.upAxis, this.smoothPointerY * 0.52 * parallaxScale);

    this.tmpParallaxLook
      .copy(basePose.look)
      .addScaledVector(this.tmpCamRight, this.smoothPointerX * 0.22 * parallaxScale)
      .addScaledVector(this.upAxis, this.smoothPointerY * 0.14 * parallaxScale);

    this.currentPos.lerp(this.tmpParallaxPos, expLerp(8.0));
    this.currentLook.lerp(this.tmpParallaxLook, expLerp(8.0));

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
