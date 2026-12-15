import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface DiscoveryZone {
  id: string;
  tag: string;
  title: string;
  description: string;
  position: THREE.Vector3;
  radius: number;
}

// Wreck world placement along the natural initial exploration corridor (+Z)
export const WRECK_X = -8.0;
export const WRECK_Z = 44.0;
export const WRECK_YAW = 1.22;
export const WRECK_ROLL = -0.24;
export const WRECK_PITCH = 0.05;

// Iconic sunken RMS Titanic resting ahead-right, razor-sharp bow pointing toward the diver excavation site
export const TITANIC_X = 28.0;
export const TITANIC_Z = 92.0;
export const TITANIC_YAW = -2.45;
export const TITANIC_ROLL = 0.085;
export const TITANIC_PITCH = 0.04;

// Active human saturation-diver relic excavation site beside Titanic's bow debris apron
export const ARTIFACT_X = 9.5;
export const ARTIFACT_Z = 56.0;

// Fiery deep-sea hydrothermal volcanic vent fields
const VENT_SITES = [
  { x: -24.0, z: 66.0 },
  { x: 34.0, z: 40.0 },
];

export const DISCOVERY_ZONES: DiscoveryZone[] = [
  {
    id: 'shipwreck-breach',
    tag: 'HIGH-CRI OPTICS · WRECK SURVEY',
    title: 'Sunken Freighter · Midship Breach',
    description:
      'Dual high-output LED arrays and a lower chin spot penetrate abyssal silt, resolving corroded steel ribs and deep hull cavities without backscatter.',
    position: new THREE.Vector3(-4, -1.5, 34),
    radius: 15,
  },
  {
    id: 'pelagic-shoals',
    tag: 'PROPULSION · RIM-DRIVE QUARTET',
    title: 'Dolphin & Pelagic Shoal Shelf',
    description:
      'Four shrouded rim-drive thrusters minimize acoustic signature, letting PRATHAM glide alongside dolphins and silver-blue, gold, and copper shoals.',
    position: new THREE.Vector3(16, -2.0, 22),
    radius: 15,
  },
  {
    id: 'diver-excavation',
    tag: 'EXPEDITION TEAM · ARTIFACT RECOVERY',
    title: 'Deep-Sea Divers · Relic Excavation',
    description:
      'Three saturation divers sweep portable searchlights across a half-buried brass steamer chest and fallen bridge telegraph along Titanic’s bow debris field.',
    position: new THREE.Vector3(ARTIFACT_X, -2.5, ARTIFACT_Z),
    radius: 15,
  },
  {
    id: 'rms-titanic',
    tag: 'HISTORIC WRECK · 3,800 M DEPTH',
    title: 'RMS Titanic · Bow & Promenade Decks',
    description:
      'Towering riveted black steel, twin raked buff funnels, and draped rusticles emerge from the blue mist — its oxide-red keel buried deep in ocean silt.',
    position: new THREE.Vector3(16.0, -0.5, 76.0),
    radius: 24,
  },
  {
    id: 'abyssal-hazards',
    tag: 'HAZARD ZONE · HYDROTHERMAL & MINES',
    title: 'Volcanic Vents & Naval Minefield',
    description:
      'Superheated volcanic fissures, tethered contact mines, giant octopuses, and bioluminescent anglerfish guard the jagged trench beyond the wreck corridor.',
    position: new THREE.Vector3(-22.0, -2.5, 64.0),
    radius: 18,
  },
];

function baseSeabedHeight(x: number, z: number): number {
  // Endless natural undulating ocean floor (no boundary wall!)
  const s1 = Math.sin(x * 0.042) * Math.cos(z * 0.039) * 2.4;
  const s2 = Math.sin(x * 0.105 + 1.3) * Math.sin(z * 0.092 - 0.6) * 1.05;
  const s3 = Math.cos((x + z) * 0.21) * 0.42;
  const rolling = Math.sin(x * 0.017 - z * 0.014) * 2.2;
  return -11.2 + s1 + s2 + s3 + rolling;
}

/**
 * Evaluates seabed elevation anywhere in the endless ocean, including sculpted
 * sediment drifts partially burying the lower shipwreck hull near (WRECK_X, WRECK_Z).
 */
export function fbmHeight(x: number, z: number): number {
  let y = baseSeabedHeight(x, z);

  const dx = x - WRECK_X;
  const dz = z - WRECK_Z;
  if (dx * dx + dz * dz < 1600) {
    const c = Math.cos(WRECK_YAW);
    const s = Math.sin(WRECK_YAW);
    const lx = dx * c - dz * s;
    const lz = dx * s + dz * c;

    const uLen = lz / 25.5;
    const uBeam = lx / 9.2;
    const d2 = uLen * uLen * 0.85 + uBeam * uBeam;
    if (d2 < 3.6) {
      const env = Math.exp(-d2 * 1.15);
      const drift = 1.95 + 0.55 * Math.sin(lz * 0.24 + 0.7) * Math.cos(lx * 0.35);
      const breachScour = Math.exp(-(((lx - 6.8) / 3.8) ** 2 + ((lz - 1.0) / 7.0) ** 2)) * 0.75;
      y += env * drift - breachScour;
    }
  }

  // Sculpted North Atlantic silt impact trough & plow bank cradling RMS Titanic's buried lower red keel
  const tdx = x - TITANIC_X;
  const tdz = z - TITANIC_Z;
  if (tdx * tdx + tdz * tdz < 2800) {
    const tc = Math.cos(TITANIC_YAW);
    const ts = Math.sin(TITANIC_YAW);
    const tlx = tdx * tc - tdz * ts;
    const tlz = tdx * ts + tdz * tc;
    const uLen = tlz / 34.0;
    const uBeam = tlx / 10.5;
    const d2 = uLen * uLen * 0.8 + uBeam * uBeam;
    if (d2 < 3.4) {
      const env = Math.exp(-d2 * 1.05);
      const bowPlow = Math.exp(-(((tlz - 31.0) / 7.5) ** 2 + (tlx / 10.0) ** 2)) * 2.1;
      y += env * 1.75 + bowPlow;
    }
  }

  return y;
}

interface FishSpeciesPool {
  name: string;
  lod0Mesh: THREE.InstancedMesh;
  lod1Mesh: THREE.InstancedMesh;
  lod0PhaseAttr: THREE.InstancedBufferAttribute;
  lod0SpeedAttr: THREE.InstancedBufferAttribute;
  lod1PhaseAttr: THREE.InstancedBufferAttribute;
  lod1SpeedAttr: THREE.InstancedBufferAttribute;
  swimUniform: { value: number };
}

interface FishAgent {
  speciesIdx: number;
  schoolIdx: number;
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  phase: number;
  swimSpeed: number;
  turnLag: number;
  cruiseSpeed: number;
  personalOffset: THREE.Vector3;
  wanderSeed: number;
}

interface SchoolState {
  anchor: THREE.Vector3;
  center: THREE.Vector3;
  heading: number;
  targetHeading: number;
  nextTurnTime: number;
  orbitRadius: number;
  speed: number;
  yOffset: number;
}

interface OrientedBox {
  min: THREE.Vector3;
  max: THREE.Vector3;
}

interface PatchBoulder {
  center: THREE.Vector3;
  rx: number;
  ry: number;
  rz: number;
  patchIdx: number;
}

interface BenthicInstance {
  pos: THREE.Vector3;
  matrix: THREE.Matrix4;
  phase: number;
}

interface BenthicPool {
  kind: 'seaweed' | 'sea_fan' | 'tube_sponge' | 'anemone';
  lod0Mesh: THREE.InstancedMesh;
  lod1Mesh: THREE.InstancedMesh;
  lod0PhaseAttr: THREE.InstancedBufferAttribute;
  lod1PhaseAttr: THREE.InstancedBufferAttribute;
  instances: BenthicInstance[];
  lod0Dist: number;
  cullDist: number;
}

interface DolphinAgent {
  pos: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
  scale: number;
  phase: number;
  swimSpeed: number;
  offset: THREE.Vector3;
  leapFreq: number;
}

interface SharkAgent {
  lod: THREE.LOD;
  anchor: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  orbitRx: number;
  orbitRz: number;
  orbitRate: number;
  orbitPhase: number;
  baseHeight: number;
}

interface AnglerAgent {
  lod: THREE.LOD;
  anchor: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  phase: number;
  speed: number;
  lureWorldPos: THREE.Vector3;
}

interface OctopusAgent {
  lod: THREE.LOD;
  pos: THREE.Vector3;
  scale: number;
  streaming: boolean;
}

interface DiverAgent {
  group: THREE.Group;
  lod: THREE.LOD;
  basePos: THREE.Vector3;
  baseYaw: number;
  basePitch: number;
  panAmp: number;
  panRate: number;
  phase: number;
  spotLight: THREE.SpotLight | null;
  spotTarget: THREE.Object3D | null;
  beamMat: THREE.ShaderMaterial;
}

interface JellyfishAgent {
  pos: THREE.Vector3;
  baseOffset: THREE.Vector3;
  clusterIdx: number;
  scale: number;
  phase: number;
  driftSpeed: number;
}

interface MultiInstancedPool {
  lod0Meshes: THREE.InstancedMesh[];
  lod1Meshes: THREE.InstancedMesh[];
  lod0PhaseAttrs: THREE.InstancedBufferAttribute[];
  lod1PhaseAttrs: THREE.InstancedBufferAttribute[];
}

interface MineInstance {
  pos: THREE.Vector3;
  matrix: THREE.Matrix4;
  phase: number;
  scale: number;
}

// Shared deep-sea ocean current direction (seaweed sways slowly, sea fans flex more gently in the same current)
const OCEAN_CURRENT_DIR = new THREE.Vector2(0.82, 0.57).normalize();
const REEF_CELL_SIZE = 32;
const SEABED_SIZE = 240;
const SEABED_SEGS = 80; // 3m vertex spacing -> fast recentering (< 0.5ms)
const SEABED_SNAP = 6;

// Pure deterministic hash RNG per streaming world grid cell (cx, cz)
function makeCellRng(cx: number, cz: number, salt = 0): () => number {
  let h = (Math.imul(cx, 374761393) + Math.imul(cz, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  let state = (h ^ (h >>> 16)) >>> 0;
  if (state === 0) state = 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 4294967296;
  };
}

export class OceanEnvironment {
  public readonly group = new THREE.Group();
  public readonly fog: THREE.FogExp2;

  private readonly ambientLight: THREE.HemisphereLight;
  private readonly moonLight: THREE.DirectionalLight;
  private readonly blueExpandLight: THREE.PointLight;
  private readonly particleMaterial: THREE.ShaderMaterial;
  private readonly waterDomeMat: THREE.ShaderMaterial;
  private readonly waterDome: THREE.Mesh;
  private readonly causticUniforms = { uTime: { value: 0 }, uIllum: { value: 0 } };
  private readonly envMap: THREE.Texture | null;

  // Endless streaming seabed, distant horizon ridges, and boulders
  private seabedMesh!: THREE.Mesh;
  private seabedGeo!: THREE.PlaneGeometry;
  private lastSeabedSnapX = 1e6;
  private lastSeabedSnapZ = 1e6;
  private ridgeRing!: THREE.Mesh;
  private rocksInstanced!: THREE.InstancedMesh;

  // Textured GLB animal & wreck systems
  private readonly speciesPools: FishSpeciesPool[] = [];
  private readonly fishAgents: FishAgent[] = [];
  private readonly schools: SchoolState[] = [];

  // Multiple streaming pelagic sharks
  private readonly sharks: SharkAgent[] = [];
  private sharkSwimUniform = { value: 0 };

  // Playful endless-streaming bottlenose dolphin pod (vertical fluke swimming!)
  private dolphinPool: FishSpeciesPool | null = null;
  private readonly dolphins: DolphinAgent[] = [];
  private dolphinPodCenter = new THREE.Vector3(-12, -1.2, 26);
  private dolphinPodHeading = 0.45;
  private dolphinPodTargetHeading = 0.45;
  private dolphinNextTurn = 5.5;

  // Giant deep-sea octopuses (hero Titanic kraken + rocky outcrop + streaming abyssal octopus)
  private readonly octopuses: OctopusAgent[] = [];
  private readonly octoTimeUniform = { value: 0 };

  // Stalking bioluminescent deep-sea anglerfish + 2 pooled dynamic cyan lure PointLights
  private readonly anglerfish: AnglerAgent[] = [];
  private readonly anglerTimeUniform = { value: 0 };
  private readonly anglerLights: THREE.PointLight[] = [];

  // Bioluminescent pulsing abyssal jellyfish clusters
  private jellyfishPool: MultiInstancedPool | null = null;
  private readonly jellyfishAgents: JellyfishAgent[] = [];
  private readonly jellyClusterCenters: THREE.Vector3[] = [
    new THREE.Vector3(16, -0.5, 36),
    new THREE.Vector3(-16, 0.5, 58),
    new THREE.Vector3(4, 1.0, 82),
  ];

  // Swaying tethered naval sea mines (instanced multi-material pool + collision!)
  private minePool: MultiInstancedPool | null = null;
  private mineInstances: MineInstance[] = [];
  private lastMineCamPos = new THREE.Vector3(1e6, 1e6, 1e6);

  // Sunken cargo shipwreck
  private wreckGroup = new THREE.Group();
  private wreckLod: THREE.LOD | null = null;
  private wreckInvMatrix = new THREE.Matrix4();
  private wreckWorldMatrix = new THREE.Matrix4();
  private readonly wreckColliders: OrientedBox[] = [
    { min: new THREE.Vector3(-4.55, -3.8, -23.2), max: new THREE.Vector3(4.55, 4.4, 23.4) },
    { min: new THREE.Vector3(-4.2, 3.6, -14.6), max: new THREE.Vector3(4.2, 10.6, -4.6) },
    { min: new THREE.Vector3(-2.4, 3.6, -18.8), max: new THREE.Vector3(2.4, 15.8, -14.8) },
  ];

  // Sunken RMS Titanic wreck & oriented collision boxes
  private titanicGroup = new THREE.Group();
  private titanicLod: THREE.LOD | null = null;
  private titanicInvMatrix = new THREE.Matrix4();
  private titanicWorldMatrix = new THREE.Matrix4();
  private readonly titanicColliders: OrientedBox[] = [
    { min: new THREE.Vector3(-6.4, -3.8, -28.5), max: new THREE.Vector3(6.4, 7.2, 32.5) },
    { min: new THREE.Vector3(-6.4, 5.5, -27.5), max: new THREE.Vector3(6.4, 12.6, 9.5) },
    { min: new THREE.Vector3(-2.4, 11.5, -18.0), max: new THREE.Vector3(2.4, 21.5, 16.0) },
  ];

  // Active human divers + Titanic artifact excavation scenario
  private artifactGroup = new THREE.Group();
  private artifactLod: THREE.LOD | null = null;
  private tripodLight: THREE.PointLight | null = null;
  private readonly divers: DiverAgent[] = [];
  private readonly diverTimeUniform = { value: 0 };
  private diverBubbleGeo: THREE.BufferGeometry | null = null;
  private diverBubblePos: Float32Array | null = null;
  private diverBubbleLife: Float32Array | null = null;
  private diverBubbleMat: THREE.ShaderMaterial | null = null;

  // Fiery deep-sea hydrothermal magma vents & rising volcanic black-smoker plumes
  private ventLights: THREE.PointLight[] = [];
  private ventPlumeMat: THREE.ShaderMaterial | null = null;
  private illumination = 0;

  // Infinite streaming benthic reef ecology
  private readonly benthicPools: BenthicPool[] = [];
  private readonly currentTimeUniform = { value: 0 };
  private readonly lastBenthicCamPos = new THREE.Vector3(1e6, 1e6, 1e6);
  private lastReefCellX = 999999;
  private lastReefCellZ = 999999;
  private benthicLoaded = false;

  // Scratch vectors to avoid per-frame GC allocations
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpScale = new THREE.Vector3();
  private readonly tmpVec = new THREE.Vector3();
  private readonly tmpTarget = new THREE.Vector3();
  private readonly tmpBluePos = new THREE.Vector3();
  private readonly tmpColor = new THREE.Color();
  private readonly cDeep = new THREE.Color(0x133046);
  private readonly cRidge = new THREE.Color(0x285674);
  private readonly cSilt = new THREE.Color(0x345f78);
  private readonly bgBlack = new THREE.Color(0x000000);
  private readonly bgOcean = new THREE.Color(0x0e3454);

  constructor(scene: THREE.Scene, envMap?: THREE.Texture) {
    this.envMap = envMap ?? null;
    this.fog = new THREE.FogExp2(0x000000, 0.085);
    scene.background = new THREE.Color(0x000000);
    scene.fog = this.fog;

    // Lighter, clearer deep-ocean lighting while preserving rich underwater contrast & headlamp color pop!
    this.ambientLight = new THREE.HemisphereLight(0x5ab2e8, 0x16364f, 0);
    this.group.add(this.ambientLight);

    this.moonLight = new THREE.DirectionalLight(0x98d6ff, 0);
    this.moonLight.position.set(18, 56, 24);
    this.group.add(this.moonLight);

    this.blueExpandLight = new THREE.PointLight(0x39a8f0, 0, 140, 1.3);
    this.blueExpandLight.position.set(0, 2.5, 0);
    this.group.add(this.blueExpandLight);

    // Subtle glowing upper-ocean water column dome (gives natural brighter cyan-blue water canopy above!)
    const domeGeo = new THREE.SphereGeometry(165, 28, 16);
    this.waterDomeMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uIllum: { value: 0 },
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uIllum;
        uniform float uTime;
        varying vec3 vDir;
        void main() {
          float y = clamp(vDir.y, -0.3, 1.0);
          vec3 deepCol = vec3(0.055, 0.204, 0.329);   // Matches 0x0e3454 fog horizon
          vec3 midCol  = vec3(0.095, 0.315, 0.495);   // Lighter cerulean mid-water
          vec3 topCol  = vec3(0.185, 0.485, 0.680);   // Luminous filtered daylight/moonlight surface glow
          vec3 col = mix(deepCol, midCol, smoothstep(-0.05, 0.45, y));
          col = mix(col, topCol, smoothstep(0.45, 0.98, y));
          float shimmer = 0.04 * sin(vDir.x * 9.0 + uTime * 0.4) * cos(vDir.z * 9.0 - uTime * 0.3) * smoothstep(0.4, 0.95, y);
          col += vec3(0.15, 0.32, 0.42) * shimmer;
          gl_FragColor = vec4(col * uIllum, 1.0);
        }
      `,
    });
    this.waterDome = new THREE.Mesh(domeGeo, this.waterDomeMat);
    this.waterDome.renderOrder = -1;
    this.group.add(this.waterDome);

    this.buildSeabed();
    this.buildRocksPool();
    this.buildDistantRidges();
    this.particleMaterial = this.buildParticles();
    this.buildZoneFeatures();
    this.initSchools();

    this.group.add(this.wreckGroup);
    this.group.add(this.titanicGroup);
    this.group.add(this.artifactGroup);
    scene.add(this.group);
  }

  public getSeabedHeight(x: number, z: number): number {
    return fbmHeight(x, z);
  }

  public async loadModels(onProgress?: (ratio: number) => void): Promise<void> {
    const loader = new GLTFLoader();
    const files = [
      '/models/fish_silver.glb',
      '/models/fish_gold.glb',
      '/models/fish_copper.glb',
      '/models/shark.glb',
      '/models/shipwreck.glb',
      '/models/seaweed.glb',
      '/models/sea_fan.glb',
      '/models/tube_sponge.glb',
      '/models/anemone.glb',
      '/models/titanic.glb',
      '/models/dolphin.glb',
      '/models/octopus.glb',
      '/models/anglerfish.glb',
      '/models/jellyfish.glb',
      '/models/sea_mine.glb',
      '/models/diver.glb',
      '/models/artifact_site.glb',
    ];
    const progressArr = new Array<number>(files.length).fill(0);
    const report = () => {
      const avg = progressArr.reduce((a, b) => a + b, 0) / files.length;
      onProgress?.(avg);
    };

    const loadOne = (url: string, idx: number) =>
      new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          url,
          (gltf) => {
            progressArr[idx] = 1;
            report();
            resolve(gltf.scene);
          },
          (evt) => {
            if (evt.total > 0) {
              progressArr[idx] = Math.min(0.99, evt.loaded / evt.total);
              report();
            }
          },
          (err) => reject(err),
        );
      });

    const [
      silverScene,
      goldScene,
      copperScene,
      sharkScene,
      wreckScene,
      seaweedScene,
      seaFanScene,
      spongeScene,
      anemoneScene,
      titanicScene,
      dolphinScene,
      octopusScene,
      anglerScene,
      jellyScene,
      mineScene,
      diverScene,
      artifactScene,
    ] = await Promise.all(files.map((url, idx) => loadOne(url, idx)));

    this.setupFishSpeciesPool('Fish_Silver', silverScene, 24);
    this.setupFishSpeciesPool('Fish_Gold', goldScene, 20);
    this.setupFishSpeciesPool('Fish_Copper', copperScene, 18);
    this.setupSharks(sharkScene);
    this.setupShipwreck(wreckScene);
    this.setupTitanic(titanicScene);
    this.setupDolphins(dolphinScene);
    this.setupOctopuses(octopusScene);
    this.setupAnglerfish(anglerScene);
    this.setupJellyfish(jellyScene);
    this.setupSeaMinePool(mineScene);
    this.setupDiverScenario(diverScene, artifactScene);
    this.spawnFishAgents();
    this.initBenthicPools(seaweedScene, seaFanScene, spongeScene, anemoneScene);

    // Populate initial streaming seabed & reef cells (plus streaming mines) around origin immediately!
    this.refreshSeabedWindow(0, 0);
    this.rebuildStreamingReefWindow(0, 0);
  }

  /**
   * Finds the exact complete LOD node (single Mesh OR multi-primitive Group from GLTFLoader)
   * matching `_LOD0` or `_LOD1` so multi-material GLBs preserve 100% of their materials!
   */
  private extractLodNode(sceneRoot: THREE.Group, suffix: 'LOD0' | 'LOD1'): THREE.Object3D | null {
    let found: THREE.Object3D | null = null;
    sceneRoot.traverse((obj) => {
      if (found) return;
      if (obj.name.endsWith(`_${suffix}`) || obj.name === suffix) {
        found = obj;
      }
    });
    if (!found) {
      sceneRoot.traverse((obj) => {
        if (!found && obj instanceof THREE.Mesh && obj.name.includes(suffix)) {
          found = obj;
        }
      });
    }
    return found;
  }

  private collectChildMeshes(node: THREE.Object3D): THREE.Mesh[] {
    const out: THREE.Mesh[] = [];
    node.traverse((o) => {
      if (o instanceof THREE.Mesh) out.push(o);
    });
    return out;
  }

  private configurePbrNode(node: THREE.Object3D, envIntensity = 0.42, doubleSide = true): void {
    node.traverse((o) => {
      if (o instanceof THREE.Mesh) {
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (!m) continue;
          const std = m as THREE.MeshStandardMaterial;
          if (doubleSide) std.side = THREE.DoubleSide;
          if (this.envMap) {
            std.envMap = this.envMap;
            std.envMapIntensity = envIntensity;
          }
        }
      }
    });
  }

  private injectFishSwimShader(
    mat: THREE.MeshStandardMaterial,
    swimUniform: { value: number },
    isInstanced: boolean,
    ampScale: number,
  ): void {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSwimTime = swimUniform;
      const decl = isInstanced
        ? `uniform float uSwimTime;\nattribute float aSwimPhase;\nattribute float aSwimSpeed;\n`
        : `uniform float uSwimTime;\n`;
      const phaseExpr = isInstanced ? `uSwimTime * aSwimSpeed + aSwimPhase` : `uSwimTime * 2.05`;
      const waveFreq = isInstanced ? `4.6` : `3.85`;
      const ampExpr = ampScale.toFixed(4);

      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${decl}`)
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           {
             float swimT = clamp((0.46 - position.z) / 0.96, 0.0, 1.0);
             float swimArg = (${phaseExpr}) - swimT * ${waveFreq};
             float dBend = cos(swimArg) * (-${waveFreq}) * (${ampExpr} * (0.14 + 0.86 * swimT * swimT));
             float slope = clamp(dBend * 0.42, -0.45, 0.45);
             float cs = cos(slope);
             float sn = sin(slope);
             objectNormal.xz = vec2(objectNormal.x * cs - objectNormal.z * sn, objectNormal.x * sn + objectNormal.z * cs);
           }`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           {
             float swimT = clamp((0.46 - transformed.z) / 0.96, 0.0, 1.0);
             float swimArg = (${phaseExpr}) - swimT * ${waveFreq};
             float swimWave = sin(swimArg);
             float bend = swimWave * ${ampExpr} * (0.08 + 0.92 * swimT * swimT);
             transformed.x += bend;
           }`,
        );
    };
    mat.customProgramCacheKey = () => (isInstanced ? `fish_inst_${ampScale}` : `shark_swim_${ampScale}`);
  }

  private setupFishSpeciesPool(prefix: string, sceneRoot: THREE.Group, maxCount: number): void {
    let lod0Src: THREE.Mesh | null = null;
    let lod1Src: THREE.Mesh | null = null;

    sceneRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (obj.name.includes('LOD0')) lod0Src = obj;
        else if (obj.name.includes('LOD1')) lod1Src = obj;
      }
    });
    if (!lod0Src) return;
    if (!lod1Src) lod1Src = lod0Src;

    const m0 = lod0Src as THREE.Mesh;
    const m1 = lod1Src as THREE.Mesh;

    const swimUniform = { value: 0 };
    const sharedMat = (Array.isArray(m0.material) ? m0.material[0] : m0.material) as THREE.MeshStandardMaterial;
    sharedMat.roughness = Math.min(0.45, sharedMat.roughness || 0.32);
    sharedMat.metalness = Math.max(0.22, sharedMat.metalness || 0.35);
    sharedMat.side = THREE.DoubleSide;
    if (this.envMap) {
      sharedMat.envMap = this.envMap;
      sharedMat.envMapIntensity = 0.62;
    }
    this.injectFishSwimShader(sharedMat, swimUniform, true, 0.125);

    const geo0 = m0.geometry.clone();
    const geo1 = m1.geometry.clone();

    const p0 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const s0 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const p1 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const s1 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    geo0.setAttribute('aSwimPhase', p0);
    geo0.setAttribute('aSwimSpeed', s0);
    geo1.setAttribute('aSwimPhase', p1);
    geo1.setAttribute('aSwimSpeed', s1);

    const inst0 = new THREE.InstancedMesh(geo0, sharedMat, maxCount);
    const inst1 = new THREE.InstancedMesh(geo1, sharedMat, maxCount);
    inst0.name = `${prefix}_Instanced_LOD0`;
    inst1.name = `${prefix}_Instanced_LOD1`;
    inst0.frustumCulled = false;
    inst1.frustumCulled = false;
    inst0.count = 0;
    inst1.count = 0;

    this.group.add(inst0, inst1);
    this.speciesPools.push({
      name: prefix,
      lod0Mesh: inst0,
      lod1Mesh: inst1,
      lod0PhaseAttr: p0,
      lod0SpeedAttr: s0,
      lod1PhaseAttr: p1,
      lod1SpeedAttr: s1,
      swimUniform,
    });
  }

  private setupSharks(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    const m0 = this.collectChildMeshes(lod0Node)[0];
    const m1 = this.collectChildMeshes(lod1Node)[0] ?? m0;
    if (!m0) return;

    const sharedMat = (Array.isArray(m0.material) ? m0.material[0] : m0.material) as THREE.MeshStandardMaterial;
    sharedMat.side = THREE.DoubleSide;
    if (this.envMap) {
      sharedMat.envMap = this.envMap;
      sharedMat.envMapIntensity = 0.48;
    }
    this.injectFishSwimShader(sharedMat, this.sharkSwimUniform, false, 0.145);

    // 2 imposing pelagic sharks patrolling & streaming smoothly wherever the submersible explores!
    const configs = [
      { anchor: new THREE.Vector3(6, 0, 38), scale: 6.2, rx: 42, rz: 36, rate: 0.092, phase: 0.55, baseH: 5.8 },
      { anchor: new THREE.Vector3(-18, 0, 62), scale: 5.4, rx: 36, rz: 44, rate: -0.078, phase: 3.4, baseH: 7.4 },
    ];

    for (let i = 0; i < configs.length; i++) {
      const cfg = configs[i];
      const lod = new THREE.LOD();
      const highMesh = new THREE.Mesh(m0.geometry.clone(), sharedMat);
      const lowMesh = new THREE.Mesh(m1.geometry.clone(), sharedMat);
      highMesh.name = `Shark_${i}_LOD0`;
      lowMesh.name = `Shark_${i}_LOD1`;
      lod.addLevel(highMesh, 0);
      lod.addLevel(lowMesh, 46);
      lod.scale.setScalar(cfg.scale);

      const startPos = cfg.anchor.clone().add(new THREE.Vector3(Math.sin(cfg.phase) * cfg.rx, cfg.baseH, Math.cos(cfg.phase) * cfg.rz));
      lod.position.copy(startPos);
      this.group.add(lod);

      this.sharks.push({
        lod,
        anchor: cfg.anchor.clone(),
        pos: startPos,
        yaw: 1.2 + i * 2.1,
        orbitRx: cfg.rx,
        orbitRz: cfg.rz,
        orbitRate: cfg.rate,
        orbitPhase: cfg.phase,
        baseHeight: cfg.baseH,
      });
    }
  }

  /**
   * Anatomically authentic vertical dorsal-ventral tail-fluke propulsion shader for bottlenose dolphins!
   */
  private injectDolphinSwimShader(mat: THREE.MeshStandardMaterial, swimUniform: { value: number }): void {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSwimTime = swimUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uSwimTime;
           attribute float aSwimPhase;
           attribute float aSwimSpeed;`,
        )
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
           {
             float swimT = clamp((0.40 - position.z) / 0.90, 0.0, 1.0);
             float swimArg = (uSwimTime * aSwimSpeed + aSwimPhase) - swimT * 4.2;
             float dBend = cos(swimArg) * (-4.2) * (0.135 * (0.08 + 0.92 * swimT * swimT));
             float slope = clamp(dBend * 0.38, -0.42, 0.42);
             float cs = cos(slope);
             float sn = sin(slope);
             objectNormal.yz = vec2(objectNormal.y * cs - objectNormal.z * sn, objectNormal.y * sn + objectNormal.z * cs);
           }`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
           {
             float swimT = clamp((0.40 - transformed.z) / 0.90, 0.0, 1.0);
             float swimArg = (uSwimTime * aSwimSpeed + aSwimPhase) - swimT * 4.2;
             float bend = sin(swimArg) * 0.135 * (0.06 + 0.94 * swimT * swimT);
             transformed.y += bend;
           }`,
        );
    };
    mat.customProgramCacheKey = () => 'dolphin_vertical_fluke_swim';
  }

  private setupDolphins(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    const m0 = this.collectChildMeshes(lod0Node)[0];
    const m1 = this.collectChildMeshes(lod1Node)[0] ?? m0;
    if (!m0) return;

    const maxCount = 6;
    const swimUniform = { value: 0 };
    const sharedMat = (Array.isArray(m0.material) ? m0.material[0] : m0.material) as THREE.MeshStandardMaterial;
    sharedMat.roughness = 0.28;
    sharedMat.metalness = 0.08;
    sharedMat.side = THREE.DoubleSide;
    if (this.envMap) {
      sharedMat.envMap = this.envMap;
      sharedMat.envMapIntensity = 0.72;
    }
    this.injectDolphinSwimShader(sharedMat, swimUniform);

    const geo0 = m0.geometry.clone();
    const geo1 = m1.geometry.clone();
    const p0 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const s0 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const p1 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    const s1 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
    geo0.setAttribute('aSwimPhase', p0);
    geo0.setAttribute('aSwimSpeed', s0);
    geo1.setAttribute('aSwimPhase', p1);
    geo1.setAttribute('aSwimSpeed', s1);

    const inst0 = new THREE.InstancedMesh(geo0, sharedMat, maxCount);
    const inst1 = new THREE.InstancedMesh(geo1, sharedMat, maxCount);
    inst0.name = 'Dolphin_Instanced_LOD0';
    inst1.name = 'Dolphin_Instanced_LOD1';
    inst0.frustumCulled = false;
    inst1.frustumCulled = false;
    inst0.count = 0;
    inst1.count = 0;
    this.group.add(inst0, inst1);

    this.dolphinPool = {
      name: 'Dolphin',
      lod0Mesh: inst0,
      lod1Mesh: inst1,
      lod0PhaseAttr: p0,
      lod0SpeedAttr: s0,
      lod1PhaseAttr: p1,
      lod1SpeedAttr: s1,
      swimUniform,
    };

    const podOffsets = [
      new THREE.Vector3(0.0, 0.5, 2.2),
      new THREE.Vector3(-2.6, 0.2, -0.4),
      new THREE.Vector3(2.8, 0.8, -0.8),
      new THREE.Vector3(-4.8, -0.3, -3.4),
      new THREE.Vector3(1.2, 1.4, -4.0),
      new THREE.Vector3(4.6, -0.2, -3.8),
    ];

    for (let i = 0; i < maxCount; i++) {
      const off = podOffsets[i];
      this.dolphins.push({
        pos: this.dolphinPodCenter.clone().add(off),
        yaw: this.dolphinPodHeading,
        pitch: 0,
        roll: 0,
        scale: 2.55 + (i % 3) * 0.22,
        phase: i * 1.15,
        swimSpeed: 4.9 + (i % 3) * 0.45,
        offset: off,
        leapFreq: 0.72 + (i % 4) * 0.14,
      });
    }
  }

  /**
   * GPU writhing 8-tentacle & breathing mantle vertex shader for Giant Deep-Sea Octopuses.
   */
  private injectOctopusShader(node: THREE.Object3D): void {
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.userData._octoInjected) continue;
        std.userData._octoInjected = true;
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uOctoTime = this.octoTimeUniform;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nuniform float uOctoTime;`)
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               {
                 float octoPhase = modelMatrix[3].x * 0.37 + modelMatrix[3].z * 0.53;
                 float r = length(transformed.xz);
                 float tentW = smoothstep(0.42, 2.15, r);
                 float ang = atan(transformed.z, transformed.x);
                 float wave1 = sin(uOctoTime * 1.55 + ang * 2.0 - r * 2.15 + octoPhase);
                 float wave2 = cos(uOctoTime * 1.18 - ang * 3.0 + r * 1.65 + octoPhase * 1.3);
                 transformed.y += wave1 * 0.25 * tentW;
                 transformed.x += wave2 * 0.17 * tentW * (-sin(ang));
                 transformed.z += wave2 * 0.17 * tentW * (cos(ang));
                 float mantleW = (1.0 - smoothstep(0.35, 0.85, r)) * smoothstep(0.26, 0.85, transformed.y);
                 float breath = sin(uOctoTime * 1.15 + octoPhase) * 0.055 * mantleW;
                 transformed.xyz += normalize(transformed.xyz + vec3(0.0, 0.001, 0.0)) * breath;
               }`,
            );
        };
        std.customProgramCacheKey = () => 'giant_octopus_writhing';
      }
    });
  }

  private setupOctopuses(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    this.configurePbrNode(lod0Node, 0.52, true);
    this.configurePbrNode(lod1Node, 0.52, true);
    this.injectOctopusShader(lod0Node);
    this.injectOctopusShader(lod1Node);

    const spots = [
      // Hero Kraken-sized Octopus perched menacingly beside RMS Titanic's sharp prow!
      { x: 4.5, z: 73.5, scale: 2.45, yaw: -0.95, streaming: false },
      // Second Giant Octopus draped over deep volcanic rocks near the cargo wreck & trench!
      { x: -18.5, z: 32.0, scale: 1.95, yaw: 0.72, streaming: false },
      // Endless streaming Giant Octopus appearing on deep rocky shelves wherever you explore!
      { x: 25.0, z: 36.0, scale: 2.15, yaw: -2.1, streaming: true },
    ];

    for (let i = 0; i < spots.length; i++) {
      const sp = spots[i];
      const lod = new THREE.LOD();
      lod.addLevel(lod0Node.clone(true), 0);
      lod.addLevel(lod1Node.clone(true), 42);
      const y = fbmHeight(sp.x, sp.z) + 0.18;
      lod.position.set(sp.x, y, sp.z);
      lod.rotation.y = sp.yaw;
      lod.scale.setScalar(sp.scale);
      this.group.add(lod);

      this.octopuses.push({
        lod,
        pos: lod.position.clone(),
        scale: sp.scale,
        streaming: sp.streaming,
      });
    }
  }

  /**
   * GPU predatory tail-scull + hypnotic glowing esca lure bob shader for Deep-Sea Anglerfish.
   */
  private injectAnglerShader(node: THREE.Object3D): void {
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.emissive && (std.emissive.r + std.emissive.g + std.emissive.b) > 0.1) {
          std.emissiveIntensity = 3.8;
        }
        if (std.userData._anglerInjected) continue;
        std.userData._anglerInjected = true;
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uAnglerTime = this.anglerTimeUniform;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nuniform float uAnglerTime;`)
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               {
                 float aPhase = modelMatrix[3].x * 0.29 + modelMatrix[3].z * 0.41;
                 float tailT = clamp((-transformed.z) / 0.95, 0.0, 1.0);
                 transformed.x += sin(uAnglerTime * 3.1 + aPhase - tailT * 3.0) * 0.14 * tailT * tailT;
                 float lureMask = smoothstep(0.18, 0.55, transformed.z) * smoothstep(0.08, 0.34, transformed.y);
                 transformed.x += sin(uAnglerTime * 2.4 + aPhase) * 0.085 * lureMask;
                 transformed.y += cos(uAnglerTime * 1.9 + aPhase) * 0.045 * lureMask;
               }`,
            );
        };
        std.customProgramCacheKey = () => 'abyssal_anglerfish_stalk';
      }
    });
  }

  private setupAnglerfish(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    this.configurePbrNode(lod0Node, 0.45, true);
    this.configurePbrNode(lod1Node, 0.45, true);
    this.injectAnglerShader(lod0Node);
    this.injectAnglerShader(lod1Node);

    const spawns = [
      { x: -16.5, z: 54.0, h: 3.1, scale: 1.95, phase: 0.4, speed: 1.25 },
      { x: 22.0, z: 62.5, h: 3.5, scale: 2.15, phase: 2.3, speed: 1.1 },
      { x: 26.0, z: 28.0, h: 2.8, scale: 1.75, phase: 4.5, speed: 1.35 },
    ];

    for (const sp of spawns) {
      const lod = new THREE.LOD();
      lod.addLevel(lod0Node.clone(true), 0);
      lod.addLevel(lod1Node.clone(true), 36);
      const y = fbmHeight(sp.x, sp.z) + sp.h;
      lod.position.set(sp.x, y, sp.z);
      lod.scale.setScalar(sp.scale);
      this.group.add(lod);

      this.anglerfish.push({
        lod,
        anchor: new THREE.Vector3(sp.x, y, sp.z),
        pos: new THREE.Vector3(sp.x, y, sp.z),
        yaw: sp.phase,
        phase: sp.phase,
        speed: sp.speed,
        lureWorldPos: new THREE.Vector3(sp.x, y, sp.z),
      });
    }

    // 2 pooled dynamic bioluminescent cyan-green lure PointLights assigned to the 2 nearest anglerfish!
    for (let i = 0; i < 2; i++) {
      const lt = new THREE.PointLight(0x45f8ff, 0, 15, 1.6);
      this.group.add(lt);
      this.anglerLights.push(lt);
    }
  }

  /**
   * Builds a multi-material InstancedMesh LOD0/LOD1 pool for multi-primitive GLBs (Sea Mines & Jellyfish).
   */
  private createMultiInstancedPool(
    prefix: string,
    sceneRoot: THREE.Group,
    maxCount: number,
    onMat: (mat: THREE.MeshStandardMaterial, idx: number) => void,
  ): MultiInstancedPool | null {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return null;

    const meshes0 = this.collectChildMeshes(lod0Node);
    const meshes1 = this.collectChildMeshes(lod1Node);
    if (meshes0.length === 0) return null;

    const lod0Meshes: THREE.InstancedMesh[] = [];
    const lod1Meshes: THREE.InstancedMesh[] = [];
    const lod0PhaseAttrs: THREE.InstancedBufferAttribute[] = [];
    const lod1PhaseAttrs: THREE.InstancedBufferAttribute[] = [];

    for (let i = 0; i < meshes0.length; i++) {
      const m0 = meshes0[i];
      const mat = ((Array.isArray(m0.material) ? m0.material[0] : m0.material) as THREE.MeshStandardMaterial).clone();
      mat.side = THREE.DoubleSide;
      if (this.envMap) {
        mat.envMap = this.envMap;
        mat.envMapIntensity = 0.5;
      }
      onMat(mat, i);

      const geo0 = m0.geometry.clone();
      const p0 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
      geo0.setAttribute('aSwayPhase', p0);
      const inst0 = new THREE.InstancedMesh(geo0, mat, maxCount);
      inst0.name = `${prefix}_LOD0_${i}`;
      inst0.frustumCulled = false;
      inst0.count = 0;
      this.group.add(inst0);
      lod0Meshes.push(inst0);
      lod0PhaseAttrs.push(p0);

      const m1 = meshes1[Math.min(i, meshes1.length - 1)];
      const geo1 = m1.geometry.clone();
      const p1 = new THREE.InstancedBufferAttribute(new Float32Array(maxCount), 1);
      geo1.setAttribute('aSwayPhase', p1);
      const inst1 = new THREE.InstancedMesh(geo1, mat, maxCount);
      inst1.name = `${prefix}_LOD1_${i}`;
      inst1.frustumCulled = false;
      inst1.count = 0;
      this.group.add(inst1);
      lod1Meshes.push(inst1);
      lod1PhaseAttrs.push(p1);
    }

    return { lod0Meshes, lod1Meshes, lod0PhaseAttrs, lod1PhaseAttrs };
  }

  private setupJellyfish(sceneRoot: THREE.Group): void {
    const count = 16;
    this.jellyfishPool = this.createMultiInstancedPool('Jellyfish', sceneRoot, count, (mat, idx) => {
      mat.transparent = true;
      mat.opacity = idx === 0 ? 0.78 : 0.88;
      mat.depthWrite = false;
      mat.emissiveIntensity = idx === 0 ? 1.85 : 2.6;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uJellyTime = this.currentTimeUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nuniform float uJellyTime;\nattribute float aSwayPhase;`)
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             {
               float pulse = sin(uJellyTime * 1.95 + aSwayPhase);
               float bellMask = smoothstep(-0.08, 0.12, transformed.y);
               transformed.xz *= (1.0 + pulse * 0.17 * bellMask);
               transformed.y -= pulse * 0.055 * bellMask;
               float tentDepth = clamp((-transformed.y) / 2.25, 0.0, 1.0);
               transformed.x += sin(uJellyTime * 1.95 + aSwayPhase - tentDepth * 3.8) * 0.20 * tentDepth;
               transformed.z += cos(uJellyTime * 1.55 + aSwayPhase * 1.3 - tentDepth * 3.2) * 0.18 * tentDepth;
             }`,
          );
      };
      mat.customProgramCacheKey = () => `abyssal_jelly_pulse_${idx}`;
    });

    for (let i = 0; i < count; i++) {
      const cIdx = i % this.jellyClusterCenters.length;
      const ang = (i / count) * Math.PI * 6.0;
      const rad = 1.6 + (i % 5) * 1.55;
      const off = new THREE.Vector3(Math.cos(ang) * rad, ((i % 4) - 1.5) * 1.6, Math.sin(ang) * rad);
      this.jellyfishAgents.push({
        pos: this.jellyClusterCenters[cIdx].clone().add(off),
        baseOffset: off,
        clusterIdx: cIdx,
        scale: 0.78 + (i % 4) * 0.22,
        phase: i * 1.37,
        driftSpeed: 0.45 + (i % 3) * 0.18,
      });
    }
  }

  private setupSeaMinePool(sceneRoot: THREE.Group): void {
    this.minePool = this.createMultiInstancedPool('SeaMine', sceneRoot, 48, (mat, idx) => {
      if (mat.emissive && (mat.emissive.r + mat.emissive.g + mat.emissive.b) > 0.1) {
        mat.emissiveIntensity = 4.2;
      }
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uMineTime = this.currentTimeUniform;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', `#include <common>\nuniform float uMineTime;\nattribute float aSwayPhase;`)
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
             {
               float swayH = clamp((transformed.y + 6.0) / 6.0, 0.0, 1.0);
               float w = swayH * swayH;
               transformed.x += sin(uMineTime * 0.85 + aSwayPhase) * 0.34 * w;
               transformed.z += cos(uMineTime * 0.72 + aSwayPhase * 1.35) * 0.28 * w;
             }`,
          );
      };
      mat.customProgramCacheKey = () => `naval_sea_mine_sway_${idx}`;
    });
  }

  private setupShipwreck(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    this.configurePbrNode(lod0Node, 0.36, true);
    this.configurePbrNode(lod1Node, 0.36, true);

    const lod = new THREE.LOD();
    lod.addLevel(lod0Node.clone(true), 0);
    lod.addLevel(lod1Node.clone(true), 68);

    const baseFloor = baseSeabedHeight(WRECK_X, WRECK_Z);
    this.wreckGroup.position.set(WRECK_X, baseFloor + 1.85, WRECK_Z);
    this.wreckGroup.rotation.order = 'YXZ';
    this.wreckGroup.rotation.set(WRECK_PITCH, WRECK_YAW, WRECK_ROLL);
    this.wreckGroup.add(lod);
    this.wreckGroup.updateMatrixWorld(true);

    this.wreckWorldMatrix.copy(this.wreckGroup.matrixWorld);
    this.wreckInvMatrix.copy(this.wreckGroup.matrixWorld).invert();
    this.wreckLod = lod;
  }

  private setupTitanic(sceneRoot: THREE.Group): void {
    const lod0Node = this.extractLodNode(sceneRoot, 'LOD0');
    const lod1Node = this.extractLodNode(sceneRoot, 'LOD1') ?? lod0Node;
    if (!lod0Node || !lod1Node) return;

    this.configurePbrNode(lod0Node, 0.42, true);
    this.configurePbrNode(lod1Node, 0.42, true);

    const lod = new THREE.LOD();
    lod.addLevel(lod0Node.clone(true), 0);
    lod.addLevel(lod1Node.clone(true), 84);

    const baseFloor = baseSeabedHeight(TITANIC_X, TITANIC_Z);
    this.titanicGroup.position.set(TITANIC_X, baseFloor + 2.35, TITANIC_Z);
    this.titanicGroup.rotation.order = 'YXZ';
    this.titanicGroup.rotation.set(TITANIC_PITCH, TITANIC_YAW, TITANIC_ROLL);
    this.titanicGroup.add(lod);
    this.titanicGroup.updateMatrixWorld(true);

    this.titanicWorldMatrix.copy(this.titanicGroup.matrixWorld);
    this.titanicInvMatrix.copy(this.titanicGroup.matrixWorld).invert();
    this.titanicLod = lod;
  }

  private injectDiverSwimShader(node: THREE.Object3D): void {
    node.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        const std = m as THREE.MeshStandardMaterial;
        if (std.userData._diverInjected) continue;
        std.userData._diverInjected = true;
        std.onBeforeCompile = (shader) => {
          shader.uniforms.uDiverTime = this.diverTimeUniform;
          shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>\nuniform float uDiverTime;`)
            .replace(
              '#include <begin_vertex>',
              `#include <begin_vertex>
               {
                 float kickT = clamp((-0.22 - transformed.z) / 1.32, 0.0, 1.0);
                 if (kickT > 0.001) {
                   float dPhase = modelMatrix[3].x * 0.67 + modelMatrix[3].z * 0.43;
                   float sideShift = transformed.x >= 0.0 ? 0.0 : 3.14159;
                   transformed.y += sin(uDiverTime * 3.1 + dPhase + sideShift - kickT * 1.7) * 0.16 * kickT * kickT;
                 }
               }`,
            );
        };
        std.customProgramCacheKey = () => 'expedition_diver_kick';
      }
    });
  }

  private createTorchBeamMesh(): { mesh: THREE.Mesh; mat: THREE.ShaderMaterial } {
    const beamLen = 7.6;
    const geo = new THREE.ConeGeometry(1.05, beamLen, 18, 1, true);
    // Apex at (0,0,0), wide base along +Z (forward in glTF diver coordinates!)
    geo.translate(0, -beamLen * 0.5, 0);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uOpacity: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vView;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vNorm = normalize(normalMatrix * normal);
          vView = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec2 vUv;
        varying vec3 vNorm;
        varying vec3 vView;
        void main() {
          // Apex is vUv.y = 1.0, far wide mouth is vUv.y = 0.0
          float axial = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.92, vUv.y);
          float edge = pow(abs(dot(vNorm, vView)), 1.35);
          vec3 col = mix(vec3(0.55, 0.88, 1.0), vec3(1.0, 0.96, 0.84), vUv.y);
          gl_FragColor = vec4(col, axial * edge * uOpacity * 0.24);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = 3;
    return { mesh, mat };
  }

  private setupDiverScenario(diverScene: THREE.Group, artifactScene: THREE.Group): void {
    // 1. Place the Titanic Artifact Excavation Site seated cleanly in the seabed sand
    const art0 = this.extractLodNode(artifactScene, 'LOD0');
    const art1 = this.extractLodNode(artifactScene, 'LOD1') ?? art0;
    const siteFloor = fbmHeight(ARTIFACT_X, ARTIFACT_Z);
    if (art0 && art1) {
      this.configurePbrNode(art0, 0.55, true);
      this.configurePbrNode(art1, 0.55, true);
      const lod = new THREE.LOD();
      lod.addLevel(art0.clone(true), 0);
      lod.addLevel(art1.clone(true), 46);
      this.artifactGroup.position.set(ARTIFACT_X, siteFloor - 0.04, ARTIFACT_Z);
      this.artifactGroup.scale.setScalar(1.26);
      this.artifactGroup.add(lod);
      this.artifactLod = lod;

      // Portable tripod worklight casting warm-white glow onto the cracked brass treasure chest & relics!
      this.tripodLight = new THREE.PointLight(0xdff4ff, 0, 20, 1.45);
      this.tripodLight.position.set(ARTIFACT_X - 2.2, siteFloor + 2.35, ARTIFACT_Z + 1.1);
      this.group.add(this.tripodLight);
    }

    // 2. Place 3 Animated Deep-Sea Human Divers actively searching the relics & Titanic's prow!
    const div0 = this.extractLodNode(diverScene, 'LOD0');
    const div1 = this.extractLodNode(diverScene, 'LOD1') ?? div0;
    if (!div0 || !div1) return;

    this.configurePbrNode(div0, 0.52, true);
    this.configurePbrNode(div1, 0.52, true);
    this.injectDiverSwimShader(div0);
    this.injectDiverSwimShader(div1);

    const bowFloor = fbmHeight(16.5, 64.5);
    const diverSpecs = [
      // Lead Excavator hovering right over the brass-bound steamer chest shining spotlight onto the gold relics!
      {
        pos: new THREE.Vector3(ARTIFACT_X - 2.35, siteFloor + 2.05, ARTIFACT_Z - 2.3),
        lookAt: new THREE.Vector3(ARTIFACT_X + 0.15, siteFloor + 0.35, ARTIFACT_Z + 0.05),
        panAmp: 0.28,
        panRate: 0.48,
        phase: 0.2,
        hasSpot: true,
      },
      // Second Diver hovering over the fallen Titanic brass telegraph & porthole scanning the debris apron!
      {
        pos: new THREE.Vector3(ARTIFACT_X + 3.05, siteFloor + 2.25, ARTIFACT_Z - 1.35),
        lookAt: new THREE.Vector3(ARTIFACT_X + 1.1, siteFloor + 0.35, ARTIFACT_Z - 0.2),
        panAmp: 0.36,
        panRate: 0.38,
        phase: 2.1,
        hasSpot: false,
      },
      // Third Diver hovering dramatically alongside Titanic's towering rusted bow inspecting anchor & rusticles!
      {
        pos: new THREE.Vector3(16.2, bowFloor + 5.6, 63.8),
        lookAt: new THREE.Vector3(11.8, bowFloor + 4.4, 71.8),
        panAmp: 0.34,
        panRate: 0.34,
        phase: 4.0,
        hasSpot: true,
      },
    ];

    const lookDummy = new THREE.Object3D();
    for (let i = 0; i < diverSpecs.length; i++) {
      const sp = diverSpecs[i];
      const holder = new THREE.Group();
      holder.position.copy(sp.pos);
      holder.scale.setScalar(1.36);

      lookDummy.position.copy(sp.pos);
      lookDummy.lookAt(sp.lookAt);
      const baseEuler = new THREE.Euler().setFromQuaternion(lookDummy.quaternion, 'YXZ');

      const lod = new THREE.LOD();
      lod.addLevel(div0.clone(true), 0);
      lod.addLevel(div1.clone(true), 38);
      holder.add(lod);

      // Soft additive volumetric flashlight beam attached to handheld torch lens (-0.18, -0.04, +0.98)
      const { mesh: beamMesh, mat: beamMat } = this.createTorchBeamMesh();
      beamMesh.position.set(-0.18, -0.04, 0.96);
      holder.add(beamMesh);

      let spotLight: THREE.SpotLight | null = null;
      let spotTarget: THREE.Object3D | null = null;
      if (sp.hasSpot) {
        spotLight = new THREE.SpotLight(0xfff4d6, 0, 26, 0.44, 0.65, 1.35);
        spotLight.position.set(-0.18, -0.04, 0.98);
        spotTarget = new THREE.Object3D();
        spotTarget.position.set(-0.18, -0.35, 7.5);
        holder.add(spotLight);
        holder.add(spotTarget);
        spotLight.target = spotTarget;
      }

      this.group.add(holder);
      this.divers.push({
        group: holder,
        lod,
        basePos: sp.pos.clone(),
        baseYaw: baseEuler.y,
        basePitch: THREE.MathUtils.clamp(baseEuler.x * 0.45, -0.32, 0.32),
        panAmp: sp.panAmp,
        panRate: sp.panRate,
        phase: sp.phase,
        spotLight,
        spotTarget,
        beamMat,
      });
    }

    // 3. Rising Scuba Regulator Exhaust Bubbles streaming upward from all 3 divers' helmets!
    const bCount = 96;
    const bPos = new Float32Array(bCount * 3);
    const bLife = new Float32Array(bCount);
    const bSize = new Float32Array(bCount);
    for (let i = 0; i < bCount; i++) {
      const d = this.divers[i % this.divers.length];
      bLife[i] = Math.random();
      bSize[i] = 2.4 + Math.random() * 3.8;
      bPos[i * 3] = d.basePos.x;
      bPos[i * 3 + 1] = d.basePos.y + bLife[i] * 7.5;
      bPos[i * 3 + 2] = d.basePos.z;
    }
    const bGeo = new THREE.BufferGeometry();
    bGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
    bGeo.setAttribute('aLife', new THREE.BufferAttribute(bLife, 1));
    bGeo.setAttribute('aSize', new THREE.BufferAttribute(bSize, 1));

    const bMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uIllum: { value: 0 } },
      vertexShader: `
        attribute float aLife;
        attribute float aSize;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float dist = max(1.0, length(mv.xyz));
          vAlpha = smoothstep(0.0, 0.12, aLife) * (1.0 - smoothstep(0.72, 1.0, aLife)) * smoothstep(55.0, 6.0, dist);
          gl_PointSize = clamp(aSize * (130.0 / dist), 1.5, 9.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uIllum;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float rim = smoothstep(0.04, 0.22, r2) * 0.7 + 0.3;
          float soft = pow(1.0 - r2 * 4.0, 0.8);
          gl_FragColor = vec4(0.75, 0.94, 1.0, rim * soft * vAlpha * uIllum * 0.72);
        }
      `,
    });
    const bPts = new THREE.Points(bGeo, bMat);
    bPts.frustumCulled = false;
    this.group.add(bPts);
    this.diverBubbleGeo = bGeo;
    this.diverBubblePos = bPos;
    this.diverBubbleLife = bLife;
    this.diverBubbleMat = bMat;
  }

  private resolveBoxGroupCollision(
    subPos: THREE.Vector3,
    subRadius: number,
    invMat: THREE.Matrix4,
    worldMat: THREE.Matrix4,
    colliders: OrientedBox[],
  ): boolean {
    const localPos = this.tmpVec.copy(subPos).applyMatrix4(invMat);
    let collided = false;

    for (const box of colliders) {
      const minX = box.min.x - subRadius;
      const maxX = box.max.x + subRadius;
      const minY = box.min.y - 2.1;
      const maxY = box.max.y + 2.2;
      const minZ = box.min.z - subRadius;
      const maxZ = box.max.z + subRadius;

      if (
        localPos.x > minX && localPos.x < maxX &&
        localPos.y > minY && localPos.y < maxY &&
        localPos.z > minZ && localPos.z < maxZ
      ) {
        const dMinX = localPos.x - minX;
        const dMaxX = maxX - localPos.x;
        const dMinZ = localPos.z - minZ;
        const dMaxZ = maxZ - localPos.z;
        const dMaxY = maxY - localPos.y;

        const best = Math.min(dMinX, dMaxX, dMinZ, dMaxZ, dMaxY);
        if (best === dMinX) localPos.x = minX;
        else if (best === dMaxX) localPos.x = maxX;
        else if (best === dMinZ) localPos.z = minZ;
        else if (best === dMaxZ) localPos.z = maxZ;
        else localPos.y = maxY;

        collided = true;
      }
    }

    if (collided) {
      subPos.copy(localPos.applyMatrix4(worldMat));
    }
    return collided;
  }

  public resolveWreckCollision(subPos: THREE.Vector3, subRadius = 3.55): boolean {
    let hit = false;

    // 1. Sunken Cargo Shipwreck
    if (this.wreckLod) {
      const dx = subPos.x - WRECK_X;
      const dz = subPos.z - WRECK_Z;
      if (dx * dx + dz * dz < 1100) {
        if (this.resolveBoxGroupCollision(subPos, subRadius, this.wreckInvMatrix, this.wreckWorldMatrix, this.wreckColliders)) {
          hit = true;
        }
      }
    }

    // 2. Sunken RMS Titanic Hull, Promenade Decks & Funnels
    if (this.titanicLod) {
      const tdx = subPos.x - TITANIC_X;
      const tdz = subPos.z - TITANIC_Z;
      if (tdx * tdx + tdz * tdz < 2200) {
        if (this.resolveBoxGroupCollision(subPos, subRadius, this.titanicInvMatrix, this.titanicWorldMatrix, this.titanicColliders)) {
          hit = true;
        }
      }
    }

    // 3. Gentle push-away around tethered spiked naval sea mines
    for (const mine of this.mineInstances) {
      const mdx = subPos.x - mine.pos.x;
      const mdy = subPos.y - mine.pos.y;
      const mdz = subPos.z - mine.pos.z;
      const minR = subRadius + 1.25 * mine.scale;
      const dSq = mdx * mdx + mdy * mdy + mdz * mdz;
      if (dSq < minR * minR && dSq > 0.001) {
        const d = Math.sqrt(dSq);
        const push = (minR - d) / d;
        subPos.x += mdx * push;
        subPos.z += mdz * push;
        hit = true;
      }
    }

    return hit;
  }

  private initSchools(): void {
    // 5 dynamic ocean schools that continuously re-stream ahead in the fog wherever you explore!
    this.schools.push(
      {
        // School 0: Silver-Blue Fusiliers (hero & forward pelagic sweeps)
        anchor: new THREE.Vector3(6.5, -2.2, 17.0),
        center: new THREE.Vector3(6.5, -2.2, 17.0),
        heading: 0.65,
        targetHeading: 0.65,
        nextTurnTime: 5.0,
        orbitRadius: 16.0,
        speed: 2.35,
        yOffset: 4.5,
      },
      {
        // School 1: Muted Gold Sea Bream (around shipwreck bow/breach, then streams wherever you go)
        anchor: new THREE.Vector3(-2.5, -3.2, 34.0),
        center: new THREE.Vector3(-2.5, -3.2, 34.0),
        heading: -0.9,
        targetHeading: -0.9,
        nextTurnTime: 6.5,
        orbitRadius: 14.0,
        speed: 1.85,
        yOffset: 3.6,
      },
      {
        // School 2: Copper-Red Soldierfish (near rocky reefs & seabed outcrops)
        anchor: new THREE.Vector3(14.5, -4.0, 29.0),
        center: new THREE.Vector3(14.5, -4.0, 29.0),
        heading: 2.1,
        targetHeading: 2.1,
        nextTurnTime: 4.2,
        orbitRadius: 14.0,
        speed: 1.65,
        yOffset: 3.0,
      },
      {
        // School 3: Second Silver-Blue roaming pelagic shoal
        anchor: new THREE.Vector3(-18.0, -2.6, 20.0),
        center: new THREE.Vector3(-18.0, -2.6, 20.0),
        heading: -1.4,
        targetHeading: -1.4,
        nextTurnTime: 5.6,
        orbitRadius: 17.0,
        speed: 2.45,
        yOffset: 5.2,
      },
      {
        // School 4: Mixed Gold/Copper deep-reef shoal
        anchor: new THREE.Vector3(16.0, -3.6, 48.0),
        center: new THREE.Vector3(16.0, -3.6, 48.0),
        heading: 0.25,
        targetHeading: 0.25,
        nextTurnTime: 4.8,
        orbitRadius: 15.0,
        speed: 1.8,
        yOffset: 3.8,
      },
    );
  }

  private spawnFishAgents(): void {
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const schoolConfigs = [
      { speciesIdx: 0, schoolIdx: 0, count: 12, minScale: 0.56, maxScale: 0.78, spreadXZ: 5.4, spreadY: 2.4, baseSwim: 7.4 },
      { speciesIdx: 1, schoolIdx: 1, count: 11, minScale: 0.48, maxScale: 0.68, spreadXZ: 4.8, spreadY: 2.2, baseSwim: 6.4 },
      { speciesIdx: 2, schoolIdx: 2, count: 10, minScale: 0.44, maxScale: 0.62, spreadXZ: 4.5, spreadY: 2.0, baseSwim: 6.8 },
      { speciesIdx: 0, schoolIdx: 3, count: 10, minScale: 0.54, maxScale: 0.76, spreadXZ: 5.6, spreadY: 2.5, baseSwim: 7.8 },
      { speciesIdx: 1, schoolIdx: 4, count: 7,  minScale: 0.46, maxScale: 0.66, spreadXZ: 4.6, spreadY: 2.0, baseSwim: 6.5 },
      { speciesIdx: 2, schoolIdx: 4, count: 6,  minScale: 0.42, maxScale: 0.60, spreadXZ: 4.6, spreadY: 2.0, baseSwim: 7.0 },
    ];

    for (const cfg of schoolConfigs) {
      const sch = this.schools[cfg.schoolIdx];
      for (let i = 0; i < cfg.count; i++) {
        const ang = (i / cfg.count) * Math.PI * 2 + rand() * 0.7;
        const rad = 1.4 + rand() * cfg.spreadXZ;
        const offset = new THREE.Vector3(
          Math.cos(ang) * rad,
          (rand() - 0.5) * 2.0 * cfg.spreadY,
          Math.sin(ang) * rad,
        );
        this.fishAgents.push({
          speciesIdx: cfg.speciesIdx,
          schoolIdx: cfg.schoolIdx,
          pos: sch.center.clone().add(offset),
          yaw: sch.heading + (rand() - 0.5) * 0.45,
          pitch: 0,
          roll: 0,
          scale: THREE.MathUtils.lerp(cfg.minScale, cfg.maxScale, rand()),
          phase: rand() * Math.PI * 2,
          swimSpeed: cfg.baseSwim + (rand() - 0.5) * 1.8,
          turnLag: 0.75 + rand() * 1.95,
          cruiseSpeed: sch.speed * (0.85 + rand() * 0.30),
          personalOffset: offset,
          wanderSeed: rand() * 100,
        });
      }
    }
  }

  private buildSeabed(): void {
    this.seabedGeo = new THREE.PlaneGeometry(SEABED_SIZE, SEABED_SIZE, SEABED_SEGS, SEABED_SEGS);
    this.seabedGeo.rotateX(-Math.PI / 2);

    const pos = this.seabedGeo.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    this.seabedGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      metalness: 0.05,
    });

    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.causticUniforms.uTime;
      shader.uniforms.uIllum = this.causticUniforms.uIllum;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;')
        .replace(
          '#include <worldpos_vertex>',
          '#include <worldpos_vertex>\nvWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos;\nuniform float uTime;\nuniform float uIllum;')
        .replace(
          '#include <dithering_fragment>',
          `float c1 = sin(vWorldPos.x * 0.24 + uTime * 0.65) * cos(vWorldPos.z * 0.22 - uTime * 0.5);
           float c2 = sin((vWorldPos.x - vWorldPos.z) * 0.16 - uTime * 0.42);
           float caustic = smoothstep(0.42, 0.98, (c1 + c2) * 0.5 + 0.5);
           gl_FragColor.rgb += vec3(0.065, 0.185, 0.285) * caustic * uIllum;
           #include <dithering_fragment>`,
        );
    };

    this.seabedMesh = new THREE.Mesh(this.seabedGeo, mat);
    this.group.add(this.seabedMesh);
    this.refreshSeabedWindow(0, 0);
  }

  /**
   * Seamlessly re-centers the high-resolution seabed grid on snapped world multiples around the submersible
   * so the seabed stretches infinitely in every direction without vertex swimming!
   */
  private refreshSeabedWindow(subX: number, subZ: number): void {
    const snapX = Math.round(subX / SEABED_SNAP) * SEABED_SNAP;
    const snapZ = Math.round(subZ / SEABED_SNAP) * SEABED_SNAP;
    if (snapX === this.lastSeabedSnapX && snapZ === this.lastSeabedSnapZ) return;

    this.lastSeabedSnapX = snapX;
    this.lastSeabedSnapZ = snapZ;
    this.seabedMesh.position.set(snapX, 0, snapZ);

    const pos = this.seabedGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = this.seabedGeo.attributes.color as THREE.BufferAttribute;
    const count = pos.count;

    for (let i = 0; i < count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      const wx = lx + snapX;
      const wz = lz + snapZ;
      const y = fbmHeight(wx, wz);
      pos.setY(i, y);

      const t = THREE.MathUtils.clamp((y + 13.8) / 9.0, 0, 1);
      this.tmpColor.copy(this.cDeep).lerp(this.cRidge, t);

      const wreckDist = Math.hypot(wx - WRECK_X, wz - WRECK_Z);
      if (wreckDist < 34) {
        const siltMix = THREE.MathUtils.smoothstep(wreckDist, 34, 8);
        this.tmpColor.lerp(this.cSilt, siltMix * 0.45);
      }
      const titanicDist = Math.hypot(wx - TITANIC_X, wz - TITANIC_Z);
      if (titanicDist < 42) {
        const tSiltMix = THREE.MathUtils.smoothstep(titanicDist, 42, 10);
        this.tmpColor.lerp(this.cSilt, tSiltMix * 0.48);
      }
      colAttr.setXYZ(i, this.tmpColor.r, this.tmpColor.g, this.tmpColor.b);
    }

    pos.needsUpdate = true;
    colAttr.needsUpdate = true;
    this.seabedGeo.computeVertexNormals();
  }

  private buildRocksPool(): void {
    const rockGeo = new THREE.DodecahedronGeometry(1, 2);
    const pos = rockGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const n = 1 + 0.24 * Math.sin(vx * 3.8 + vy * 2.9) * Math.cos(vz * 4.1);
      pos.setXYZ(i, vx * n, vy * n * 0.68, vz * n);
    }
    rockGeo.computeVertexNormals();

    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x1b3449,
      roughness: 0.90,
      metalness: 0.08,
    });

    this.rocksInstanced = new THREE.InstancedMesh(rockGeo, rockMat, 260);
    this.rocksInstanced.frustumCulled = false;
    this.rocksInstanced.count = 0;
    this.group.add(this.rocksInstanced);
  }

  private getSeabedNormal(x: number, z: number): THREE.Vector3 {
    const eps = 0.65;
    const hL = fbmHeight(x - eps, z);
    const hR = fbmHeight(x + eps, z);
    const hD = fbmHeight(x, z - eps);
    const hU = fbmHeight(x, z + eps);
    return new THREE.Vector3(hL - hR, 2 * eps, hD - hU).normalize();
  }

  private injectBenthicCurrentShader(
    mat: THREE.MeshStandardMaterial,
    maxHeight: number,
    swayAmp: number,
    rippleAmp: number,
    bendPower: number,
    cacheKey: string,
  ): void {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uCurrentTime = this.currentTimeUniform;
      shader.uniforms.uCurrentDir = { value: OCEAN_CURRENT_DIR };
      shader.uniforms.uMaxHeight = { value: maxHeight };
      shader.uniforms.uSwayAmp = { value: swayAmp };
      shader.uniforms.uRippleAmp = { value: rippleAmp };
      shader.uniforms.uBendPower = { value: bendPower };

      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
           uniform float uCurrentTime;
           uniform vec2 uCurrentDir;
           uniform float uMaxHeight;
           uniform float uSwayAmp;
           uniform float uRippleAmp;
           uniform float uBendPower;
           attribute float aSwayPhase;`,
        )
        .replace(
          '#include <project_vertex>',
          `vec4 mvPosition = vec4( transformed, 1.0 );
           #ifdef USE_BATCHING
             mvPosition = batchingMatrix * mvPosition;
           #endif
           #ifdef USE_INSTANCING
             mvPosition = instanceMatrix * mvPosition;
           #endif
           {
             float hNorm = clamp((transformed.y - 0.05) / uMaxHeight, 0.0, 1.0);
             float hCurve = pow(hNorm, uBendPower);
             float wavePos = dot(mvPosition.xz, uCurrentDir) * 0.14;
             float surge = sin(uCurrentTime * 0.85 - wavePos + aSwayPhase) * 0.65 + 0.35;
             float ripple = sin(uCurrentTime * 1.48 - hNorm * 3.1 - wavePos + aSwayPhase * 1.6) * uRippleAmp;
             float crossSwing = cos(uCurrentTime * 0.58 + aSwayPhase * 1.3 - hNorm * 1.7) * uSwayAmp * 0.25;
             vec2 perp = vec2(-uCurrentDir.y, uCurrentDir.x);
             mvPosition.xz += (uCurrentDir * (surge * uSwayAmp + ripple) + perp * crossSwing) * hCurve;
             mvPosition.y -= abs(surge) * uSwayAmp * 0.14 * hCurve * hCurve;
           }
           mvPosition = modelViewMatrix * mvPosition;
           gl_Position = projectionMatrix * mvPosition;`,
        );
    };
    mat.customProgramCacheKey = () => cacheKey;
  }

  private initBenthicPools(
    seaweedScene: THREE.Group,
    seaFanScene: THREE.Group,
    spongeScene: THREE.Group,
    anemoneScene: THREE.Group,
  ): void {
    const createPool = (
      kind: BenthicPool['kind'],
      srcScene: THREE.Group,
      maxN: number,
      lod0Dist: number,
      cullDist: number,
      swayCfg: { maxH: number; amp: number; ripple: number; power: number } | null,
      alphaTestVal = 0,
    ) => {
      let lod0Src: THREE.Mesh | null = null;
      let lod1Src: THREE.Mesh | null = null;
      srcScene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          if (obj.name.includes('LOD0')) lod0Src = obj;
          else if (obj.name.includes('LOD1')) lod1Src = obj;
        }
      });
      if (!lod0Src) return;
      if (!lod1Src) lod1Src = lod0Src;

      const m0 = lod0Src as THREE.Mesh;
      const m1 = lod1Src as THREE.Mesh;
      const mat = (Array.isArray(m0.material) ? m0.material[0] : m0.material) as THREE.MeshStandardMaterial;
      mat.side = THREE.DoubleSide;
      if (alphaTestVal > 0) {
        mat.alphaTest = alphaTestVal;
        mat.transparent = false;
        mat.needsUpdate = true;
      }
      if (this.envMap) {
        mat.envMap = this.envMap;
        mat.envMapIntensity = 0.34;
      }
      if (swayCfg) {
        this.injectBenthicCurrentShader(mat, swayCfg.maxH, swayCfg.amp, swayCfg.ripple, swayCfg.power, `benthic_${kind}`);
      }

      const geo0 = m0.geometry.clone();
      const geo1 = m1.geometry.clone();
      const p0 = new THREE.InstancedBufferAttribute(new Float32Array(maxN), 1);
      const p1 = new THREE.InstancedBufferAttribute(new Float32Array(maxN), 1);
      geo0.setAttribute('aSwayPhase', p0);
      geo1.setAttribute('aSwayPhase', p1);

      const inst0 = new THREE.InstancedMesh(geo0, mat, maxN);
      const inst1 = new THREE.InstancedMesh(geo1, mat, maxN);
      inst0.name = `Benthic_${kind}_LOD0`;
      inst1.name = `Benthic_${kind}_LOD1`;
      inst0.frustumCulled = false;
      inst1.frustumCulled = false;
      inst0.count = 0;
      inst1.count = 0;

      this.group.add(inst0, inst1);
      this.benthicPools.push({
        kind,
        lod0Mesh: inst0,
        lod1Mesh: inst1,
        lod0PhaseAttr: p0,
        lod1PhaseAttr: p1,
        instances: [],
        lod0Dist,
        cullDist,
      });
    };

    createPool('seaweed', seaweedScene, 320, 26, 74, { maxH: 1.65, amp: 0.36, ripple: 0.13, power: 1.55 });
    createPool('sea_fan', seaFanScene, 180, 25, 72, { maxH: 1.25, amp: 0.115, ripple: 0.025, power: 1.45 }, 0.42);
    createPool('tube_sponge', spongeScene, 180, 24, 68, null);
    createPool('anemone', anemoneScene, 280, 20, 56, { maxH: 0.35, amp: 0.028, ripple: 0.014, power: 2.1 });
    this.benthicLoaded = true;
  }

  /**
   * Deterministic infinite reef-cell generator around (subX, subZ):
   * Preserves signature hero & shipwreck reef patches near origin and seamlessly generates
   * realistic boulder outcrops, rock-face sea fans, crevice sponges/anemones, and boulder-base seaweed
   * across a 5x5 cell window (±80m) everywhere the visitor pilots!
   */
  private rebuildStreamingReefWindow(subX: number, subZ: number): void {
    if (!this.benthicLoaded) return;

    const cellX = Math.floor(subX / REEF_CELL_SIZE);
    const cellZ = Math.floor(subZ / REEF_CELL_SIZE);
    if (cellX === this.lastReefCellX && cellZ === this.lastReefCellZ) return;
    this.lastReefCellX = cellX;
    this.lastReefCellZ = cellZ;

    const seaweedList: BenthicInstance[] = [];
    const seaFanList: BenthicInstance[] = [];
    const spongeList: BenthicInstance[] = [];
    const anemoneList: BenthicInstance[] = [];
    const mineList: MineInstance[] = [];

    const upVec = new THREE.Vector3(0, 1, 0);
    const qAlign = new THREE.Quaternion();
    const qSpin = new THREE.Quaternion();
    const scVec = new THREE.Vector3();
    const dummy = new THREE.Object3D();
    const currentPerpYaw = Math.atan2(-OCEAN_CURRENT_DIR.y, OCEAN_CURRENT_DIR.x);

    const makeMat = (pos: THREE.Vector3, normal: THREE.Vector3, yaw: number, sx: number, sy: number, sz: number) => {
      qAlign.setFromUnitVectors(upVec, normal);
      qSpin.setFromAxisAngle(upVec, yaw);
      qAlign.multiply(qSpin);
      scVec.set(sx, sy, sz);
      return new THREE.Matrix4().compose(pos, qAlign, scVec);
    };

    const addMineAt = (mx: number, mz: number, heightOffFloor: number, sc: number, yaw: number, phase: number) => {
      const my = fbmHeight(mx, mz) + heightOffFloor;
      dummy.position.set(mx, my, mz);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(sc);
      dummy.updateMatrix();
      mineList.push({
        pos: new THREE.Vector3(mx, my, mz),
        matrix: dummy.matrix.clone(),
        phase,
        scale: sc,
      });
    };

    let rockCount = 0;
    const maxRocks = this.rocksInstanced.instanceMatrix.count;

    const populatePatch = (
      px: number,
      pz: number,
      boulderCount: number,
      spread: number,
      sizeBias: number,
      rand: () => number,
      protectRouteCenter: boolean,
    ) => {
      const boulders: PatchBoulder[] = [];
      for (let b = 0; b < boulderCount && rockCount < maxRocks; b++) {
        const ang = (b / boulderCount) * Math.PI * 2 + (rand() - 0.5) * 0.65;
        const dist = b === 0 ? rand() * 1.1 : 1.6 + rand() * Math.max(1.2, spread - 1.4);
        const x = px + Math.cos(ang) * dist;
        const z = pz + Math.sin(ang) * dist;
        // Never overlap cargo wreck, Titanic hull footprint, or human diver excavation clearing
        if (Math.hypot(x - WRECK_X, z - WRECK_Z) < 18.5) continue;
        if (Math.hypot(x - TITANIC_X, z - TITANIC_Z) < 34.0) continue;
        if (Math.hypot(x - ARTIFACT_X, z - ARTIFACT_Z) < 9.5) continue;

        const groundY = fbmHeight(x, z);
        const baseScale = (0.92 + rand() * 1.32) * sizeBias;
        const rx = baseScale * (1.15 + rand() * 0.35);
        const ry = baseScale * (0.72 + rand() * 0.36);
        const rz = baseScale * (0.95 + rand() * 0.32);

        const cy = groundY + ry * 0.28;
        dummy.position.set(x, cy, z);
        dummy.rotation.set((rand() - 0.5) * 0.42, rand() * Math.PI * 2, (rand() - 0.5) * 0.42);
        dummy.scale.set(rx, ry, rz);
        dummy.updateMatrix();
        this.rocksInstanced.setMatrixAt(rockCount++, dummy.matrix);

        boulders.push({ center: new THREE.Vector3(x, cy, z), rx, ry, rz, patchIdx: 0 });
      }

      if (boulders.length === 0) return;

      const patchCenter = new THREE.Vector3();
      for (const b of boulders) patchCenter.add(b.center);
      patchCenter.divideScalar(boulders.length);

      for (let i = 0; i < boulders.length; i++) {
        const b = boulders[i];
        const avgR = (b.rx + b.rz) * 0.5;

        // 1. Olive-green seaweed around boulder bases
        const kelpN = 2 + Math.floor(rand() * 2);
        for (let k = 0; k < kelpN; k++) {
          const ka = rand() * Math.PI * 2;
          const kd = avgR * (0.86 + rand() * 0.52);
          const kx = b.center.x + Math.cos(ka) * kd;
          const kz = b.center.z + Math.sin(ka) * kd;
          if (protectRouteCenter && Math.abs(kx) < 3.6 && kz > 2 && kz < 34) continue;

          const ky = fbmHeight(kx, kz) - 0.08;
          const tN = this.getSeabedNormal(kx, kz).lerp(upVec, 0.65).normalize();
          const sc = 0.85 + rand() * 0.82;
          seaweedList.push({
            pos: new THREE.Vector3(kx, ky, kz),
            matrix: makeMat(new THREE.Vector3(kx, ky, kz), tN, rand() * Math.PI * 2, sc, sc * (0.9 + rand() * 0.3), sc),
            phase: rand() * Math.PI * 2,
          });
        }

        // 2. Dusky violet sea fans anchored into exposed rock faces
        const fanN = avgR > 1.35 ? 2 : 1;
        for (let f = 0; f < fanN; f++) {
          const outDir = new THREE.Vector2(b.center.x - patchCenter.x, b.center.z - patchCenter.z);
          const baseAz = outDir.lengthSq() > 0.2 ? Math.atan2(outDir.y, outDir.x) : rand() * Math.PI * 2;
          const az = baseAz + (rand() - 0.5) * 1.85 + f * 1.4;
          const polar = 0.48 + rand() * 0.52;

          const lx = Math.cos(az) * Math.sin(polar) * b.rx * 0.86;
          const ly = Math.cos(polar) * b.ry * 0.82;
          const lz = Math.sin(az) * Math.sin(polar) * b.rz * 0.86;
          const surfPos = new THREE.Vector3(b.center.x + lx, b.center.y + ly, b.center.z + lz);
          if (surfPos.y < fbmHeight(surfPos.x, surfPos.z) + 0.18) continue;

          const rockN = new THREE.Vector3(lx / (b.rx * b.rx), ly / (b.ry * b.ry), lz / (b.rz * b.rz)).normalize();
          const growN = rockN.clone().lerp(upVec, 0.35).normalize();
          surfPos.addScaledVector(rockN, -0.10);

          const sc = 0.78 + rand() * 0.72;
          const fanYaw = currentPerpYaw + (rand() - 0.5) * 0.85;
          seaFanList.push({
            pos: surfPos,
            matrix: makeMat(surfPos, growN, fanYaw, sc, sc * (0.9 + rand() * 0.22), sc),
            phase: rand() * Math.PI * 2,
          });
        }

        // 3. Muted pink tube sponges & small pink anemones tucked into rock crevices
        let nearest: PatchBoulder | null = null;
        let bestDist = Infinity;
        for (let j = 0; j < boulders.length; j++) {
          if (i === j) continue;
          const d = b.center.distanceTo(boulders[j].center);
          if (d < bestDist) {
            bestDist = d;
            nearest = boulders[j];
          }
        }
        const crevDir = nearest
          ? new THREE.Vector2(nearest.center.x - b.center.x, nearest.center.z - b.center.z).normalize()
          : new THREE.Vector2(patchCenter.x - b.center.x, patchCenter.z - b.center.z).normalize();
        if (crevDir.lengthSq() < 0.01) crevDir.set(Math.cos(i), Math.sin(i));

        const ca = Math.atan2(crevDir.y, crevDir.x) + (rand() - 0.5) * 0.9;
        const sx = b.center.x + Math.cos(ca) * avgR * (0.95 + rand() * 0.22);
        const sz = b.center.z + Math.sin(ca) * avgR * (0.95 + rand() * 0.22);
        const sy = fbmHeight(sx, sz) - 0.04;
        const slopeN = this.getSeabedNormal(sx, sz).lerp(upVec, 0.6).normalize();
        const scSp = 0.85 + rand() * 0.62;
        spongeList.push({
          pos: new THREE.Vector3(sx, sy, sz),
          matrix: makeMat(new THREE.Vector3(sx, sy, sz), slopeN, rand() * Math.PI * 2, scSp, scSp * (0.88 + rand() * 0.3), scSp),
          phase: rand() * Math.PI * 2,
        });

        const anemN = 1 + Math.floor(rand() * 3);
        for (let a = 0; a < anemN; a++) {
          const aa = Math.atan2(crevDir.y, crevDir.x) + (rand() - 0.5) * 1.45;
          const ax = b.center.x + Math.cos(aa) * avgR * (0.92 + rand() * 0.28);
          const az = b.center.z + Math.sin(aa) * avgR * (0.92 + rand() * 0.28);
          const ay = fbmHeight(ax, az) - 0.03;
          const aN = this.getSeabedNormal(ax, az).lerp(upVec, 0.55).normalize();
          const scA = 0.55 + rand() * 0.42;
          anemoneList.push({
            pos: new THREE.Vector3(ax, ay, az),
            matrix: makeMat(new THREE.Vector3(ax, ay, az), aN, rand() * Math.PI * 2, scA, scA * (0.88 + rand() * 0.26), scA),
            phase: rand() * Math.PI * 2,
          });
        }
      }
    };

    // A. Include hand-crafted signature hero & shipwreck corridor reef patches when within ~90m of origin/wreck!
    if (Math.hypot(subX, subZ - 26) < 95) {
      const heroPatches = [
        { x: -10.5, z: 11.5, count: 5, spread: 5.2, sizeBias: 1.15 },
        { x:  10.8, z: 14.5, count: 5, spread: 5.5, sizeBias: 1.10 },
        { x:  -6.4, z: 23.0, count: 4, spread: 4.2, sizeBias: 0.90 },
        { x:   6.8, z: 26.5, count: 4, spread: 4.5, sizeBias: 0.94 },
        { x: -14.8, z: 33.0, count: 5, spread: 5.0, sizeBias: 1.10 },
        { x:  10.5, z: 41.5, count: 6, spread: 5.8, sizeBias: 1.22 },
        { x: -26.5, z: 46.5, count: 5, spread: 5.6, sizeBias: 1.18 },
      ];
      const hRand = makeCellRng(42, 77, 1);
      for (const hp of heroPatches) {
        if (Math.hypot(hp.x - subX, hp.z - subZ) < 86) {
          populatePatch(hp.x, hp.z, hp.count, hp.spread, hp.sizeBias, hRand, true);
        }
      }

      // Growths seated right along the shipwreck's buried silt seam
      const wreckSeams = [
        { lx:  5.4, lz:  14.5, kind: 'seaweed' as const, sc: 1.32 },
        { lx:  5.2, lz:   7.2, kind: 'tube_sponge' as const, sc: 1.16 },
        { lx:  5.0, lz:   5.8, kind: 'anemone' as const, sc: 0.72 },
        { lx:  5.5, lz:  -6.2, kind: 'seaweed' as const, sc: 1.25 },
        { lx: -5.6, lz:   8.5, kind: 'seaweed' as const, sc: 1.28 },
        { lx: -5.2, lz:  -4.0, kind: 'tube_sponge' as const, sc: 1.10 },
      ];
      const cW = Math.cos(WRECK_YAW);
      const sW = Math.sin(WRECK_YAW);
      for (const item of wreckSeams) {
        const wx = WRECK_X + item.lx * cW + item.lz * sW;
        const wz = WRECK_Z - item.lx * sW + item.lz * cW;
        const wy = fbmHeight(wx, wz) - 0.08;
        const n = this.getSeabedNormal(wx, wz).lerp(upVec, 0.6).normalize();
        const rec: BenthicInstance = {
          pos: new THREE.Vector3(wx, wy, wz),
          matrix: makeMat(new THREE.Vector3(wx, wy, wz), n, hRand() * Math.PI * 2, item.sc, item.sc, item.sc),
          phase: hRand() * Math.PI * 2,
        };
        if (item.kind === 'seaweed') seaweedList.push(rec);
        else if (item.kind === 'tube_sponge') spongeList.push(rec);
        else anemoneList.push(rec);
      }
      // Hero tethered naval contact mines framing the outer trench hazard edge (clear of main route & divers!)
      const heroMines = [
        { x: -19.5, z: 58.0, h: 4.9, sc: 1.05, ph: 0.4 },
        { x: -26.0, z: 54.0, h: 5.5, sc: 1.12, ph: 1.8 },
        { x: -16.0, z: 68.5, h: 4.6, sc: 0.98, ph: 3.1 },
        { x:  25.5, z: 45.5, h: 5.2, sc: 1.08, ph: 4.4 },
        { x:  29.0, z: 56.0, h: 5.4, sc: 1.02, ph: 5.3 },
        { x:  -5.5, z: 82.0, h: 5.1, sc: 1.10, ph: 2.5 },
      ];
      for (const hm of heroMines) {
        if (Math.hypot(hm.x - subX, hm.z - subZ) < 88) {
          addMineAt(hm.x, hm.z, hm.h, hm.sc, hm.ph, hm.ph);
        }
      }
    }

    // B. Deterministic streaming ocean reef cells & tethered sea mines everywhere in the endless world (±2 cells = ±80m)!
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const cx = cellX + dx;
        const cz = cellZ + dz;
        const rng = makeCellRng(cx, cz, 9);

        // Spawn 1-2 tethered spiked naval mines in ~34% of deep ocean streaming cells
        if (rng() < 0.34) {
          const mCount = rng() < 0.45 ? 2 : 1;
          for (let m = 0; m < mCount; m++) {
            const mx = (cx + 0.14 + rng() * 0.72) * REEF_CELL_SIZE;
            const mz = (cz + 0.14 + rng() * 0.72) * REEF_CELL_SIZE;
            if (
              Math.hypot(mx, mz - 12) > 24 &&
              Math.hypot(mx - WRECK_X, mz - WRECK_Z) > 24 &&
              Math.hypot(mx - TITANIC_X, mz - TITANIC_Z) > 36 &&
              Math.hypot(mx - ARTIFACT_X, mz - ARTIFACT_Z) > 12
            ) {
              addMineAt(mx, mz, 4.4 + rng() * 1.4, 0.92 + rng() * 0.28, rng() * Math.PI * 2, rng() * Math.PI * 2);
            }
          }
        }

        // Leave ~26% of cells as natural open rippled sand stretches
        if (rng() < 0.26) continue;

        const px = (cx + 0.18 + rng() * 0.64) * REEF_CELL_SIZE;
        const pz = (cz + 0.18 + rng() * 0.64) * REEF_CELL_SIZE;

        // Avoid cluttering the hand-crafted hero start, wrecks, Titanic, or diver excavation site
        if (Math.hypot(px, pz - 20) < 34) continue;
        if (Math.hypot(px - WRECK_X, pz - WRECK_Z) < 25) continue;
        if (Math.hypot(px - TITANIC_X, pz - TITANIC_Z) < 36) continue;
        if (Math.hypot(px - ARTIFACT_X, pz - ARTIFACT_Z) < 12) continue;

        const bCount = 3 + Math.floor(rng() * 3);
        const spread = 4.2 + rng() * 2.6;
        const sizeBias = 0.90 + rng() * 0.36;
        populatePatch(px, pz, bCount, spread, sizeBias, rng, false);
      }
    }

    this.rocksInstanced.count = rockCount;
    this.rocksInstanced.instanceMatrix.needsUpdate = true;

    for (const pool of this.benthicPools) {
      if (pool.kind === 'seaweed') pool.instances = seaweedList;
      else if (pool.kind === 'sea_fan') pool.instances = seaFanList;
      else if (pool.kind === 'tube_sponge') pool.instances = spongeList;
      else pool.instances = anemoneList;
    }

    this.mineInstances = mineList;

    // Force immediate LOD partition refresh
    this.lastBenthicCamPos.set(1e6, 1e6, 1e6);
    this.lastMineCamPos.set(1e6, 1e6, 1e6);
  }

  private refreshMineLODs(camPos: THREE.Vector3): void {
    if (!this.minePool) return;
    if (camPos.distanceToSquared(this.lastMineCamPos) < 9.0) return;
    this.lastMineCamPos.copy(camPos);

    const pool = this.minePool;
    const maxN = pool.lod0Meshes[0]?.instanceMatrix.count ?? 0;
    let c0 = 0;
    let c1 = 0;
    const d0Sq = 32 * 32;
    const cullSq = 82 * 82;

    for (const inst of this.mineInstances) {
      const dSq = inst.pos.distanceToSquared(camPos);
      if (dSq > cullSq) continue;
      if (dSq <= d0Sq) {
        if (c0 < maxN) {
          for (let p = 0; p < pool.lod0Meshes.length; p++) {
            pool.lod0Meshes[p].setMatrixAt(c0, inst.matrix);
            pool.lod0PhaseAttrs[p].setX(c0, inst.phase);
          }
          c0++;
        }
      } else if (c1 < maxN) {
        for (let p = 0; p < pool.lod1Meshes.length; p++) {
          pool.lod1Meshes[p].setMatrixAt(c1, inst.matrix);
          pool.lod1PhaseAttrs[p].setX(c1, inst.phase);
        }
        c1++;
      }
    }

    for (let p = 0; p < pool.lod0Meshes.length; p++) {
      pool.lod0Meshes[p].count = c0;
      pool.lod0Meshes[p].instanceMatrix.needsUpdate = true;
      pool.lod0PhaseAttrs[p].needsUpdate = true;
    }
    for (let p = 0; p < pool.lod1Meshes.length; p++) {
      pool.lod1Meshes[p].count = c1;
      pool.lod1Meshes[p].instanceMatrix.needsUpdate = true;
      pool.lod1PhaseAttrs[p].needsUpdate = true;
    }
  }

  private refreshBenthicLODs(camPos: THREE.Vector3): void {
    if (this.benthicPools.length === 0) return;
    if (camPos.distanceToSquared(this.lastBenthicCamPos) < 9.0) return; // Refresh every ~3m movement for high FPS!
    this.lastBenthicCamPos.copy(camPos);

    for (const pool of this.benthicPools) {
      let c0 = 0;
      let c1 = 0;
      const d0Sq = pool.lod0Dist * pool.lod0Dist;
      const cullSq = pool.cullDist * pool.cullDist;
      const max0 = pool.lod0Mesh.instanceMatrix.count;
      const max1 = pool.lod1Mesh.instanceMatrix.count;

      for (const inst of pool.instances) {
        const dSq = inst.pos.distanceToSquared(camPos);
        if (dSq > cullSq) continue;
        if (dSq <= d0Sq) {
          if (c0 < max0) {
            pool.lod0Mesh.setMatrixAt(c0, inst.matrix);
            pool.lod0PhaseAttr.setX(c0, inst.phase);
            c0++;
          }
        } else {
          if (c1 < max1) {
            pool.lod1Mesh.setMatrixAt(c1, inst.matrix);
            pool.lod1PhaseAttr.setX(c1, inst.phase);
            c1++;
          }
        }
      }

      pool.lod0Mesh.count = c0;
      pool.lod1Mesh.count = c1;
      pool.lod0Mesh.instanceMatrix.needsUpdate = true;
      pool.lod1Mesh.instanceMatrix.needsUpdate = true;
      pool.lod0PhaseAttr.needsUpdate = true;
      pool.lod1PhaseAttr.needsUpdate = true;
    }
  }

  private buildDistantRidges(): void {
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: 0x0d2840,
      roughness: 0.96,
      metalness: 0.04,
    });

    const radialSegs = 104;
    const heightSegs = 8;
    const geo = new THREE.CylinderGeometry(114, 134, 34, radialSegs, heightSegs, true);
    const pos = geo.attributes.position as THREE.BufferAttribute;

    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i);
      const vy = pos.getY(i);
      const vz = pos.getZ(i);
      const angle = Math.atan2(vz, vx);
      const hFrac = (vy + 17) / 34;

      const ridgeH =
        0.48 +
        0.24 * Math.sin(angle * 3.0 + 0.5) +
        0.16 * Math.cos(angle * 7.0 - 1.2) +
        0.10 * Math.sin(angle * 13.0 + 2.1) +
        0.05 * Math.cos(angle * 23.0);

      const radNoise = 1.0 + 0.08 * Math.sin(angle * 5.0) + 0.05 * Math.cos(angle * 11.0 + hFrac * 2.0);
      const targetY = -14.5 + hFrac * (25.0 * ridgeH);

      pos.setXYZ(i, vx * radNoise, targetY, vz * radNoise);
    }

    const index = geo.index;
    if (index) {
      for (let i = 0; i < index.count; i += 3) {
        const a = index.getX(i + 1);
        const b = index.getX(i + 2);
        index.setX(i + 1, b);
        index.setX(i + 2, a);
      }
      geo.computeVertexNormals();
    }

    this.ridgeRing = new THREE.Mesh(geo, ridgeMat);
    this.ridgeRing.position.set(0, 0, 0);
    this.group.add(this.ridgeRing);
  }

  /**
   * Infinite GPU-wrapped toroidal marine snow particles surrounding the submersible wherever it travels!
   */
  private buildParticles(): THREE.ShaderMaterial {
    const count = 1650;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 96;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 34;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 96;
      sizes[i] = 1.5 + Math.random() * 3.0;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIllum: { value: 0 },
        uSubPos: { value: new THREE.Vector3(0, 0, 0) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform vec3 uSubPos;
        varying float vAlpha;
        void main() {
          vec3 box = vec3(96.0, 34.0, 96.0);
          vec3 p = position;
          p.x += sin(uTime * 0.25 + aPhase) * 0.75 + uTime * 0.22;
          p.y += cos(uTime * 0.18 + aPhase * 1.3) * 0.45;
          p.z += cos(uTime * 0.21 + aPhase) * 0.55 + uTime * 0.15;
          // Infinite toroidal wrap around the submersible so marine particles surround you everywhere!
          vec3 rel = mod(p - uSubPos + box * 0.5, box) - box * 0.5;
          vec3 worldP = rel + uSubPos;
          vec4 mv = modelViewMatrix * vec4(worldP, 1.0);
          float dist = length(mv.xyz);
          vAlpha = smoothstep(48.0, 6.0, dist) * (0.45 + 0.45 * sin(uTime * 1.1 + aPhase));
          gl_PointSize = clamp(aSize * (145.0 / max(1.0, dist)), 1.0, 7.5);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uIllum;
        varying float vAlpha;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = dot(c, c);
          if (d > 0.25) discard;
          float soft = pow(1.0 - d * 4.0, 1.8);
          gl_FragColor = vec4(0.62, 0.88, 1.0, soft * vAlpha * uIllum * 0.65);
        }
      `,
    });

    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    this.group.add(points);
    return mat;
  }

  private buildZoneFeatures(): void {
    // Dramatic deep-sea volcanic hydrothermal black-smoker chimneys with molten magma cracks & rising ember smoke!
    const basaltMat = new THREE.MeshStandardMaterial({
      color: 0x161a20,
      roughness: 0.92,
      metalness: 0.14,
    });
    const magmaMat = new THREE.MeshStandardMaterial({
      color: 0xff420a,
      emissive: 0xff3c08,
      emissiveIntensity: 3.4,
      roughness: 0.45,
    });

    const plumeOrigins: THREE.Vector3[] = [];

    for (const site of VENT_SITES) {
      const groundY = fbmHeight(site.x, site.z);
      const cluster = new THREE.Group();
      cluster.position.set(site.x, groundY, site.z);

      for (let i = 0; i < 4; i++) {
        const ang = i * 1.65 + 0.3;
        const dist = i === 0 ? 0.0 : 1.9 + i * 0.55;
        const h = i === 0 ? 4.4 : 2.3 + (i % 3) * 0.9;
        const sx = Math.cos(ang) * dist;
        const sz = Math.sin(ang) * dist;

        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 1.18, h, 9), basaltMat);
        chimney.position.set(sx, h * 0.44, sz);
        chimney.rotation.set(0.06 * i, i, -0.05 * i);
        cluster.add(chimney);

        // Glowing fiery magma orifice & lava fissure ring inside chimney mouth
        const glowRim = new THREE.Mesh(new THREE.CylinderGeometry(0.30, 0.44, 0.32, 9), magmaMat);
        glowRim.position.set(sx, h * 0.86, sz);
        cluster.add(glowRim);

        plumeOrigins.push(new THREE.Vector3(site.x + sx, groundY + h * 0.9, site.z + sz));
      }

      // Molten volcanic fissure slab at base
      const fissure = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.1), magmaMat);
      fissure.rotation.x = -Math.PI / 2;
      fissure.position.set(0.5, 0.08, 0.4);
      cluster.add(fissure);

      const magmaLight = new THREE.PointLight(0xff4e16, 0, 26, 1.55);
      magmaLight.position.set(0, 3.6, 0);
      cluster.add(magmaLight);
      this.ventLights.push(magmaLight);
      this.group.add(cluster);
    }

    // GPU-animated rising volcanic smoke & molten ember plumes out of all hydrothermal chimneys!
    const pCount = 192;
    const origins = new Float32Array(pCount * 3);
    const phases = new Float32Array(pCount);
    const sizes = new Float32Array(pCount);
    const isEmber = new Float32Array(pCount);

    for (let i = 0; i < pCount; i++) {
      const o = plumeOrigins[i % plumeOrigins.length];
      origins[i * 3] = o.x + (Math.random() - 0.5) * 0.45;
      origins[i * 3 + 1] = o.y;
      origins[i * 3 + 2] = o.z + (Math.random() - 0.5) * 0.45;
      phases[i] = Math.random();
      const ember = i % 4 === 0 ? 1.0 : 0.0;
      isEmber[i] = ember;
      sizes[i] = ember > 0.5 ? 4.5 + Math.random() * 4.0 : 12.0 + Math.random() * 14.0;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(origins, 3));
    pGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    pGeo.setAttribute('aEmber', new THREE.BufferAttribute(isEmber, 1));

    this.ventPlumeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIllum: { value: 0 },
      },
      vertexShader: `
        attribute float aPhase;
        attribute float aSize;
        attribute float aEmber;
        uniform float uTime;
        varying float vLife;
        varying float vEmber;
        void main() {
          float life = fract(aPhase + uTime * (0.14 + aEmber * 0.10));
          vLife = life;
          vEmber = aEmber;
          vec3 p = position;
          float rise = life * 11.5;
          float swirl = life * 3.8 + aPhase * 6.2831;
          float spread = 0.25 + life * (1.8 - aEmber * 0.65);
          p.x += cos(swirl) * spread + life * 1.1;
          p.y += rise;
          p.z += sin(swirl) * spread + life * 0.7;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = max(1.0, length(mv.xyz));
          gl_PointSize = clamp(aSize * (1.0 + life * 1.4) * (120.0 / dist), 2.0, 42.0);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform float uIllum;
        varying float vLife;
        varying float vEmber;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float r2 = dot(c, c);
          if (r2 > 0.25) discard;
          float soft = pow(1.0 - r2 * 4.0, 1.8);
          float fade = smoothstep(0.0, 0.14, vLife) * (1.0 - smoothstep(0.55, 1.0, vLife));
          vec3 smokeCol = mix(vec3(0.75, 0.25, 0.08), vec3(0.14, 0.22, 0.30), smoothstep(0.0, 0.45, vLife));
          vec3 emberCol = vec3(1.0, 0.48, 0.12);
          vec3 col = mix(smokeCol, emberCol, vEmber);
          float alpha = soft * fade * uIllum * (vEmber > 0.5 ? 0.85 : 0.24);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const plumePoints = new THREE.Points(pGeo, this.ventPlumeMat);
    plumePoints.frustumCulled = false;
    this.group.add(plumePoints);
  }

  public setIllumination(t: number): void {
    this.illumination = THREE.MathUtils.clamp(t, 0, 1);

    // Lighter, clearer oceanic cerulean-blue water (opening still pure black until clicked!)
    this.tmpColor.copy(this.bgBlack).lerp(this.bgOcean, this.illumination);
    this.fog.color.copy(this.tmpColor);
    this.fog.density = THREE.MathUtils.lerp(0.09, 0.0124, this.illumination);

    if (this.group.parent instanceof THREE.Scene) {
      (this.group.parent.background as THREE.Color).copy(this.tmpColor);
    }

    this.waterDomeMat.uniforms.uIllum.value = this.illumination;
    this.ambientLight.intensity = this.illumination * 1.38;
    this.moonLight.intensity = this.illumination * 1.28;
    this.blueExpandLight.intensity =
      Math.sin(Math.min(1, this.illumination * 1.35) * Math.PI) * 34 + this.illumination * 16.0;
    this.blueExpandLight.distance = 24 + this.illumination * 136;

    this.particleMaterial.uniforms.uIllum.value = this.illumination;
    this.causticUniforms.uIllum.value = this.illumination;

    if (this.ventPlumeMat) {
      this.ventPlumeMat.uniforms.uIllum.value = this.illumination;
    }
    for (const vl of this.ventLights) {
      vl.intensity = this.illumination * 13.5;
    }
    if (this.tripodLight) {
      this.tripodLight.intensity = this.illumination * 14.0;
    }
    for (const d of this.divers) {
      d.beamMat.uniforms.uOpacity.value = this.illumination;
      if (d.spotLight) d.spotLight.intensity = this.illumination * 22.0;
    }
    if (this.diverBubbleMat) {
      this.diverBubbleMat.uniforms.uIllum.value = this.illumination;
    }
    for (const al of this.anglerLights) {
      al.intensity = this.illumination * 8.5;
    }
  }

  public update(elapsed: number, delta: number, subPos: THREE.Vector3, subHeadingYaw: number, camera: THREE.Camera): void {
    const dt = Math.min(0.05, delta);
    const expLerp = (rate: number) => 1 - Math.exp(-rate * dt);

    this.particleMaterial.uniforms.uTime.value = elapsed;
    this.particleMaterial.uniforms.uSubPos.value.copy(subPos);
    this.causticUniforms.uTime.value = elapsed;
    this.currentTimeUniform.value = elapsed;
    this.octoTimeUniform.value = elapsed;
    this.anglerTimeUniform.value = elapsed;
    this.diverTimeUniform.value = elapsed;
    this.waterDomeMat.uniforms.uTime.value = elapsed;
    if (this.ventPlumeMat) {
      this.ventPlumeMat.uniforms.uTime.value = elapsed;
    }

    // Flickering molten orange magma light on volcanic vents
    for (let i = 0; i < this.ventLights.length; i++) {
      const flicker = 0.85 + 0.15 * Math.sin(elapsed * 5.2 + i * 2.1) * Math.cos(elapsed * 3.1 + i);
      this.ventLights[i].intensity = this.illumination * 13.5 * flicker;
    }

    // Keep overhead ocean water canopy & distant ridges seamlessly surrounding the submersible forever!
    this.waterDome.position.set(subPos.x, subPos.y, subPos.z);
    this.ridgeRing.position.set(subPos.x, 0, subPos.z);

    // Endless seabed + streaming reef patches & tethered sea mines around the pilot
    this.refreshSeabedWindow(subPos.x, subPos.z);
    this.rebuildStreamingReefWindow(subPos.x, subPos.z);
    this.refreshBenthicLODs(camera.position);
    this.refreshMineLODs(camera.position);

    this.tmpBluePos.set(subPos.x, subPos.y + 4.0, subPos.z);
    this.blueExpandLight.position.lerp(this.tmpBluePos, expLerp(2.2));

    // 1. Update Endless Streaming Fish Schools (any school falling > 50m behind respawns naturally ahead in the blue mist!)
    for (let sIdx = 0; sIdx < this.schools.length; sIdx++) {
      const sch = this.schools[sIdx];

      const distToSub = Math.hypot(sch.center.x - subPos.x, sch.center.z - subPos.z);
      if (distToSub > 52) {
        // Respawn school seamlessly ahead in the forward-flank fog arc so fish are ALWAYS around wherever you travel!
        const spreadAng = subHeadingYaw + Math.sin(elapsed * 1.7 + sIdx * 2.4) * 1.05;
        const spawnDist = 34 + (sIdx % 3) * 6;
        const newX = subPos.x + Math.sin(spreadAng) * spawnDist;
        const newZ = subPos.z + Math.cos(spreadAng) * spawnDist;
        const newY = fbmHeight(newX, newZ) + sch.yOffset;
        const shiftX = newX - sch.center.x;
        const shiftZ = newZ - sch.center.z;

        sch.anchor.set(newX, newY, newZ);
        sch.center.set(newX, newY, newZ);
        sch.heading = spreadAng + Math.PI * (0.45 + 0.3 * Math.cos(sIdx + elapsed));
        sch.targetHeading = sch.heading;

        // Shift this school's individual fish cleanly with the school so they glide in as a cohesive group!
        for (const f of this.fishAgents) {
          if (f.schoolIdx === sIdx) {
            f.pos.x += shiftX;
            f.pos.z += shiftZ;
            f.pos.y = newY + f.personalOffset.y;
            f.yaw = sch.heading + (Math.sin(f.wanderSeed) * 0.3);
          }
        }
      }

      if (elapsed >= sch.nextTurnTime) {
        const toAnchorX = sch.anchor.x - sch.center.x;
        const toAnchorZ = sch.anchor.z - sch.center.z;
        const dist = Math.hypot(toAnchorX, toAnchorZ);
        if (dist > sch.orbitRadius) {
          sch.targetHeading = Math.atan2(toAnchorX, toAnchorZ) + Math.sin(elapsed + sIdx) * 0.45;
        } else {
          sch.targetHeading += (Math.sin(elapsed * 1.7 + sIdx * 2.3) >= 0 ? 1 : -1) * (0.75 + 0.55 * Math.cos(elapsed + sIdx));
        }
        sch.nextTurnTime = elapsed + 3.8 + ((sIdx * 1.7 + elapsed) % 3.4);
      }

      let diff = sch.targetHeading - sch.heading;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      sch.heading += diff * expLerp(0.75);

      sch.center.x += Math.sin(sch.heading) * sch.speed * dt;
      sch.center.z += Math.cos(sch.heading) * sch.speed * dt;
      const targetY = fbmHeight(sch.center.x, sch.center.z) + sch.yOffset + Math.sin(elapsed * 0.42 + sIdx * 2.0) * 1.1;
      sch.center.y = THREE.MathUtils.lerp(sch.center.y, targetY, expLerp(1.8));
    }

    // 2. Update All Fish Agents with Staggered Turning & Write Into Reused InstancedMesh LOD0/LOD1
    if (this.speciesPools.length > 0 && this.fishAgents.length > 0) {
      const counts0 = new Array<number>(this.speciesPools.length).fill(0);
      const counts1 = new Array<number>(this.speciesPools.length).fill(0);

      for (const pool of this.speciesPools) {
        pool.swimUniform.value = elapsed;
      }

      const camPos = camera.position;

      for (const f of this.fishAgents) {
        const sch = this.schools[f.schoolIdx];
        const pool = this.speciesPools[f.speciesIdx];
        if (!pool) continue;

        const cosH = Math.cos(sch.heading);
        const sinH = Math.sin(sch.heading);
        const ox = f.personalOffset.x * cosH + f.personalOffset.z * sinH;
        const oz = -f.personalOffset.x * sinH + f.personalOffset.z * cosH;

        this.tmpTarget.set(
          sch.center.x + ox + Math.sin(elapsed * 0.65 + f.wanderSeed) * 1.1,
          sch.center.y + f.personalOffset.y + Math.cos(elapsed * 0.8 + f.wanderSeed) * 0.55,
          sch.center.z + oz + Math.cos(elapsed * 0.58 + f.wanderSeed) * 1.1,
        );

        const dxSub = f.pos.x - subPos.x;
        const dySub = f.pos.y - subPos.y;
        const dzSub = f.pos.z - subPos.z;
        const dSub = Math.hypot(dxSub, dySub, dzSub);
        if (dSub < 7.2 && dSub > 0.1) {
          const push = (7.2 - dSub) * 0.65;
          this.tmpTarget.x += (dxSub / dSub) * push;
          this.tmpTarget.y += (dySub / dSub) * push * 0.45;
          this.tmpTarget.z += (dzSub / dSub) * push;
        }

        const toX = this.tmpTarget.x - f.pos.x;
        const toY = this.tmpTarget.y - f.pos.y;
        const toZ = this.tmpTarget.z - f.pos.z;
        const horizDist = Math.hypot(toX, toZ);
        const desiredYaw = horizDist > 0.35 ? Math.atan2(toX, toZ) : sch.heading;
        const desiredPitch = THREE.MathUtils.clamp(-Math.atan2(toY, Math.max(1.0, horizDist)), -0.32, 0.32);

        let yawErr = desiredYaw - f.yaw;
        while (yawErr > Math.PI) yawErr -= Math.PI * 2;
        while (yawErr < -Math.PI) yawErr += Math.PI * 2;

        f.yaw += yawErr * expLerp(2.6 / f.turnLag);
        f.pitch = THREE.MathUtils.lerp(f.pitch, desiredPitch, expLerp(2.2));
        const targetRoll = THREE.MathUtils.clamp(-yawErr * 0.38, -0.42, 0.42);
        f.roll = THREE.MathUtils.lerp(f.roll, targetRoll, expLerp(3.5));

        const speedBoost = 1.0 + Math.min(0.65, horizDist * 0.08);
        const moveSpd = f.cruiseSpeed * speedBoost;
        f.pos.x += Math.sin(f.yaw) * Math.cos(f.pitch) * moveSpd * dt;
        f.pos.y += -Math.sin(f.pitch) * moveSpd * dt;
        f.pos.z += Math.cos(f.yaw) * Math.cos(f.pitch) * moveSpd * dt;

        const minFishY = fbmHeight(f.pos.x, f.pos.z) + 1.45;
        if (f.pos.y < minFishY) f.pos.y = THREE.MathUtils.lerp(f.pos.y, minFishY, expLerp(4.0));

        const camDist = f.pos.distanceTo(camPos);
        if (camDist > 76) continue;

        this.tmpEuler.set(f.pitch, f.yaw, f.roll, 'YXZ');
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(f.scale);
        this.tmpMat.compose(f.pos, this.tmpQuat, this.tmpScale);

        if (camDist < 24) {
          const idx = counts0[f.speciesIdx]++;
          if (idx < pool.lod0Mesh.instanceMatrix.count) {
            pool.lod0Mesh.setMatrixAt(idx, this.tmpMat);
            pool.lod0PhaseAttr.setX(idx, f.phase);
            pool.lod0SpeedAttr.setX(idx, f.swimSpeed * (0.9 + speedBoost * 0.2));
          }
        } else {
          const idx = counts1[f.speciesIdx]++;
          if (idx < pool.lod1Mesh.instanceMatrix.count) {
            pool.lod1Mesh.setMatrixAt(idx, this.tmpMat);
            pool.lod1PhaseAttr.setX(idx, f.phase);
            pool.lod1SpeedAttr.setX(idx, f.swimSpeed);
          }
        }
      }

      for (let i = 0; i < this.speciesPools.length; i++) {
        const pool = this.speciesPools[i];
        pool.lod0Mesh.count = Math.min(counts0[i], pool.lod0Mesh.instanceMatrix.count);
        pool.lod1Mesh.count = Math.min(counts1[i], pool.lod1Mesh.instanceMatrix.count);
        pool.lod0Mesh.instanceMatrix.needsUpdate = true;
        pool.lod1Mesh.instanceMatrix.needsUpdate = true;
        pool.lod0PhaseAttr.needsUpdate = true;
        pool.lod0SpeedAttr.needsUpdate = true;
        pool.lod1PhaseAttr.needsUpdate = true;
        pool.lod1SpeedAttr.needsUpdate = true;
      }
    }

    // 3. Two Endless-Streaming Pelagic Sharks Cruising Wherever the Boat Goes!
    if (this.sharks.length > 0) {
      this.sharkSwimUniform.value = elapsed;
      for (let i = 0; i < this.sharks.length; i++) {
        const sh = this.sharks[i];
        sh.anchor.lerp(subPos, expLerp(0.08));

        // If the pilot speeds far away from a shark, smoothly shift its territory ahead in the blue mist
        const distAnchor = Math.hypot(sh.pos.x - subPos.x, sh.pos.z - subPos.z);
        if (distAnchor > 68) {
          const ang = subHeadingYaw + (i === 0 ? 0.55 : -0.62);
          sh.anchor.set(subPos.x + Math.sin(ang) * 24, subPos.y, subPos.z + Math.cos(ang) * 24);
        }

        const t = elapsed * sh.orbitRate + sh.orbitPhase;
        const sx = sh.anchor.x + Math.sin(t) * sh.orbitRx;
        const sz = sh.anchor.z + Math.cos(t * 0.86) * sh.orbitRz;
        const sy = Math.max(fbmHeight(sx, sz) + 6.2, sh.anchor.y + sh.baseHeight - 2.0 + Math.sin(elapsed * 0.24 + i * 2.0) * 2.0);

        const tNext = t + 0.025 * Math.sign(sh.orbitRate);
        const nx = sh.anchor.x + Math.sin(tNext) * sh.orbitRx;
        const nz = sh.anchor.z + Math.cos(tNext * 0.86) * sh.orbitRz;
        const ny = Math.max(fbmHeight(nx, nz) + 6.2, sh.anchor.y + sh.baseHeight - 2.0 + Math.sin((elapsed + 0.25) * 0.24 + i * 2.0) * 2.0);

        const targetYaw = Math.atan2(nx - sx, nz - sz);
        let dyaw = targetYaw - sh.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        sh.yaw += dyaw * expLerp(2.4);

        const pitch = THREE.MathUtils.clamp(-Math.atan2(ny - sy, Math.hypot(nx - sx, nz - sz)), -0.18, 0.18);
        const bankRoll = THREE.MathUtils.clamp(-dyaw * 1.35, -0.24, 0.24);

        sh.pos.set(sx, sy, sz);
        sh.lod.position.copy(sh.pos);
        sh.lod.rotation.set(pitch, sh.yaw, bankRoll, 'YXZ');
        sh.lod.update(camera);
      }
    }

    // 4. Playful Endless-Streaming Bottlenose Dolphin Pod (Vertical Tail-Fluke Arcs & Leaps!)
    if (this.dolphinPool && this.dolphins.length > 0) {
      this.dolphinPool.swimUniform.value = elapsed;

      const podDist = Math.hypot(this.dolphinPodCenter.x - subPos.x, this.dolphinPodCenter.z - subPos.z);
      if (podDist > 56) {
        const aheadAng = subHeadingYaw + Math.sin(elapsed * 0.9) * 0.72;
        const newX = subPos.x + Math.sin(aheadAng) * 38;
        const newZ = subPos.z + Math.cos(aheadAng) * 38;
        const newY = fbmHeight(newX, newZ) + 6.5;
        const dx = newX - this.dolphinPodCenter.x;
        const dz = newZ - this.dolphinPodCenter.z;
        this.dolphinPodCenter.set(newX, newY, newZ);
        this.dolphinPodHeading = aheadAng + Math.PI * 0.55;
        this.dolphinPodTargetHeading = this.dolphinPodHeading;
        for (const d of this.dolphins) {
          d.pos.x += dx;
          d.pos.z += dz;
          d.pos.y = newY + d.offset.y;
          d.yaw = this.dolphinPodHeading;
        }
      }

      if (elapsed >= this.dolphinNextTurn) {
        // Gracefully curve the pod back across the submersible's forward sightline!
        const toSubAng = Math.atan2(subPos.x + Math.sin(subHeadingYaw) * 18 - this.dolphinPodCenter.x, subPos.z + Math.cos(subHeadingYaw) * 18 - this.dolphinPodCenter.z);
        this.dolphinPodTargetHeading = toSubAng + Math.sin(elapsed * 1.1) * 0.85;
        this.dolphinNextTurn = elapsed + 4.4 + (elapsed % 2.8);
      }
      let pDiff = this.dolphinPodTargetHeading - this.dolphinPodHeading;
      while (pDiff > Math.PI) pDiff -= Math.PI * 2;
      while (pDiff < -Math.PI) pDiff += Math.PI * 2;
      this.dolphinPodHeading += pDiff * expLerp(0.85);

      const podSpd = 4.2;
      this.dolphinPodCenter.x += Math.sin(this.dolphinPodHeading) * podSpd * dt;
      this.dolphinPodCenter.z += Math.cos(this.dolphinPodHeading) * podSpd * dt;
      const podTargetY = Math.max(fbmHeight(this.dolphinPodCenter.x, this.dolphinPodCenter.z) + 5.8, subPos.y + 1.8);
      this.dolphinPodCenter.y = THREE.MathUtils.lerp(this.dolphinPodCenter.y, podTargetY, expLerp(1.6));

      const cosP = Math.cos(this.dolphinPodHeading);
      const sinP = Math.sin(this.dolphinPodHeading);
      let d0 = 0;
      let d1 = 0;
      const camPos = camera.position;

      for (const d of this.dolphins) {
        const ox = d.offset.x * cosP + d.offset.z * sinP;
        const oz = -d.offset.x * sinP + d.offset.z * cosP;
        const leapY = Math.sin(elapsed * d.leapFreq + d.phase) * 2.15;
        this.tmpTarget.set(this.dolphinPodCenter.x + ox, this.dolphinPodCenter.y + d.offset.y + leapY, this.dolphinPodCenter.z + oz);

        // Playfully peel gently around BATHYS if passing very close
        const dSubX = d.pos.x - subPos.x;
        const dSubZ = d.pos.z - subPos.z;
        const dSub = Math.hypot(dSubX, dSubZ);
        if (dSub < 8.5 && dSub > 0.1) {
          const push = (8.5 - dSub) * 0.8;
          this.tmpTarget.x += (dSubX / dSub) * push;
          this.tmpTarget.z += (dSubZ / dSub) * push;
        }

        const toX = this.tmpTarget.x - d.pos.x;
        const toY = this.tmpTarget.y - d.pos.y;
        const toZ = this.tmpTarget.z - d.pos.z;
        const hDist = Math.hypot(toX, toZ);
        const desYaw = hDist > 0.35 ? Math.atan2(toX, toZ) : this.dolphinPodHeading;
        const desPitch = THREE.MathUtils.clamp(-Math.atan2(toY, Math.max(1.5, hDist)), -0.38, 0.38);

        let yErr = desYaw - d.yaw;
        while (yErr > Math.PI) yErr -= Math.PI * 2;
        while (yErr < -Math.PI) yErr += Math.PI * 2;
        d.yaw += yErr * expLerp(2.4);
        d.pitch = THREE.MathUtils.lerp(d.pitch, desPitch, expLerp(2.8));
        d.roll = THREE.MathUtils.lerp(d.roll, THREE.MathUtils.clamp(-yErr * 0.55, -0.45, 0.45), expLerp(3.2));

        const moveSpd = podSpd * (1.0 + Math.min(0.55, hDist * 0.08));
        d.pos.x += Math.sin(d.yaw) * Math.cos(d.pitch) * moveSpd * dt;
        d.pos.y += -Math.sin(d.pitch) * moveSpd * dt;
        d.pos.z += Math.cos(d.yaw) * Math.cos(d.pitch) * moveSpd * dt;

        const minY = fbmHeight(d.pos.x, d.pos.z) + 2.4;
        if (d.pos.y < minY) d.pos.y = THREE.MathUtils.lerp(d.pos.y, minY, expLerp(4.0));

        const camDist = d.pos.distanceTo(camPos);
        if (camDist > 82) continue;
        this.tmpEuler.set(d.pitch, d.yaw, d.roll, 'YXZ');
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(d.scale);
        this.tmpMat.compose(d.pos, this.tmpQuat, this.tmpScale);

        if (camDist < 34) {
          this.dolphinPool.lod0Mesh.setMatrixAt(d0, this.tmpMat);
          this.dolphinPool.lod0PhaseAttr.setX(d0, d.phase);
          this.dolphinPool.lod0SpeedAttr.setX(d0, d.swimSpeed);
          d0++;
        } else {
          this.dolphinPool.lod1Mesh.setMatrixAt(d1, this.tmpMat);
          this.dolphinPool.lod1PhaseAttr.setX(d1, d.phase);
          this.dolphinPool.lod1SpeedAttr.setX(d1, d.swimSpeed);
          d1++;
        }
      }
      this.dolphinPool.lod0Mesh.count = d0;
      this.dolphinPool.lod1Mesh.count = d1;
      this.dolphinPool.lod0Mesh.instanceMatrix.needsUpdate = true;
      this.dolphinPool.lod1Mesh.instanceMatrix.needsUpdate = true;
      this.dolphinPool.lod0PhaseAttr.needsUpdate = true;
      this.dolphinPool.lod0SpeedAttr.needsUpdate = true;
      this.dolphinPool.lod1PhaseAttr.needsUpdate = true;
      this.dolphinPool.lod1SpeedAttr.needsUpdate = true;
    }

    // 5. Giant Deep-Sea Octopuses (Hero Titanic Kraken + Streaming Deep Outcrop Octopus)
    for (const oct of this.octopuses) {
      if (oct.streaming) {
        const dist = Math.hypot(oct.pos.x - subPos.x, oct.pos.z - subPos.z);
        if (dist > 58) {
          const ang = subHeadingYaw + Math.sin(elapsed * 0.7) * 0.85;
          const nx = subPos.x + Math.sin(ang) * 40;
          const nz = subPos.z + Math.cos(ang) * 40;
          if (Math.hypot(nx - TITANIC_X, nz - TITANIC_Z) > 35 && Math.hypot(nx - ARTIFACT_X, nz - ARTIFACT_Z) > 12) {
            oct.pos.set(nx, fbmHeight(nx, nz) + 0.18, nz);
            oct.lod.position.copy(oct.pos);
            oct.lod.rotation.y = ang + Math.PI;
          }
        }
      }
      oct.lod.update(camera);
    }

    // 6. Stalking Bioluminescent Deep-Sea Anglerfish + 2 Pooled Dynamic Cyan Lure PointLights!
    if (this.anglerfish.length > 0) {
      for (let i = 0; i < this.anglerfish.length; i++) {
        const af = this.anglerfish[i];
        const dist = Math.hypot(af.pos.x - subPos.x, af.pos.z - subPos.z);
        if (dist > 56) {
          const ang = subHeadingYaw + (i - 1) * 0.78 + Math.sin(elapsed * 0.6 + i) * 0.35;
          const nx = subPos.x + Math.sin(ang) * (34 + i * 5);
          const nz = subPos.z + Math.cos(ang) * (34 + i * 5);
          const ny = fbmHeight(nx, nz) + 3.0;
          af.anchor.set(nx, ny, nz);
          af.pos.set(nx, ny, nz);
        }

        const t = elapsed * 0.26 * af.speed + af.phase;
        const tx = af.anchor.x + Math.sin(t) * 9.5;
        const tz = af.anchor.z + Math.cos(t * 0.82) * 8.5;
        const ty = Math.max(fbmHeight(tx, tz) + 2.4, af.anchor.y + Math.sin(elapsed * 0.55 + af.phase) * 1.15);

        const dx = tx - af.pos.x;
        const dz = tz - af.pos.z;
        const desYaw = Math.atan2(dx, dz);
        let yErr = desYaw - af.yaw;
        while (yErr > Math.PI) yErr -= Math.PI * 2;
        while (yErr < -Math.PI) yErr += Math.PI * 2;
        af.yaw += yErr * expLerp(1.6);

        af.pos.x = THREE.MathUtils.lerp(af.pos.x, tx, expLerp(0.9));
        af.pos.y = THREE.MathUtils.lerp(af.pos.y, ty, expLerp(1.2));
        af.pos.z = THREE.MathUtils.lerp(af.pos.z, tz, expLerp(0.9));

        af.lod.position.copy(af.pos);
        af.lod.rotation.set(Math.sin(elapsed * 0.7 + af.phase) * 0.08, af.yaw, Math.cos(elapsed * 0.5 + af.phase) * 0.06, 'YXZ');
        af.lod.update(camera);

        // Compute world position of the glowing bioluminescent esca lure tip ahead of jaws!
        const s = af.lod.scale.x;
        af.lureWorldPos.set(
          af.pos.x + Math.sin(af.yaw) * 0.78 * s,
          af.pos.y + 0.28 * s,
          af.pos.z + Math.cos(af.yaw) * 0.78 * s,
        );
      }

      // Attach the 2 pooled cyan PointLights to the 2 anglerfish closest to the submersible (zero GC!)
      let idx0 = -1;
      let idx1 = -1;
      let d0 = Infinity;
      let d1 = Infinity;
      for (let i = 0; i < this.anglerfish.length; i++) {
        const dSq = this.anglerfish[i].pos.distanceToSquared(subPos);
        if (dSq < d0) {
          d1 = d0;
          idx1 = idx0;
          d0 = dSq;
          idx0 = i;
        } else if (dSq < d1) {
          d1 = dSq;
          idx1 = i;
        }
      }
      if (idx0 >= 0 && this.anglerLights[0]) {
        const a0 = this.anglerfish[idx0];
        this.anglerLights[0].position.copy(a0.lureWorldPos);
        this.anglerLights[0].intensity = this.illumination * 9.0 * (0.78 + 0.22 * Math.sin(elapsed * 2.8 + a0.phase));
      }
      if (idx1 >= 0 && this.anglerLights[1]) {
        const a1 = this.anglerfish[idx1];
        this.anglerLights[1].position.copy(a1.lureWorldPos);
        this.anglerLights[1].intensity = this.illumination * 9.0 * (0.78 + 0.22 * Math.sin(elapsed * 2.8 + a1.phase));
      }
    }

    // 7. Pulsing Bioluminescent Abyssal Jellyfish Clusters (Streaming Around Submersible!)
    if (this.jellyfishPool && this.jellyfishAgents.length > 0) {
      for (let c = 0; c < this.jellyClusterCenters.length; c++) {
        const ctr = this.jellyClusterCenters[c];
        if (Math.hypot(ctr.x - subPos.x, ctr.z - subPos.z) > 54) {
          const ang = subHeadingYaw + (c - 1) * 0.92;
          const nx = subPos.x + Math.sin(ang) * (32 + c * 6);
          const nz = subPos.z + Math.cos(ang) * (32 + c * 6);
          ctr.set(nx, fbmHeight(nx, nz) + 5.8, nz);
        }
        ctr.x += Math.sin(elapsed * 0.14 + c * 2.1) * 0.35 * dt;
        ctr.z += Math.cos(elapsed * 0.12 + c * 1.7) * 0.35 * dt;
      }

      const pool = this.jellyfishPool;
      let j0 = 0;
      let j1 = 0;
      const camPos = camera.position;

      for (const jf of this.jellyfishAgents) {
        const ctr = this.jellyClusterCenters[jf.clusterIdx];
        const bobY = Math.sin(elapsed * 0.65 + jf.phase) * 1.35 + Math.cos(elapsed * 1.95 + jf.phase) * 0.14;
        jf.pos.set(
          ctr.x + jf.baseOffset.x + Math.sin(elapsed * 0.32 + jf.phase) * 0.75,
          Math.max(fbmHeight(ctr.x, ctr.z) + 2.8, ctr.y + jf.baseOffset.y + bobY),
          ctr.z + jf.baseOffset.z + Math.cos(elapsed * 0.28 + jf.phase) * 0.75,
        );

        const camDist = jf.pos.distanceTo(camPos);
        if (camDist > 72) continue;

        this.tmpEuler.set(Math.sin(elapsed * 0.4 + jf.phase) * 0.14, jf.phase * 0.4 + elapsed * 0.12, Math.cos(elapsed * 0.35 + jf.phase) * 0.14, 'YXZ');
        this.tmpQuat.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(jf.scale);
        this.tmpMat.compose(jf.pos, this.tmpQuat, this.tmpScale);

        if (camDist < 28) {
          for (let p = 0; p < pool.lod0Meshes.length; p++) {
            pool.lod0Meshes[p].setMatrixAt(j0, this.tmpMat);
            pool.lod0PhaseAttrs[p].setX(j0, jf.phase);
          }
          j0++;
        } else {
          for (let p = 0; p < pool.lod1Meshes.length; p++) {
            pool.lod1Meshes[p].setMatrixAt(j1, this.tmpMat);
            pool.lod1PhaseAttrs[p].setX(j1, jf.phase);
          }
          j1++;
        }
      }
      for (let p = 0; p < pool.lod0Meshes.length; p++) {
        pool.lod0Meshes[p].count = j0;
        pool.lod0Meshes[p].instanceMatrix.needsUpdate = true;
        pool.lod0PhaseAttrs[p].needsUpdate = true;
      }
      for (let p = 0; p < pool.lod1Meshes.length; p++) {
        pool.lod1Meshes[p].count = j1;
        pool.lod1Meshes[p].instanceMatrix.needsUpdate = true;
        pool.lod1PhaseAttrs[p].needsUpdate = true;
      }
    }

    // 8. Active Deep-Sea Human Divers + Sweeping Flashlights + Rising Scuba Regulator Bubbles!
    if (this.divers.length > 0) {
      for (const d of this.divers) {
        const hoverY = Math.sin(elapsed * 0.95 + d.phase) * 0.28;
        const driftX = Math.cos(elapsed * 0.42 + d.phase) * 0.24;
        const driftZ = Math.sin(elapsed * 0.38 + d.phase * 1.4) * 0.22;
        d.group.position.set(d.basePos.x + driftX, d.basePos.y + hoverY, d.basePos.z + driftZ);

        const panYaw = Math.sin(elapsed * d.panRate + d.phase) * d.panAmp;
        const scanPitch = Math.cos(elapsed * d.panRate * 0.72 + d.phase) * 0.10;
        const rollSway = Math.sin(elapsed * 0.68 + d.phase) * 0.08;
        d.group.rotation.set(d.basePitch + scanPitch, d.baseYaw + panYaw, rollSway, 'YXZ');
        d.lod.update(camera);
      }

      // Animate rising scuba regulator exhaust bubbles from all 3 divers' helmets!
      if (this.diverBubbleGeo && this.diverBubblePos && this.diverBubbleLife) {
        const n = this.diverBubbleLife.length;
        const posAttr = this.diverBubbleGeo.attributes.position as THREE.BufferAttribute;
        const lifeAttr = this.diverBubbleGeo.attributes.aLife as THREE.BufferAttribute;
        for (let i = 0; i < n; i++) {
          let life = this.diverBubbleLife[i] + dt * (0.24 + (i % 5) * 0.035);
          if (life >= 1.0) {
            life -= 1.0;
            const d = this.divers[i % this.divers.length];
            const sy = Math.sin(d.group.rotation.y);
            const cy = Math.cos(d.group.rotation.y);
            // Emit directly from diver helmet regulator (+0.62 forward, +0.34 up)
            this.diverBubblePos[i * 3] = d.group.position.x + sy * 0.65 + (Math.random() - 0.5) * 0.14;
            this.diverBubblePos[i * 3 + 1] = d.group.position.y + 0.38;
            this.diverBubblePos[i * 3 + 2] = d.group.position.z + cy * 0.65 + (Math.random() - 0.5) * 0.14;
          } else {
            this.diverBubblePos[i * 3] += Math.sin(elapsed * 2.5 + i) * 0.22 * dt;
            this.diverBubblePos[i * 3 + 1] += (1.15 + (i % 4) * 0.22) * dt;
            this.diverBubblePos[i * 3 + 2] += Math.cos(elapsed * 2.2 + i) * 0.22 * dt;
          }
          this.diverBubbleLife[i] = life;
        }
        posAttr.needsUpdate = true;
        lifeAttr.needsUpdate = true;
      }
    }

    // 9. Update Shipwreck, RMS Titanic, & Artifact Site LODs
    if (this.wreckLod) this.wreckLod.update(camera);
    if (this.titanicLod) this.titanicLod.update(camera);
    if (this.artifactLod) this.artifactLod.update(camera);
  }
}
