// First WebGL layer for #background-slot. WebGLRenderer only.
// Today (about nine days out) is a quiet field. Closer days add snow and lights.
// December 17 is the fullest of that field. The tree group stays empty until a later pass.

const SNOW_MAX = 56;
const LIGHT_MAX = 14;

export function backgroundPlan(scene) {
  const fullest = scene.phase === "festive" || scene.phase === "off";
  if (fullest) {
    return { level: "festive", snow: SNOW_MAX, lights: LIGHT_MAX, tree: "reserved" };
  }
  if (scene.daysLeft <= 5) {
    return { level: "closer", snow: 34, lights: 7, tree: "reserved" };
  }
  return { level: "quiet", snow: 18, lights: 3, tree: "later" };
}

let generation = 0;
let current = null;

function inactive() {
  return {
    sync() {},
    stop() {},
  };
}

function retire(slot) {
  if (!slot) return;
  slot.querySelectorAll("canvas").forEach((canvas) => canvas.remove());
  slot.dataset.state = "off";
  delete slot.dataset.renderer;
  delete slot.dataset.level;
  delete slot.dataset.snow;
  delete slot.dataset.lights;
  delete slot.dataset.tree;
}

function prefersStill() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function readColor(THREE, variable, fallback) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  const parts = raw.split(/\s+/).map(Number);
  if (parts.length < 3 || parts.some((part) => !Number.isFinite(part))) {
    return new THREE.Color(fallback);
  }
  return new THREE.Color(parts[0] / 255, parts[1] / 255, parts[2] / 255);
}

function softTexture(THREE) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const context = canvas.getContext("2d");
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.45)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function scatter(count, spreadX, spreadY, nearZ, farZ) {
  const positions = new Float32Array(count * 3);
  const speeds = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spreadY;
    positions[i * 3 + 2] = nearZ - Math.random() * (nearZ - farZ);
    speeds[i] = 0.45 + Math.random() * 0.7;
  }
  return { positions, speeds };
}

function isWebGLContext(gl) {
  if (!gl) return false;
  if (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext) return true;
  return typeof WebGLRenderingContext !== "undefined" && gl instanceof WebGLRenderingContext;
}

function createLayer(THREE, slot) {
  const canvas = document.createElement("canvas");
  canvas.dataset.engine = "three-webgl";
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: false,
      powerPreference: "low-power",
    });
  } catch {
    return null;
  }
  const gl = renderer.getContext();
  if (!isWebGLContext(gl)) {
    renderer.dispose();
    return null;
  }

  renderer.setClearColor(0x000000, 0);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 40);
  camera.position.set(0, 0.2, 8);
  const scene = new THREE.Scene();
  const texture = softTexture(THREE);

  const snowField = scatter(SNOW_MAX, 16, 12, -1.5, -12);
  const snowBaseX = Float32Array.from({ length: SNOW_MAX }, (_, i) => snowField.positions[i * 3]);
  const snowGeometry = new THREE.BufferGeometry();
  snowGeometry.setAttribute("position", new THREE.BufferAttribute(snowField.positions, 3));
  snowGeometry.setDrawRange(0, 18);
  const snowMaterial = new THREE.PointsMaterial({
    size: 0.42,
    map: texture,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    color: readColor(THREE, "--moon", "#f4f6fc"),
  });
  const snow = new THREE.Points(snowGeometry, snowMaterial);
  snow.name = "snow";
  scene.add(snow);

  const lightField = scatter(LIGHT_MAX, 14, 9, -2, -9);
  const lightBaseY = Float32Array.from({ length: LIGHT_MAX }, (_, i) => lightField.positions[i * 3 + 1]);
  const lightGeometry = new THREE.BufferGeometry();
  lightGeometry.setAttribute("position", new THREE.BufferAttribute(lightField.positions, 3));
  lightGeometry.setDrawRange(0, 3);
  const lightMaterial = new THREE.PointsMaterial({
    size: 0.85,
    map: texture,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    color: readColor(THREE, "--gold", "#e2dac8"),
  });
  const lights = new THREE.Points(lightGeometry, lightMaterial);
  lights.name = "lights";
  scene.add(lights);

  // Reserved for a later pass. December 17 is where the tree belongs.
  const tree = new THREE.Group();
  tree.name = "tree";
  tree.visible = false;
  scene.add(tree);

  slot.appendChild(canvas);
  slot.dataset.state = "on";
  slot.dataset.renderer = "webgl";

  let stopped = false;
  let plan = backgroundPlan({ phase: "countdown", daysLeft: 24 });
  let lastColors = "";
  let then = performance.now();

  function resize() {
    const width = slot.clientWidth || window.innerWidth;
    const height = slot.clientHeight || window.innerHeight;
    if (width < 2 || height < 2) return;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function applyPlan(next) {
    plan = next;
    snowGeometry.setDrawRange(0, plan.snow);
    lightGeometry.setDrawRange(0, plan.lights);
    const quiet = plan.level === "quiet";
    const festive = plan.level === "festive";
    snowMaterial.opacity = quiet ? 0.4 : festive ? 0.62 : 0.5;
    snowMaterial.size = festive ? 0.55 : 0.42;
    lightMaterial.opacity = quiet ? 0.34 : festive ? 0.72 : 0.5;
    lightMaterial.size = quiet ? 0.8 : festive ? 1.15 : 0.95;
    slot.dataset.level = plan.level;
    slot.dataset.snow = String(plan.snow);
    slot.dataset.lights = String(plan.lights);
    slot.dataset.tree = plan.tree;
    slot.dataset.treeChildren = String(tree.children.length);
  }

  function paintColors() {
    const key = getComputedStyle(document.documentElement).getPropertyValue("--gold")
      + getComputedStyle(document.documentElement).getPropertyValue("--moon");
    if (key === lastColors) return;
    lastColors = key;
    snowMaterial.color.copy(readColor(THREE, "--moon", "#f4f6fc")).lerp(new THREE.Color("#ffffff"), 0.4);
    lightMaterial.color.copy(readColor(THREE, "--gold", "#e2dac8"));
  }

  function step(dt, now) {
    const snowPositions = snowField.positions;
    for (let i = 0; i < plan.snow; i += 1) {
      let y = snowPositions[i * 3 + 1] - snowField.speeds[i] * dt;
      if (y < -6.2) {
        y = 6.2;
        snowBaseX[i] = (Math.random() - 0.5) * 16;
      }
      snowPositions[i * 3 + 1] = y;
      snowPositions[i * 3] = snowBaseX[i] + Math.sin(now * 0.00035 + i) * 0.28;
    }
    snowGeometry.attributes.position.needsUpdate = true;

    const lightPositions = lightField.positions;
    for (let i = 0; i < plan.lights; i += 1) {
      lightPositions[i * 3 + 1] = lightBaseY[i] + Math.sin(now * 0.0004 + i * 1.7) * 0.22;
    }
    lightGeometry.attributes.position.needsUpdate = true;
  }

  const observer = new ResizeObserver(resize);
  observer.observe(slot);
  resize();
  applyPlan(plan);

  let frameId = 0;
  function frame(now) {
    if (stopped) return;
    frameId = window.requestAnimationFrame(frame);
    if (document.hidden) {
      then = now;
      return;
    }
    const dt = Math.min(0.05, (now - then) / 1000);
    then = now;
    step(dt, now);
    paintColors();
    renderer.render(scene, camera);
  }
  frameId = window.requestAnimationFrame(frame);

  function stop() {
    if (stopped) return;
    stopped = true;
    window.cancelAnimationFrame(frameId);
    observer.disconnect();
    snowGeometry.dispose();
    lightGeometry.dispose();
    snowMaterial.dispose();
    lightMaterial.dispose();
    texture.dispose();
    renderer.dispose();
    canvas.remove();
    if (current === handle) current = null;
    retire(slot);
  }

  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    stop();
  }, { once: true });

  const handle = {
    sync(nextScene) {
      if (stopped || !nextScene) return;
      applyPlan(backgroundPlan(nextScene));
    },
    stop,
  };
  return handle;
}

export async function startBackground(slot) {
  const generationId = ++generation;
  current?.stop();
  current = null;
  if (!slot || prefersStill()) {
    retire(slot);
    return inactive();
  }
  let THREE;
  try {
    THREE = await import("./vendor/three.module.js");
  } catch {
    if (generationId === generation) retire(slot);
    return inactive();
  }
  if (generationId !== generation || prefersStill()) {
    if (generationId === generation) retire(slot);
    return inactive();
  }
  const handle = createLayer(THREE, slot);
  if (!handle || generationId !== generation || prefersStill()) {
    handle?.stop();
    if (generationId === generation) retire(slot);
    return inactive();
  }
  current = handle;
  return handle;
}
