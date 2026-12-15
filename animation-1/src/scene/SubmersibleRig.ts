import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface BubbleParticle {
  alive: boolean;
  age: number;
  maxAge: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  wobblePhase: number;
  riseSpeed: number;
}

/**
 * World-space underwater cavitation bubble trail emitted directly behind all 4 spinning propellers
 * whenever the submersible accelerates or cruises through the ocean.
 */
class PropellerBubbleSystem {
  private readonly maxCount = 460;
  private readonly pool: BubbleParticle[] = [];
  private cursor = 0;
  private emitCarry = 0;

  private readonly positions: Float32Array;
  private readonly sizes: Float32Array;
  private readonly alphas: Float32Array;
  private readonly geometry: THREE.BufferGeometry;
  private readonly material: THREE.ShaderMaterial;
  public readonly points: THREE.Points;

  private readonly tmpWorldPos = new THREE.Vector3();
  private readonly tmpBack = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpUp = new THREE.Vector3();

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.maxCount * 3);
    this.sizes = new Float32Array(this.maxCount);
    this.alphas = new Float32Array(this.maxCount);

    for (let i = 0; i < this.maxCount; i++) {
      this.pool.push({
        alive: false,
        age: 0,
        maxAge: 1,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 0,
        wobblePhase: 0,
        riseSpeed: 0.7,
      });
      this.positions[i * 3 + 1] = -999;
    }

    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geometry.setAttribute('aSize', new THREE.BufferAttribute(this.sizes, 1));
    this.geometry.setAttribute('aAlpha', new THREE.BufferAttribute(this.alphas, 1));

    this.material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending,
      uniforms: {
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.5) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aAlpha;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vAlpha = aAlpha;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.2, -mv.z);
          gl_PointSize = clamp(aSize * uPixelRatio * (195.0 / dist), 1.5, 22.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          if (vAlpha <= 0.005) discard;
          vec2 c = (gl_PointCoord - 0.5) * 2.0;
          float r2 = dot(c, c);
          if (r2 > 1.0) discard;
          float r = sqrt(r2);
          // Realistic underwater spherical air bubble: clear rim refraction + top-left bright specular crescent!
          float rim = smoothstep(0.45, 0.96, r) * (1.0 - smoothstep(0.92, 1.0, r));
          float core = (1.0 - r) * 0.22;
          vec2 hlPos = c - vec2(-0.32, -0.34);
          float highlight = exp(-dot(hlPos, hlPos) * 14.0) * 0.95;
          vec3 bubbleCol = mix(vec3(0.48, 0.80, 0.96), vec3(0.92, 0.98, 1.0), clamp(highlight + rim * 0.65, 0.0, 1.0));
          float alpha = clamp((rim * 0.78 + core + highlight) * vAlpha, 0.0, 0.92);
          gl_FragColor = vec4(bubbleCol, alpha);
        }
      `,
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
  }

  private spawnOne(
    origin: THREE.Vector3,
    backDir: THREE.Vector3,
    rightDir: THREE.Vector3,
    upDir: THREE.Vector3,
    jetSpeed: number,
    isStern: boolean,
  ): void {
    const b = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % this.maxCount;

    const ringAngle = Math.random() * Math.PI * 2;
    const shroudR = (isStern ? 0.14 : 0.21) * (0.25 + Math.random() * 0.85);
    const rx = Math.cos(ringAngle) * shroudR;
    const ry = Math.sin(ringAngle) * shroudR;

    b.alive = true;
    b.age = 0;
    b.maxAge = 1.6 + Math.random() * 2.1;

    // Emit right behind the spinning propeller blades
    b.x = origin.x + backDir.x * 0.26 + rightDir.x * rx + upDir.x * ry;
    b.y = origin.y + backDir.y * 0.26 + rightDir.y * rx + upDir.y * ry;
    b.z = origin.z + backDir.z * 0.26 + rightDir.z * rx + upDir.z * ry;

    // Helical propeller vortex swirl + backward hydro-jet burst!
    const swirl = 0.65 + Math.random() * 0.85;
    const tangX = -Math.sin(ringAngle) * swirl;
    const tangY = Math.cos(ringAngle) * swirl;
    const spd = jetSpeed * (0.72 + Math.random() * 0.56);

    b.vx = backDir.x * spd + rightDir.x * tangX + upDir.x * tangY + (Math.random() - 0.5) * 0.35;
    b.vy = backDir.y * spd + rightDir.y * tangX + upDir.y * tangY + (Math.random() - 0.5) * 0.25;
    b.vz = backDir.z * spd + rightDir.z * tangX + upDir.z * tangY + (Math.random() - 0.5) * 0.35;

    // Natural mix of fine sparkling micro-bubbles + prominent cavitation bubbles
    const big = Math.random() < 0.26;
    b.size = big ? 0.68 + Math.random() * 0.62 : 0.28 + Math.random() * 0.38;
    b.wobblePhase = Math.random() * Math.PI * 2;
    b.riseSpeed = big ? 0.85 + Math.random() * 0.55 : 0.38 + Math.random() * 0.42;
  }

  public update(
    elapsed: number,
    dt: number,
    subRoot: THREE.Object3D,
    propellers: THREE.Object3D[],
    speedNorm: number,
    thrustActive: number,
    steerAmount: number,
    illuminated: boolean,
  ): void {
    // Emit crisp propeller wake bubbles whenever accelerating or cruising!
    if (illuminated && propellers.length > 0) {
      // Strong cavitation burst on thrust press + continuous prop wash proportional to speed
      const activity = Math.max(speedNorm * 0.95, Math.abs(thrustActive) * 1.15);
      const ratePerSec = activity > 0.03 ? 28 + activity * 155 : 4; // gentle idle micro-bubbles -> thick accelerating wake!
      this.emitCarry += ratePerSec * dt;

      if (this.emitCarry >= 1) {
        const toSpawn = Math.min(18, Math.floor(this.emitCarry));
        this.emitCarry -= toSpawn;

        // Compute world backward, right, and up axes of submersible once per frame
        this.tmpBack.set(0, 0, -1).applyQuaternion(subRoot.quaternion).normalize();
        if (thrustActive < -0.1) this.tmpBack.negate(); // Reverse thrust pushes bubbles forward!
        this.tmpRight.set(1, 0, 0).applyQuaternion(subRoot.quaternion).normalize();
        this.tmpUp.set(0, 1, 0).applyQuaternion(subRoot.quaternion).normalize();

        const jetSpeed = 1.6 + activity * 5.4;

        for (let k = 0; k < toSpawn; k++) {
          // Slight bias toward outer turning propeller when steering A/D
          const propIdx = (this.cursor + k) % propellers.length;
          const prop = propellers[propIdx];
          prop.getWorldPosition(this.tmpWorldPos);
          const isStern = prop.name.includes('Stern');
          const isPort = prop.name.includes('Port');
          const steerBoost = isPort ? Math.max(0, -steerAmount * 0.6) : Math.max(0, steerAmount * 0.6);
          this.spawnOne(this.tmpWorldPos, this.tmpBack, this.tmpRight, this.tmpUp, jetSpeed + steerBoost * 1.5, isStern);
        }
      }
    }

    // Integrate world-space water drag, buoyancy rise & gentle wobble
    const drag = Math.exp(-2.35 * dt);
    let anyChanged = false;
    for (let i = 0; i < this.maxCount; i++) {
      const b = this.pool[i];
      if (!b.alive) {
        if (this.alphas[i] !== 0) {
          this.alphas[i] = 0;
          anyChanged = true;
        }
        continue;
      }

      anyChanged = true;
      b.age += dt;
      if (b.age >= b.maxAge) {
        b.alive = false;
        this.alphas[i] = 0;
        this.positions[i * 3 + 1] = -999;
        continue;
      }

      const lifeT = b.age / b.maxAge;
      b.vx *= drag;
      b.vz *= drag;
      b.vy = THREE.MathUtils.lerp(b.vy, b.riseSpeed, Math.min(1, dt * 2.4));

      // Gentle rising corkscrew wobble
      const wobX = Math.sin(elapsed * 3.8 + b.wobblePhase) * 0.22 * dt;
      const wobZ = Math.cos(elapsed * 3.2 + b.wobblePhase * 1.3) * 0.22 * dt;

      b.x += b.vx * dt + wobX;
      b.y += b.vy * dt;
      b.z += b.vz * dt + wobZ;

      this.positions[i * 3] = b.x;
      this.positions[i * 3 + 1] = b.y;
      this.positions[i * 3 + 2] = b.z;
      // Bubbles expand gently as they leave the propeller slipstream
      this.sizes[i] = b.size * (0.85 + lifeT * 0.55);
      // Crisp fade-in right behind blades, smooth dissolve at end of wake
      const fadeIn = Math.min(1, lifeT * 9.0);
      const fadeOut = Math.pow(Math.max(0, 1 - lifeT), 1.45);
      this.alphas[i] = fadeIn * fadeOut * 0.85;
    }

    if (anyChanged) {
      (this.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (this.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}

export class SubmersibleRig {
  public readonly root = new THREE.Group();
  public readonly modelContainer = new THREE.Group();

  private hullMesh: THREE.Object3D | null = null;
  private viewportGlass: THREE.Object3D | null = null;
  private canopyGlass: THREE.Object3D | null = null;
  private headlampsMesh: THREE.Object3D | null = null;
  private cockpitInterior: THREE.Object3D | null = null;

  // Functional live cockpit instruments
  private speedNeedle: THREE.Object3D | null = null;
  private compassCard: THREE.Object3D | null = null;
  private headlampSwitch: THREE.Object3D | null = null;
  private headlampIndicatorMat: THREE.MeshStandardMaterial | null = null;
  public headlampHitTarget: THREE.Mesh | null = null;
  private switchHoverMat: THREE.MeshBasicMaterial | null = null;

  private propellers: THREE.Object3D[] = [];
  private headlampMaterials: THREE.MeshStandardMaterial[] = [];
  private headlampSpots: THREE.SpotLight[] = [];
  private beamCones: THREE.Mesh[] = [];
  private readonly bubbles: PropellerBubbleSystem;

  private cabinCoolFill: THREE.PointLight;
  private cabinWarmGlow: THREE.PointLight;
  private heroPoolLight: THREE.SpotLight;
  private heroPoolTarget = new THREE.Object3D();
  private envMap: THREE.Texture | null = null;

  private headlampsEnabled = false;
  private headlampPower = 0;
  private smoothNeedleAngle = (3 * Math.PI) / 4; // 0 KTS lower-left rest
  private smoothCompassAngle = 0;
  private smoothSwitchAngle = -0.49; // ON tilted up
  private switchHovered = false;

  constructor(scene: THREE.Scene, envMap?: THREE.Texture) {
    this.envMap = envMap ?? null;
    this.root.add(this.modelContainer);

    // Overhead tight pool of light for the black opening hero frame
    this.heroPoolLight = new THREE.SpotLight(0xd9e8f7, 42, 24, Math.PI * 0.16, 0.72, 1.4);
    this.heroPoolLight.position.set(-1.5, 9.5, 2.5);
    this.heroPoolTarget.position.set(0, -0.2, 0.4);
    this.heroPoolLight.target = this.heroPoolTarget;
    scene.add(this.heroPoolLight);
    scene.add(this.heroPoolTarget);

    // Refined low-glare cockpit lighting
    this.cabinCoolFill = new THREE.PointLight(0x88b4dc, 0, 4.5, 1.6);
    this.cabinCoolFill.position.set(0, 0.14, 2.68);
    this.modelContainer.add(this.cabinCoolFill);

    this.cabinWarmGlow = new THREE.PointLight(0xffa242, 0, 5.2, 1.6);
    this.cabinWarmGlow.position.set(0, -0.04, 2.92);
    this.modelContainer.add(this.cabinWarmGlow);

    this.createHeadlampBeams();
    this.bubbles = new PropellerBubbleSystem(scene);
    scene.add(this.root);
  }

  private createHeadlampBeams(): void {
    const beamConfigs = [
      { pos: new THREE.Vector3(-1.98, -0.28, 1.05), dir: new THREE.Vector3(-0.07, -0.15, 1.0), color: 0xfff0d4, angle: 0.54, len: 42, intensity: 185, dist: 96 },
      { pos: new THREE.Vector3( 1.98, -0.28, 1.05), dir: new THREE.Vector3( 0.07, -0.15, 1.0), color: 0xfff0d4, angle: 0.54, len: 42, intensity: 185, dist: 96 },
      { pos: new THREE.Vector3( 0.00, -0.78, 3.68), dir: new THREE.Vector3( 0.00, -0.06, 1.0), color: 0xedf6ff, angle: 0.46, len: 48, intensity: 250, dist: 112 },
    ];

    const makeConeShader = (color: THREE.Color) =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uColor: { value: color },
          uPower: { value: 0 },
          uCockpitFade: { value: 1 },
        },
        vertexShader: `
          varying float vAxial;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            vAxial = 1.0 - uv.y;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            vNormalView = normalize(normalMatrix * normal);
            vViewDir = normalize(-mv.xyz);
            gl_Position = projectionMatrix * mv;
          }
        `,
        fragmentShader: `
          uniform vec3 uColor;
          uniform float uPower;
          uniform float uCockpitFade;
          varying float vAxial;
          varying vec3 vNormalView;
          varying vec3 vViewDir;
          void main() {
            float nearFade = smoothstep(0.02, 0.16, vAxial);
            float farFade = pow(max(0.0, 1.0 - vAxial), 1.85);
            float viewDot = abs(dot(normalize(vNormalView), normalize(vViewDir)));
            float rim = smoothstep(0.08, 0.85, viewDot);
            float alpha = nearFade * farFade * rim * uPower * uCockpitFade * 0.115;
            gl_FragColor = vec4(uColor, alpha);
          }
        `,
      });

    for (const cfg of beamConfigs) {
      const spot = new THREE.SpotLight(cfg.color, 0, cfg.dist, cfg.angle, 0.62, 1.15);
      spot.position.copy(cfg.pos);
      const target = new THREE.Object3D();
      target.position.copy(cfg.pos).addScaledVector(cfg.dir, 18);
      spot.userData.maxIntensity = cfg.intensity;
      this.modelContainer.add(spot);
      this.modelContainer.add(target);
      spot.target = target;
      this.headlampSpots.push(spot);

      const radiusBottom = Math.tan(cfg.angle * 0.62) * cfg.len;
      const coneGeo = new THREE.ConeGeometry(radiusBottom, cfg.len, 24, 1, true);
      coneGeo.translate(0, -cfg.len * 0.5, 0);
      // Rotate -PI/2 so the cone opens FORWARD along +Z (matching Object3D.lookAt!)
      coneGeo.rotateX(-Math.PI / 2);

      const coneMat = makeConeShader(new THREE.Color(cfg.color));
      const cone = new THREE.Mesh(coneGeo, coneMat);
      cone.position.copy(cfg.pos);
      cone.lookAt(cfg.pos.clone().add(cfg.dir));
      cone.renderOrder = 3;
      this.modelContainer.add(cone);
      this.beamCones.push(cone);
    }
  }

  public async load(onProgress: (ratio: number) => void): Promise<void> {
    const loader = new GLTFLoader();

    return new Promise((resolve, reject) => {
      loader.load(
        '/models/submersible.glb',
        (gltf) => {
          const model = gltf.scene;
          this.modelContainer.add(model);

          let headlampPivot: THREE.Object3D | null = null;

          model.traverse((obj) => {
            if (obj.name.startsWith('Hull')) {
              this.hullMesh = obj;
            } else if (obj.name.startsWith('Viewport_Glass')) {
              this.viewportGlass = obj;
            } else if (obj.name.startsWith('Canopy_Glass')) {
              this.canopyGlass = obj;
            } else if (obj.name.startsWith('Headlamps')) {
              this.headlampsMesh = obj;
            } else if (obj.name.startsWith('Cockpit_Interior')) {
              this.cockpitInterior = obj;
            } else if (obj.name === 'Cockpit_Speed_Needle') {
              this.speedNeedle = obj;
            } else if (obj.name === 'Cockpit_Compass_Card') {
              this.compassCard = obj;
            } else if (obj.name === 'Cockpit_Headlamp_Switch') {
              this.headlampSwitch = obj;
            } else if (obj.name === 'Cockpit_Headlamp_Pivot') {
              headlampPivot = obj;
            } else if (obj.name.startsWith('Propeller_')) {
              this.propellers.push(obj);
            }

            if (obj instanceof THREE.Mesh) {
              obj.castShadow = false;
              obj.receiveShadow = false;

              const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
              for (const mat of mats) {
                if (!mat) continue;

                if (obj.name.startsWith('Viewport_Glass') || obj.name.startsWith('Canopy_Glass')) {
                  const std = mat as THREE.MeshPhysicalMaterial;
                  std.transparent = true;
                  std.opacity = obj.name.startsWith('Viewport_Glass') ? 0.13 : 0.18;
                  std.roughness = 0.032;
                  std.metalness = 0.04;
                  std.clearcoat = 1.0;
                  std.clearcoatRoughness = 0.025;
                  std.reflectivity = 0.92;
                  std.ior = 1.5;
                  std.transmission = 0;
                  std.depthWrite = false;
                  std.side = THREE.DoubleSide;
                  if (this.envMap) {
                    std.envMap = this.envMap;
                    std.envMapIntensity = obj.name.startsWith('Viewport_Glass') ? 1.05 : 0.75;
                  }
                  obj.renderOrder = 2;
                } else if (obj.name.startsWith('Headlamps')) {
                  const std = mat as THREE.MeshStandardMaterial;
                  std.emissiveIntensity = 0;
                  this.headlampMaterials.push(std);
                } else if (obj.name === 'Cockpit_Headlamp_Indicator') {
                  const std = mat as THREE.MeshStandardMaterial;
                  std.emissiveIntensity = 0.15;
                  this.headlampIndicatorMat = std;
                } else if (obj.name.startsWith('Cockpit_')) {
                  const std = mat as THREE.MeshStandardMaterial;
                  if (this.envMap && std.metalness > 0.4) {
                    std.envMap = this.envMap;
                    std.envMapIntensity = 0.65;
                  }
                  if (std.name === 'Cockpit_Speed_Dial' || std.name === 'Cockpit_Compass_Card_Mat') {
                    std.emissiveIntensity = 1.15;
                  } else if (std.name === 'Cockpit_Displays') {
                    std.emissiveIntensity = 1.25;
                  } else if (std.name === 'Cockpit_Switch_Panel') {
                    std.emissiveIntensity = 0.48;
                  } else if (std.name === 'Cockpit_Cyan_LED' || std.name === 'Cockpit_Needle_Mat') {
                    std.emissiveIntensity = 1.85;
                  } else if (std.name === 'Amber_Cabin_Light') {
                    std.emissiveIntensity = 1.1;
                  }
                } else if (this.envMap && (mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
                  const std = mat as THREE.MeshStandardMaterial;
                  std.envMap = this.envMap;
                  std.envMapIntensity = 0.48;
                }
              }
            }
          });

          if (headlampPivot) {
            const hitGeo = new THREE.BoxGeometry(0.095, 0.075, 0.095);
            const hitMat = new THREE.MeshBasicMaterial({
              color: 0xf4c47a,
              transparent: true,
              opacity: 0.0,
              depthWrite: false,
            });
            this.switchHoverMat = hitMat;
            this.headlampHitTarget = new THREE.Mesh(hitGeo, hitMat);
            this.headlampHitTarget.name = 'Cockpit_Headlamp_Hitbox';
            this.headlampHitTarget.position.set(0, 0.014, 0);
            (headlampPivot as THREE.Object3D).add(this.headlampHitTarget);
          }

          onProgress(1);
          resolve();
        },
        (evt) => {
          if (evt.total > 0) {
            onProgress(evt.loaded / evt.total);
          } else {
            onProgress(0.65);
          }
        },
        (err) => reject(err),
      );
    });
  }

  public setIlluminated(on: boolean): void {
    this.headlampsEnabled = on;
  }

  public isHeadlampsEnabled(): boolean {
    return this.headlampsEnabled;
  }

  public toggleHeadlamps(): boolean {
    this.headlampsEnabled = !this.headlampsEnabled;
    return this.headlampsEnabled;
  }

  public setSwitchHovered(hovered: boolean): void {
    this.switchHovered = hovered;
  }

  public getNamedParts(): Record<string, THREE.Object3D | THREE.Object3D[] | null> {
    return {
      hull: this.hullMesh,
      viewportGlass: this.viewportGlass,
      canopyGlass: this.canopyGlass,
      headlamps: this.headlampsMesh,
      cockpitInterior: this.cockpitInterior,
      speedNeedle: this.speedNeedle,
      compassCard: this.compassCard,
      headlampSwitch: this.headlampSwitch,
      propellers: this.propellers,
    };
  }

  public update(
    elapsed: number,
    delta: number,
    speedKnots: number,
    speedNorm: number,
    thrustActive: number,
    steerAmount: number,
    headingYaw: number,
    inTourOrPlay: boolean,
    cockpitBlend: number,
    oceanUnlocked: boolean,
  ): void {
    const dt = Math.min(0.05, delta);
    const expLerp = (rate: number) => 1 - Math.exp(-rate * dt);

    const targetPower = this.headlampsEnabled ? 1 : 0;
    this.headlampPower = THREE.MathUtils.lerp(this.headlampPower, targetPower, expLerp(5.5));

    for (const mat of this.headlampMaterials) {
      mat.emissiveIntensity = this.headlampPower * 4.2;
    }

    for (let i = 0; i < this.headlampSpots.length; i++) {
      const maxI = (this.headlampSpots[i].userData.maxIntensity as number) ?? 150;
      this.headlampSpots[i].intensity = this.headlampPower * maxI;
    }

    const cockpitConeFactor = THREE.MathUtils.lerp(1.0, 0.42, cockpitBlend);
    for (const cone of this.beamCones) {
      const mat = cone.material as THREE.ShaderMaterial;
      mat.uniforms.uPower.value = this.headlampPower;
      mat.uniforms.uCockpitFade.value = cockpitConeFactor;
      cone.visible = this.headlampPower > 0.01;
    }

    const cabinActive = oceanUnlocked ? 1 : 0.25;
    const warmTarget = THREE.MathUtils.lerp(2.4, 0.42, cockpitBlend) * cabinActive;
    const coolTarget = THREE.MathUtils.lerp(0.35, 1.15, cockpitBlend) * cabinActive;
    this.cabinWarmGlow.intensity = THREE.MathUtils.lerp(this.cabinWarmGlow.intensity, warmTarget, expLerp(4.2));
    this.cabinCoolFill.intensity = THREE.MathUtils.lerp(this.cabinCoolFill.intensity, coolTarget, expLerp(4.2));

    if (this.speedNeedle) {
      const clampedKts = THREE.MathUtils.clamp(speedKnots, 0, 20);
      const targetNeedle = (3 * Math.PI) / 4 - (clampedKts / 20) * ((3 * Math.PI) / 2);
      this.smoothNeedleAngle = THREE.MathUtils.lerp(this.smoothNeedleAngle, targetNeedle, expLerp(7.0));
      this.speedNeedle.rotation.set(0, this.smoothNeedleAngle, 0);
    }

    if (this.compassCard) {
      const targetCompass = -headingYaw;
      this.smoothCompassAngle = THREE.MathUtils.lerp(this.smoothCompassAngle, targetCompass, expLerp(7.5));
      this.compassCard.rotation.set(0, this.smoothCompassAngle, 0);
    }

    if (this.headlampSwitch) {
      const targetSwitch = this.headlampsEnabled ? -0.49 : 0.49;
      this.smoothSwitchAngle = THREE.MathUtils.lerp(this.smoothSwitchAngle, targetSwitch, expLerp(14.0));
      this.headlampSwitch.rotation.set(this.smoothSwitchAngle, 0, 0);
    }
    if (this.headlampIndicatorMat) {
      const targetEmissive = this.headlampsEnabled ? 2.6 : 0.14;
      this.headlampIndicatorMat.emissiveIntensity = THREE.MathUtils.lerp(
        this.headlampIndicatorMat.emissiveIntensity,
        targetEmissive,
        expLerp(10.0),
      );
      this.headlampIndicatorMat.emissive.setHex(this.headlampsEnabled ? 0xffb84d : 0x6e3a18);
    }
    if (this.switchHoverMat) {
      const targetHoverAlpha = this.switchHovered && cockpitBlend > 0.65 ? 0.14 : 0.0;
      this.switchHoverMat.opacity = THREE.MathUtils.lerp(this.switchHoverMat.opacity, targetHoverAlpha, expLerp(12.0));
    }

    const poolTarget = inTourOrPlay ? 12 : 42 - (oceanUnlocked ? 18 : 0);
    this.heroPoolLight.intensity = THREE.MathUtils.lerp(this.heroPoolLight.intensity, poolTarget, expLerp(2.8));
    this.heroPoolLight.position.set(this.root.position.x - 1.5, this.root.position.y + 9.5, this.root.position.z + 2.5);
    this.heroPoolTarget.position.copy(this.root.position);

    this.modelContainer.position.y = Math.sin(elapsed * 1.15) * 0.055;

    // Spin all 4 GLB propellers cleanly around their local hub shaft axis (local Y in glTF!)
    const baseSpin = 1.4 + Math.max(speedNorm, Math.abs(thrustActive) * 0.85) * 18.0;
    for (const prop of this.propellers) {
      const isPort = prop.name.includes('Port');
      const diff = isPort ? -steerAmount * 5.0 : steerAmount * 5.0;
      prop.rotateY((baseSpin + diff) * dt);
    }

    // Update world transforms BEFORE reading live propeller positions for bubble trails!
    this.root.updateMatrixWorld(true);
    this.bubbles.update(elapsed, dt, this.root, this.propellers, speedNorm, thrustActive, steerAmount, oceanUnlocked);
  }
}
