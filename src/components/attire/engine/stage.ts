// The fitting-room stage: renderer, cinematic light, the room for each experience, figures on a
// turntable, a camera that flies to whatever you're changing, the twirl, and photo capture.
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Formation, Gown, Person, Suit } from "@/lib/attire/model";
import { Body, buildFigure, type Pose } from "./body";
import { disposeTree, grid, lerp, rng, smooth, v3, type V3 } from "./geo";
import { buildGown, hemHeight, waistSeam, type Anchors } from "./gown";
import { fabric, metalMaterial } from "./materials";
import { buildSuit } from "./suit";

export type SetKey = "atelier" | "tailor" | "lineup";
export type Look = { type: "gown"; gown: Gown; bridal: boolean } | { type: "suit"; suit: Suit };
export type FigureSpec = { id: string; person: Person; look: Look; pose: Pose; honor?: boolean };
export type Focus = "full" | "top" | "face" | "waist" | "skirt" | "train" | "back" | "shoes" | "lapel" | "group";
export type ScreenPoint = { x: number; y: number; visible: boolean };

type Built = { id: string; key: string; root: THREE.Group; dress: THREE.Group; anchors: Anchors; spec: FigureSpec; yaw: number; yawVel: number; homeYaw: number; slot: V3 };

const FOCUS: Record<Focus, { y: number; dist: number; az: number; el: number }> = {
  full: { y: 0.92, dist: 3.7, az: 0.32, el: 0.08 },
  top: { y: 1.27, dist: 2.15, az: 0.2, el: 0.04 },
  face: { y: 1.55, dist: 1.1, az: 0.15, el: 0.02 },
  waist: { y: 1.05, dist: 1.6, az: 0.45, el: 0.05 },
  skirt: { y: 0.55, dist: 2.9, az: 0.6, el: 0.12 },
  train: { y: 0.4, dist: 3.9, az: 2.3, el: 0.28 },
  back: { y: 1.15, dist: 1.9, az: Math.PI - 0.2, el: 0.05 },
  shoes: { y: 0.25, dist: 1.6, az: 0.5, el: 0.12 },
  lapel: { y: 1.25, dist: 1.65, az: 0.35, el: 0.03 },
  group: { y: 0.95, dist: 6.2, az: 0.12, el: 0.1 },
};

/** Light rigs per room. Every room has a warm key, a cool rim and soft bounce, like a fitting under good light. */
const ROOM = {
  atelier: { bg: "#E2D5C8", fog: "#E2D5C8", exposure: 0.9, key: "#FFF1E0", rim: "#DCE6FF", bloom: 0.12 },
  tailor: { bg: "#1F2620", fog: "#1F2620", exposure: 1.0, key: "#FFE2B8", rim: "#B8D4FF", bloom: 0.2 },
  lineup: { bg: "#E8E4DE", fog: "#E8E4DE", exposure: 0.9, key: "#FFF5EA", rim: "#E4ECFF", bloom: 0.1 },
} as const;

export type StageEvents = { onOrbit?: (active: boolean) => void; onPickBolt?: (hex: string) => void };

export class AttireStage {
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloom: UnrealBloomPass | null = null;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private envTex: THREE.Texture;
  private room = new THREE.Group();
  private figures: Built[] = [];
  private selected: number | null = null;
  private ring: THREE.Mesh;
  private frame = 0;
  private ro: ResizeObserver;
  private reduced: boolean;
  private fly: { from: V3; to: V3; tFrom: V3; tTo: V3; start: number; dur: number } | null = null;
  private twirling: { i: number; start: number; dur: number } | null = null;
  private dust: THREE.Points | null = null;
  private bolts: { mesh: THREE.Object3D; hex: string }[] = [];
  private formation: Formation = "row";
  private backdrop: THREE.Mesh | null = null;
  private keyLight: THREE.SpotLight;
  private focusKey: Focus = "full";
  private heroIndex = 0;
  private settle: { i: number; start: number } | null = null;
  private lowPower: boolean;
  onProject: ((i: number, pts: Record<string, ScreenPoint>) => void) | null = null;

  constructor(private host: HTMLElement, readonly set: SetKey, private events: StageEvents = {}) {
    this.reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.lowPower = (navigator.hardwareConcurrency ?? 8) <= 4;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.lowPower ? 1.5 : 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = ROOM[set].exposure;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = "block";
    this.renderer.domElement.style.touchAction = "none";
    host.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 0.55;
    this.controls.maxDistance = set === "lineup" ? 11 : 6.5;
    this.controls.maxPolarAngle = Math.PI * 0.52;
    this.controls.enablePan = false;
    this.controls.rotateSpeed = 0.7;
    this.controls.addEventListener("start", () => { this.fly = null; this.events.onOrbit?.(true); });
    this.controls.addEventListener("end", () => this.events.onOrbit?.(false));

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    pmrem.dispose();
    this.scene.environment = this.envTex;
    this.scene.environmentIntensity = set === "tailor" ? 0.25 : 0.32;
    this.scene.background = new THREE.Color(ROOM[set].bg);
    this.scene.fog = new THREE.Fog(ROOM[set].fog, set === "lineup" ? 12 : 7, set === "lineup" ? 26 : 16);

    // Light: warm key with soft shadows, cool rim from behind, low bounce.
    this.keyLight = new THREE.SpotLight(ROOM[set].key, set === "tailor" ? 26 : 16, 14, 0.62, 0.7, 1.6);
    this.keyLight.position.set(2.2, 4.2, 3.2);
    this.keyLight.target.position.set(0, 0.9, 0);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(this.lowPower ? 1024 : 2048, this.lowPower ? 1024 : 2048);
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.keyLight.shadow.radius = 6;
    this.scene.add(this.keyLight, this.keyLight.target);
    const rim = new THREE.DirectionalLight(ROOM[set].rim, set === "tailor" ? 1.4 : 0.9);
    rim.position.set(-2.5, 3, -3.5);
    this.scene.add(rim);
    const fill = new THREE.HemisphereLight("#fff6ee", set === "tailor" ? "#3a2a1c" : "#cdb8a6", set === "tailor" ? 0.25 : 0.35);
    this.scene.add(fill);

    // Selection ring under a figure's feet.
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.4, 64), new THREE.MeshBasicMaterial({ color: "#C9A24E", transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.006;
    this.ring.visible = false;
    this.scene.add(this.ring);

    this.scene.add(this.room);
    this.buildRoom();
    this.setupPost();

    if (process.env.NODE_ENV !== "production") (window as unknown as { __attire: unknown }).__attire = { THREE, stage: this };
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.jump("full");
    this.loop = this.loop.bind(this);
    this.frame = requestAnimationFrame(this.loop);
  }

  static supported() {
    try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
  }

  private setupPost() {
    try {
      const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.lowPower ? 0 : 4 });
      this.composer = new EffectComposer(this.renderer, target);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), ROOM[this.set].bloom, 0.35, 1.4);
      this.composer.addPass(this.bloom);
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null; // plain rendering still looks right, just without glow
    }
  }

  // ---------- Rooms ----------

  private buildRoom() {
    const g = this.room;
    if (this.set === "atelier") this.atelier(g);
    else if (this.set === "tailor") this.tailor(g);
    else this.studio(g);
    // Dust in the light: tiny, slow, only where the key light falls.
    if (!this.reduced) {
      const r = rng(5), n = 90, pos = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { const t = r(); pos[i * 3] = 0.3 + t * 1.6 + (r() - 0.5) * 0.6; pos[i * 3 + 1] = 0.5 + t * 3; pos[i * 3 + 2] = 0.3 + t * 2.4 + (r() - 0.5) * 0.6; }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      this.dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: this.set === "tailor" ? "#ffd8a0" : "#ffffff", size: 0.005, transparent: true, opacity: 0.35, depthWrite: false }));
      g.add(this.dust);
    }
  }

  /** The bridal atelier: herringbone floor, a round pedestal, arched three-way mirror, sheer curtains, a chandelier. */
  private atelier(g: THREE.Group) {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ map: herringbone(), roughness: 0.45, color: "#e9dccd" }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.12;
    floor.receiveShadow = true;
    g.add(floor);
    // Pedestal with a brass edge.
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.0, 0.12, 96), new THREE.MeshPhysicalMaterial({ color: "#F4EEE6", roughness: 0.35, clearcoat: 0.6, map: marble() }));
    ped.position.y = -0.06;
    ped.receiveShadow = true;
    g.add(ped);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(0.975, 0.012, 12, 128), metalMaterial("#C9A24E", 0.3));
    edge.rotation.x = Math.PI / 2;
    edge.position.y = 0.0;
    g.add(edge);
    // Raise the floor below the pedestal so figures stand on top.
    g.position.y = 0;
    // Back wall with three tall arched windows, daylight pouring in.
    const wallMat = new THREE.MeshStandardMaterial({ color: "#E6D6C6", roughness: 0.92, side: THREE.BackSide });
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 4.8, 96, 1, true, Math.PI * 0.6, Math.PI * 0.8), wallMat);
    wall.position.set(0, 2.28, 0.4);
    wall.receiveShadow = true;
    g.add(wall);
    const archShape = (w: number, h: number) => {
      const s = new THREE.Shape();
      s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, Math.PI, 0, true); s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0);
      return s;
    };
    const frameMat = metalMaterial("#C9A24E", 0.35);
    const sky = new THREE.MeshBasicMaterial({ map: daylight(), toneMapped: true });
    const mullion = new THREE.MeshStandardMaterial({ color: "#F3EBE1", roughness: 0.6 });
    [-1, 0, 1].forEach((k) => {
      const ang = k * 0.42;
      const holder = new THREE.Group();
      holder.position.set(Math.sin(ang) * 5.0, 0, 0.4 - Math.cos(ang) * 5.0);
      holder.rotation.y = -ang;
      const glass = new THREE.Mesh(new THREE.ShapeGeometry(archShape(1.3, 3.1), 24), sky);
      glass.position.set(0, 0.25, 0.0);
      holder.add(glass);
      // Mullions: one vertical, three horizontal, and a fan in the arch.
      const bar = (w: number, h: number, x: number, y: number, rot = 0) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.04), mullion);
        m.position.set(x, y, 0.02);
        m.rotation.z = rot;
        holder.add(m);
      };
      bar(0.035, 2.75, 0, 0.25 + 1.375);
      for (const y of [0.95, 1.65, 2.35]) bar(1.3, 0.03, 0, y);
      for (const a of [-0.6, 0, 0.6]) bar(0.025, 0.62, Math.sin(a) * 0.32, 0.25 + 3.1 - 0.65 + Math.cos(a) * 0.32, -a);
      const frame = new THREE.Mesh(new THREE.ExtrudeGeometry((() => { const o = archShape(1.46, 3.2); o.holes.push(new THREE.Path(archShape(1.3, 3.1).getPoints(48).map((p) => new THREE.Vector2(p.x, p.y + 0.05)))); return o; })(), { depth: 0.08, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 32 }), frameMat);
      frame.position.set(0, 0.2, 0);
      holder.add(frame);
      g.add(holder);
      // Window light on the floor.
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 3.2), new THREE.MeshBasicMaterial({ color: "#fff4e0", transparent: true, opacity: 0.12, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(holder.position.x * 0.55, -0.115, holder.position.z * 0.55 + 0.6);
      pool.rotation.z = -ang;
      g.add(pool);
    });
    // Sheer curtains at the sides, softly folded.
    const curtainMat = new THREE.MeshPhysicalMaterial({ color: "#FFF8F1", transparent: true, opacity: 0.55, roughness: 0.7, sheen: 1, side: THREE.DoubleSide, depthWrite: false });
    for (const sd of [-1, 1]) {
      const c = grid(20, 60, (i, j) => {
        const x = sd * (2.3 + (j / 60) * 1.4), y = 4.4 - (i / 20) * 4.4;
        return v3(x, y, -2.6 + 0.08 * Math.sin(j * 0.9) + (x * sd - 2.3) * 0.5);
      });
      g.add(new THREE.Mesh(c, curtainMat));
    }
    // Chandelier: glowing drops and arms.
    const ch = new THREE.Group();
    ch.position.set(0, 3.55, 0);
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffe2b0").multiplyScalar(3) });
    const crystal = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transmission: 0.9, roughness: 0.05, ior: 1.8, thickness: 0.02 });
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), glow);
      bulb.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
      ch.add(bulb);
      for (let d = 0; d < 3; d++) {
        const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.018), crystal);
        drop.scale.y = 1.8;
        drop.position.set(Math.cos(a + 0.3) * 0.38, -0.08 - d * 0.07, Math.sin(a + 0.3) * 0.38);
        ch.add(drop);
      }
    }
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.012, 8, 64), frameMat);
    ringC.rotation.x = Math.PI / 2;
    ch.add(ringC);
    const lamp = new THREE.PointLight("#ffd9a0", 1.2, 6, 1.8);
    ch.add(lamp);
    g.add(ch);
  }

  /** The tailor: dark wood, green panels, shelves of cloth bolts you can tap to try on, warm pendants. */
  private tailor(g: THREE.Group) {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshStandardMaterial({ map: planks(), roughness: 0.55, color: "#8a6a50" }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    g.add(floor);
    const rug = new THREE.Mesh(new THREE.CircleGeometry(1.1, 64), fabric("wool", "#5A2C2A"));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = 0.004;
    rug.receiveShadow = true;
    g.add(rug);
    const wallMat = new THREE.MeshStandardMaterial({ color: "#26392E", roughness: 0.75 });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 5), wallMat);
    back.position.set(0, 2.5, -2.6);
    back.receiveShadow = true;
    g.add(back);
    // Panel moldings.
    const mold = new THREE.MeshStandardMaterial({ color: "#2F463A", roughness: 0.6 });
    for (let k = -3; k <= 3; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.0, 0.03), mold);
      p.position.set(k * 1.75, 0.6, -2.58);
      g.add(p);
    }
    // Shelves of bolts: every color is a real choice.
    const wood = new THREE.MeshStandardMaterial({ color: "#5B3B26", roughness: 0.5 });
    const colors = ["#16171A", "#1A2238", "#22325A", "#3A3D42", "#7D8085", "#B49470", "#EFE8D8", "#24402F", "#5A1F2A", "#8E9C82", "#5A3E2B", "#7189A3"];
    this.bolts = [];
    for (let shelf = 0; shelf < 3; shelf++) {
      const y = 1.35 + shelf * 0.55;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.04, 0.42), wood);
      plank.position.set(0, y, -2.38);
      plank.castShadow = true;
      g.add(plank);
      for (let k = 0; k < 8; k++) {
        const hex = colors[(shelf * 8 + k) % colors.length];
        const bolt = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.15, 0.38, 3, 0.035), fabric("wool", hex));
        bolt.geometry.translate(0, 0.075, 0);
        // Soften the box into a folded bolt.
        bolt.position.set(-1.45 + k * 0.415, y + 0.02, -2.36);
        bolt.castShadow = true;
        bolt.userData.bolt = hex;
        g.add(bolt);
        this.bolts.push({ mesh: bolt, hex });
      }
    }
    // Tall mirror at the side.
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.1), new THREE.MeshPhysicalMaterial({ color: "#cfd2d0", metalness: 1, roughness: 0.05 }));
    mirror.position.set(2.4, 1.15, -1.5);
    mirror.rotation.y = -0.6;
    g.add(mirror);
    const mf = new THREE.Mesh(new THREE.BoxGeometry(1.0, 2.2, 0.05), metalMaterial("#B8924A", 0.35));
    mf.position.copy(mirror.position).add(v3(0.015, 0, -0.03));
    mf.rotation.y = -0.6;
    g.add(mf);
    // Pendant lamps.
    for (const x of [-1.4, 0, 1.4]) {
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.2, 32, 1, true), new THREE.MeshStandardMaterial({ color: "#1d2a22", metalness: 0.6, roughness: 0.3, side: THREE.DoubleSide }));
      shade.position.set(x, 3.05, -1.4);
      g.add(shade);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffcf8a").multiplyScalar(4) }));
      bulb.position.set(x, 2.96, -1.4);
      g.add(bulb);
      const l = new THREE.PointLight("#ffc680", 2.2, 4, 2);
      l.position.copy(bulb.position);
      g.add(l);
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 1.5, 6), wood);
      cord.position.set(x, 3.9, -1.4);
      g.add(cord);
    }
  }

  /** Photo studio for the lineups: a curved paper sweep and two big softboxes. */
  private studio(g: THREE.Group) {
    // One seamless sweep: floor, a soft cove, and the wall rising behind.
    const prof: [number, number][] = [];
    const zc = -2.6, r = 2.2;
    for (let k = 0; k <= 6; k++) prof.push([0, 7 - (k / 6) * (7 - zc)]);
    for (let k = 1; k <= 20; k++) { const a = (k / 20) * Math.PI / 2; prof.push([r - Math.cos(a) * r, zc - Math.sin(a) * r]); }
    for (let k = 1; k <= 6; k++) prof.push([r + (k / 6) * 7, zc - r]);
    const sweepGeo = grid(prof.length - 1, 4, (i, j) => v3((j / 4 - 0.5) * 24, prof[i][0], prof[i][1]));
    const paper = new THREE.Mesh(sweepGeo, new THREE.MeshStandardMaterial({ color: "#E8E4DE", roughness: 0.95, side: THREE.DoubleSide }));
    paper.receiveShadow = true;
    this.backdrop = paper;
    g.add(paper);
    // Softboxes at the edges of frame.
    for (const sd of [-1, 1]) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.4, 0.12), new THREE.MeshStandardMaterial({ color: "#1b1b1d", roughness: 0.6 }));
      box.position.set(sd * 4.6, 2.1, 0.8);
      box.lookAt(0, 1, 0);
      g.add(box);
      const face = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.3), new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(2.2) }));
      face.position.copy(box.position).addScaledVector(v3(-sd, -0.3, -0.2).normalize(), -0.0);
      face.lookAt(0, 1, 0);
      face.translateZ(0.065);
      g.add(face);
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.4, 8), new THREE.MeshStandardMaterial({ color: "#222" }));
      stand.position.set(sd * 4.6, 0.7, 0.8);
      g.add(stand);
    }
  }

  setBackdrop(hex: string) {
    if (!this.backdrop) return;
    const c = new THREE.Color(hex).lerp(new THREE.Color("#F3EFEA"), 0.62);
    (this.backdrop.material as THREE.MeshStandardMaterial).color.copy(c);
    this.scene.background = c.clone();
    (this.scene.fog as THREE.Fog).color.copy(c);
  }

  // ---------- Figures ----------

  private slots(n: number): { pos: V3; yaw: number }[] {
    if (n === 1) return [{ pos: v3(0, 0, 0), yaw: 0 }];
    const gap = 0.78;
    return Array.from({ length: n }, (_, i) => {
      const c = i - (n - 1) / 2;
      switch (this.formation) {
        case "arc": { const a = c * 0.17; return { pos: v3(Math.sin(a) * 5.2, 0, 5.2 - Math.cos(a) * 5.2 - 0.0), yaw: -a * 0.9 }; }
        case "vee": return { pos: v3(c * gap, 0, -Math.abs(c) * 0.42), yaw: -c * 0.12 };
        case "pairs": { const pair = Math.floor(i / 2), m = Math.ceil(n / 2); const pc = pair - (m - 1) / 2; return { pos: v3(pc * 1.25 + (i % 2 ? 0.3 : -0.3), 0, (i % 2) * -0.12), yaw: (i % 2 ? -0.25 : 0.25) }; }
        default: return { pos: v3(c * gap, 0, 0), yaw: -c * 0.05 };
      }
    });
  }

  setFormation(f: Formation) {
    this.formation = f;
    const s = this.slots(this.figures.length);
    this.figures.forEach((b, i) => { b.slot = s[i].pos; b.homeYaw = s[i].yaw; });
  }

  /** Replace the people on stage. Only figures whose look changed are rebuilt. */
  setFigures(specs: FigureSpec[], opts: { animate?: boolean } = {}) {
    const keep = new Map(this.figures.map((b) => [b.id, b]));
    const slots = this.slots(specs.length);
    const next: Built[] = [];
    specs.forEach((spec, i) => {
      const key = JSON.stringify([spec.person, spec.look, spec.pose]);
      const old = keep.get(spec.id);
      if (old && old.key === key) {
        old.spec = spec; old.slot = slots[i].pos; old.homeYaw = slots[i].yaw;
        keep.delete(spec.id);
        next.push(old);
        return;
      }
      const built = this.build(spec, key);
      built.slot = slots[i].pos;
      built.homeYaw = slots[i].yaw;
      if (old) {
        built.root.position.copy(old.root.position);
        built.yaw = old.yaw;
        built.yawVel = old.yawVel;
        this.removeBuilt(old);
        keep.delete(spec.id);
        if (opts.animate !== false) this.settle = { i, start: performance.now() };
      } else {
        built.root.position.copy(slots[i].pos);
        built.yaw = slots[i].yaw;
      }
      this.scene.add(built.root);
      next.push(built);
    });
    keep.forEach((b) => this.removeBuilt(b));
    this.figures = next;
    if (this.selected != null && this.selected >= next.length) this.selected = null;
  }

  private build(spec: FigureSpec, key: string, twirl = 0, spin = 0): Built {
    const fig = buildFigure(spec.person, spec.pose, { legs: spec.look.type === "suit" || spec.look.gown.length !== "floor" || spec.look.gown.slit > 0 });
    const root = new THREE.Group();
    root.add(fig.group);
    const dressed = spec.look.type === "gown" ? buildGown(fig, spec.look.gown, { bridal: spec.look.bridal, twirl, spin }) : buildSuit(fig, spec.look.suit);
    root.add(dressed.group);
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true; });
    return { id: spec.id, key, root, dress: dressed.group, anchors: dressed.anchors, spec, yaw: 0, yawVel: 0, homeYaw: 0, slot: v3() };
  }

  private removeBuilt(b: Built) {
    this.scene.remove(b.root);
    disposeTree(b.root);
  }

  /** Rebuilds just the dress for a twirl frame. */
  private redress(b: Built, twirl: number, spin: number) {
    if (b.spec.look.type !== "gown") return;
    const fig = buildFigure(b.spec.person, b.spec.pose, { legs: b.spec.look.gown.length !== "floor" || b.spec.look.gown.slit > 0, torso: false });
    disposeTree(fig.group);
    const d = buildGown(fig, b.spec.look.gown, { bridal: b.spec.look.bridal, twirl, spin });
    b.root.remove(b.dress);
    disposeTree(b.dress);
    b.dress = d.group;
    b.root.add(d.group);
  }

  select(i: number | null) {
    this.selected = i;
  }
  setHero(i: number) { this.heroIndex = i; }

  /** Turntable: drag sideways on the figure to turn them. */
  spinBy(i: number, dx: number) {
    const b = this.figures[i];
    if (!b) return;
    b.yawVel = dx * 0.012;
    b.yaw += dx * 0.012;
  }
  faceFront(i: number) { const b = this.figures[i]; if (b) b.yawVel = 0; if (b) b.yaw = b.homeYaw; }

  twirl(i = 0) {
    if (this.twirling || this.reduced) return;
    this.twirling = { i, start: performance.now(), dur: 2200 };
  }

  pick(clientX: number, clientY: number): number | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let best: number | null = null, bestD = Infinity;
    this.figures.forEach((b, i) => {
      const hit = ray.intersectObject(b.root, true)[0];
      if (hit && hit.distance < bestD) { bestD = hit.distance; best = i; }
    });
    return best;
  }

  /** Tapping a bolt of cloth in the tailor's shop. */
  pickBolt(clientX: number, clientY: number): string | null {
    if (!this.bolts.length) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.bolts.map((b) => b.mesh), false);
    const hex = (hits[0]?.object.userData.bolt as string | undefined) ?? null;
    if (hex) {
      const m = hits[0].object;
      m.position.z += 0.06;
      setTimeout(() => { m.position.z -= 0.06; }, 260);
    }
    return hex;
  }

  /** World height under the pointer, on the plane through figure i facing the camera (for drag handles). */
  pointerY(clientX: number, clientY: number, i = 0): number | null {
    const b = this.figures[i];
    if (!b) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const n = this.camera.getWorldDirection(v3()).setY(0).normalize().negate();
    const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(n, b.root.position);
    const hit = ray.ray.intersectPlane(plane, v3());
    return hit ? hit.y : null;
  }
  /** Distance behind the figure on the floor under the pointer (for dragging the train). */
  pointerBehind(clientX: number, clientY: number, i = 0): number | null {
    const b = this.figures[i];
    if (!b) return null;
    const r = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = ray.ray.intersectPlane(new THREE.Plane(v3(0, 1, 0), 0), v3());
    if (!hit) return null;
    const local = hit.sub(b.root.position).applyAxisAngle(v3(0, 1, 0), -b.yaw);
    return -local.z;
  }

  // ---------- Drag handles ----------

  /** Waistline (0 high … 1 low) for the pointer's height on figure i. */
  dragWaist(clientX: number, clientY: number, i = 0): number | null {
    const b = this.figures[i], y = this.pointerY(clientX, clientY, i);
    if (!b || y == null) return null;
    const body = new Body(b.spec.person, b.spec.pose);
    // Search the seam curve: it is monotone in w, so a fine scan is plenty.
    let best = 0.5, bestD = Infinity;
    for (let k = 0; k <= 40; k++) { const w = k / 40, d = Math.abs(waistSeam(body, w) - y); if (d < bestD) { bestD = d; best = w; } }
    return best;
  }
  /** Train length (0 … 1) for the pointer's spot on the floor behind figure i. */
  dragTrain(clientX: number, clientY: number, i = 0): number | null {
    const b = this.figures[i], d = this.pointerBehind(clientX, clientY, i);
    if (!b || d == null || b.spec.look.type !== "gown") return null;
    const s = 1 + b.spec.person.height * 0.065, g = b.spec.look.gown;
    const per = 2.4 * s * 0.85;
    const base = -b.anchors.train.z - g.train * per;
    return Math.max(0, Math.min(1, (d - base) / per));
  }
  /** Nearest dress length for the pointer's height on figure i. */
  dragHem(clientX: number, clientY: number, i = 0): Gown["length"] | null {
    const b = this.figures[i], y = this.pointerY(clientX, clientY, i);
    if (!b || y == null) return null;
    const body = new Body(b.spec.person, b.spec.pose);
    const opts: Gown["length"][] = ["floor", "tea", "midi", "mini"];
    return opts.reduce((a, k) => (Math.abs(hemHeight(body, k) - y) < Math.abs(hemHeight(body, a) - y) ? k : a), "floor" as Gown["length"]);
  }
  setOrbitEnabled(on: boolean) { this.controls.enabled = on; }
  get count() { return this.figures.length; }

  // ---------- Camera ----------

  private viewFor(f: Focus, i: number) {
    const v = FOCUS[f];
    const b = this.figures[i];
    const base = b ? b.root.position.clone() : v3();
    const s = b ? 1 + b.spec.person.height * 0.065 : 1;
    const portrait = this.camera.aspect < 0.8;
    // Keep the figure inside the part of the screen the tray doesn't cover.
    const h = this.host.clientHeight || 1;
    const open = 1 - Math.min(this.inset.bottom, h * 0.6) / h;
    const dist = v.dist * (portrait && f !== "face" ? 1.25 : 1) * (f === "group" ? Math.max(1, this.figures.length / 4) : 1) / Math.pow(open, 0.85);
    const target = f === "group" ? v3(0, v.y, this.formation === "arc" ? 0.3 : -0.2) : base.clone().add(v3(0, v.y * s, 0));
    const az = v.az + (b && f !== "group" ? b.yaw : 0);
    const pos = target.clone().add(v3(Math.sin(az) * Math.cos(v.el) * dist, Math.sin(v.el) * dist, Math.cos(az) * Math.cos(v.el) * dist));
    return { pos, target };
  }

  focus(f: Focus, i = this.heroIndex, dur = 900) {
    this.focusKey = f;
    const v = this.viewFor(f, i);
    if (this.reduced) dur = 1;
    this.fly = { from: this.camera.position.clone(), to: v.pos, tFrom: this.controls.target.clone(), tTo: v.target, start: performance.now(), dur };
  }
  jump(f: Focus, i = this.heroIndex) {
    this.focusKey = f;
    const v = this.viewFor(f, i);
    this.camera.position.copy(v.pos);
    this.controls.target.copy(v.target);
  }
  get currentFocus() { return this.focusKey; }

  /** A cinematic sweep: low and wide, around, ending face to face. Resolves when done. */
  reveal(): Promise<void> {
    return new Promise((res) => {
      if (this.reduced) { this.focus("full"); res(); return; }
      const steps: [Focus, number][] = this.set === "lineup" ? [["group", 1500], ["full", 1600], ["group", 1600]] : [["skirt", 1200], ["back", 1500], ["full", 1500], ["face", 1300], ["full", 1200]];
      let k = 0;
      const next = () => {
        if (k >= steps.length) { res(); return; }
        const [f, d] = steps[k++];
        this.focus(f, this.set === "lineup" && f === "full" ? Math.floor(this.figures.length / 2) : this.heroIndex, d);
        if (f === "back" && this.set === "atelier") this.twirl(this.heroIndex);
        setTimeout(next, d);
      };
      next();
    });
  }

  // ---------- Output ----------

  snapshot(): string {
    this.render();
    return this.renderer.domElement.toDataURL("image/jpeg", 0.93);
  }

  private inset = { bottom: 0, right: 0 };
  private framed = false;
  setInsets(bottom: number, right: number) {
    if (Math.abs(bottom - this.inset.bottom) < 4 && Math.abs(right - this.inset.right) < 4) return;
    this.inset = { bottom, right };
    this.resize();
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = "100%";
    this.renderer.domElement.style.height = "100%";
    this.composer?.setSize(w, h);
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 40 : 32;
    const dy = Math.min(this.inset.bottom, h * 0.6) * 0.5;
    const dx = Math.min(this.inset.right, w * 0.5) * 0.5;
    if (dx || dy) this.camera.setViewOffset(w, h, dx, dy, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
    // Re-frame for the new shape of the screen.
    if (this.figures.length) this.focus(this.focusKey, this.heroIndex, this.framed ? 450 : 1);
    this.framed = true;
  }

  private project(v: V3): ScreenPoint {
    const p = v.clone().project(this.camera);
    const w = this.host.clientWidth, h = this.host.clientHeight;
    return { x: ((p.x + 1) / 2) * w, y: ((1 - p.y) / 2) * h, visible: p.z < 1 && p.z > -1 && Math.abs(p.x) < 1.02 && Math.abs(p.y) < 1.02 };
  }

  private render() {
    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  }

  private loop(now: number) {
    this.frame = requestAnimationFrame(this.loop);
    if (this.fly) {
      const t = Math.min(1, (now - this.fly.start) / this.fly.dur);
      const e = 1 - Math.pow(1 - t, 3);
      this.camera.position.lerpVectors(this.fly.from, this.fly.to, e);
      this.controls.target.lerpVectors(this.fly.tFrom, this.fly.tTo, e);
      if (t >= 1) this.fly = null;
    }
    // Figures: glide to their spot, turntable inertia, a breath of idle motion.
    this.figures.forEach((b, i) => {
      b.root.position.lerp(b.slot, 0.12);
      if (Math.abs(b.yawVel) > 0.0002) { b.yaw += b.yawVel; b.yawVel *= 0.92; }
      b.root.rotation.y = b.yaw;
      if (!this.reduced) {
        const ph = i * 1.7;
        b.root.children[0].position.y = Math.sin(now / 1400 + ph) * 0.0018;
        b.root.rotation.z = Math.sin(now / 2600 + ph) * 0.004;
      }
    });
    // The twirl: a full turn with the skirt flaring and settling.
    if (this.twirling) {
      const tw = this.twirling, b = this.figures[tw.i];
      const t = Math.min(1, (now - tw.start) / tw.dur);
      if (b) {
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const spin = e * Math.PI * 2;
        b.root.rotation.y = b.yaw + spin;
        const flare = Math.sin(Math.PI * t) ** 1.4;
        // Rebuild at about 30 fps; the lag reads as fabric following the body.
        if (!tw.start || now - (b as Built & { lastTw?: number }).lastTw! > 33 || t >= 1) {
          (b as Built & { lastTw?: number }).lastTw = now;
          this.redress(b, t >= 1 ? 0 : flare, spin);
        }
      }
      if (t >= 1) this.twirling = null;
    }
    // A small settle when a look changes.
    if (this.settle) {
      const t = (now - this.settle.start) / 520;
      const b = this.figures[this.settle.i];
      if (!b || t >= 1) { if (b) b.dress.scale.set(1, 1, 1); this.settle = null; }
      else { const k = Math.sin(t * Math.PI) * (1 - t); b.dress.scale.set(1 + 0.012 * k, 1 - 0.008 * k, 1 + 0.012 * k); }
    }
    if (this.dust) this.dust.rotation.y = now / 60000;
    const sel = this.selected != null ? this.figures[this.selected] : null;
    this.ring.visible = !!sel;
    if (sel) {
      this.ring.position.set(sel.root.position.x, 0.006, sel.root.position.z);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = 0.6 + 0.25 * Math.sin(now / 300);
    }
    this.controls.update();
    this.render();
    if (this.onProject) {
      const i = this.selected ?? this.heroIndex;
      const b = this.figures[i];
      if (b) {
        const pts: Record<string, ScreenPoint> = {};
        const m = b.root.matrixWorld;
        const cam = this.camera.position;
        for (const [k, p] of Object.entries(b.anchors)) {
          const w = p.clone().applyMatrix4(m);
          const sp = this.project(w);
          // Hide points on the far side of the figure.
          const core = v3(b.root.position.x, w.y, b.root.position.z);
          if (w.distanceTo(cam) > core.distanceTo(cam) + 0.03) sp.visible = false;
          pts[k] = sp;
        }
        this.onProject(i, pts);
      }
    }
  }

  dispose() {
    cancelAnimationFrame(this.frame);
    this.ro.disconnect();
    this.controls.dispose();
    this.figures.forEach((b) => this.removeBuilt(b));
    disposeTree(this.room);
    this.composer?.dispose();
    this.envTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

// ---------- Room textures ----------

function herringbone() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = rng(12);
  g.fillStyle = "#c9ab86";
  g.fillRect(0, 0, 512, 512);
  const w = 32, l = 128;
  for (let y = -l; y < 512 + l; y += w) {
    for (let x = -l; x < 512 + l; x += w * 2) {
      for (const flip of [0, 1]) {
        const v = 180 + Math.floor(r() * 40);
        g.save();
        g.translate(x + flip * w + ((y / w) % 2) * w, y);
        g.rotate(flip ? Math.PI / 4 : -Math.PI / 4);
        g.fillStyle = `rgb(${v},${Math.floor(v * 0.82)},${Math.floor(v * 0.62)})`;
        g.fillRect(0, 0, l, w - 2);
        g.restore();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 16);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Soft daylight through the windows: bright at the top, a hint of garden green at the bottom. */
function daylight() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 256;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#FFFDF8");
  gr.addColorStop(0.55, "#FBF4EA");
  gr.addColorStop(0.8, "#E9EBDD");
  gr.addColorStop(1, "#C9D2B8");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function marble() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = rng(4);
  g.fillStyle = "#f6f1ea";
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = "rgba(160,140,120,0.25)";
  for (let k = 0; k < 18; k++) {
    g.lineWidth = 0.5 + r() * 2;
    g.beginPath();
    let x = r() * 512, y = 0;
    g.moveTo(x, y);
    while (y < 512) { x += (r() - 0.5) * 40; y += 20 + r() * 30; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function planks() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d")!;
  const r = rng(8);
  for (let y = 0; y < 512; y += 32) {
    let x = -r() * 200;
    while (x < 512) {
      const len = 160 + r() * 200, v = 120 + Math.floor(r() * 50);
      g.fillStyle = `rgb(${v},${Math.floor(v * 0.72)},${Math.floor(v * 0.5)})`;
      g.fillRect(x, y, len - 2, 30);
      g.strokeStyle = "rgba(60,35,20,0.25)";
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x, y + 4 + k * 7 + r() * 3); g.lineTo(x + len, y + 4 + k * 7 + r() * 3); g.stroke(); }
      x += len;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 8);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export { lerp, smooth };
