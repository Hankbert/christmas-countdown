import {
  CANDLE_COUNT,
  COPY,
  TARGET_MS,
  TARGET_WALL,
  TIME_ZONE,
  pad,
  pathCaption,
  plural,
  sceneFor,
} from "./time.js";
import { verseFor } from "./verses.js";
import { fetchThorndaleWeather, formatWeather } from "./weather.js";
import { startBackground } from "./background.js";

const COOL = {
  "sky-top": [88, 104, 150],
  "sky-mid": [118, 138, 176],
  "sky-bottom": [156, 172, 196],
  ink: [248, 249, 252],
  muted: [220, 226, 234],
  gold: [226, 218, 200],
  flame: [236, 228, 214],
  "ball-hi": [96, 122, 162],
  "ball-lo": [70, 86, 118],
  glow: [168, 190, 214],
  moon: [244, 246, 252],
  panel: [96, 104, 132],
};

const WARM = {
  "sky-top": [176, 96, 100],
  "sky-mid": [226, 124, 86],
  "sky-bottom": [255, 196, 120],
  ink: [255, 252, 248],
  muted: [255, 228, 204],
  gold: [255, 214, 140],
  flame: [255, 186, 96],
  "ball-hi": [210, 96, 92],
  "ball-lo": [146, 64, 70],
  glow: [255, 184, 104],
  moon: [255, 226, 180],
  panel: [168, 92, 98],
};

const OFF = {
  "sky-top": [188, 104, 92],
  "sky-mid": [232, 136, 92],
  "sky-bottom": [255, 208, 136],
  ink: [255, 252, 248],
  muted: [255, 232, 210],
  gold: [255, 226, 168],
  flame: [255, 204, 120],
  "ball-hi": [220, 112, 92],
  "ball-lo": [156, 74, 70],
  glow: [255, 198, 124],
  moon: [255, 232, 190],
  panel: [184, 104, 98],
};

const root = document.documentElement;
const body = document.body;
const headline = document.querySelector("#headline");
const subhead = document.querySelector("#subhead");
const when = document.querySelector("#when");
const digits = document.querySelector("#digits");
const summary = document.querySelector("#summary");
const candles = document.querySelector("#candles");
const door = document.querySelector("#door");
const pathCaptionEl = document.querySelector("#path-caption");
const backgroundSlot = document.querySelector("#background-slot");
const weatherLayer = document.querySelector("#weather");
const weatherChip = document.querySelector("#weather-chip");
const verseText = document.querySelector("#verse-text");
const verseRef = document.querySelector("#verse-ref");
const verseWhy = document.querySelector("#verse-why");

const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const numberEls = {
  days: document.querySelector("#num-days"),
  hours: document.querySelector("#num-hours"),
  minutes: document.querySelector("#num-minutes"),
  seconds: document.querySelector("#num-seconds"),
};
const labelEls = {
  days: document.querySelector("#label-days"),
  hours: document.querySelector("#label-hours"),
  minutes: document.querySelector("#label-minutes"),
  seconds: document.querySelector("#label-seconds"),
};

let lastLit = -1;
let lastDoor = "";
let lastVerseKey = "";
let lastSummaryKey = "";
let lastTone = "";
let weatherState = null;
let background = { sync() {}, stop() {} };

function mix(from, to, t) {
  return from.map((value, index) => Math.round(value + (to[index] - value) * t));
}

function applyPalette(warmth, phase) {
  const target = phase === "off" ? OFF : WARM;
  const t = phase === "off" ? 1 : warmth;
  for (const key of Object.keys(COOL)) {
    root.style.setProperty(`--${key}`, mix(COOL[key], target[key], t).join(" "));
  }
  root.style.setProperty("--warmth", warmth.toFixed(3));
  const moonDrop = phase === "off" ? 72 : 60;
  root.style.setProperty("--moon-y", `${16 + t * moonDrop}%`);
  root.style.setProperty("--star", Math.max(0.08, 0.82 - t * 0.7).toFixed(3));
}

function paintDigits(scene) {
  const values = {
    days: scene.done ? 0 : scene.days,
    hours: scene.done ? 0 : scene.hours,
    minutes: scene.done ? 0 : scene.minutes,
    seconds: scene.done ? 0 : scene.seconds,
  };
  for (const key of Object.keys(values)) {
    const text = key === "days" ? String(values[key]) : pad(values[key]);
    if (numberEls[key].textContent !== text) numberEls[key].textContent = text;
    numberEls[key].dataset.digits = String(Math.max(2, text.length));
    const label = plural(values[key], key === "days" ? "day" : key.replace(/s$/, ""));
    if (labelEls[key].textContent !== label) labelEls[key].textContent = label;
  }
  digits.hidden = scene.done;
}

function paintCandles(lit) {
  if (lit === lastLit) return;
  lastLit = lit;
  [...candles.children].forEach((candle, index) => {
    candle.classList.toggle("lit", index < lit);
  });
}

function paintDoor(state) {
  if (state === lastDoor) return;
  lastDoor = state;
  door.dataset.state = state;
}

function paintVerse(parts) {
  const key = `${parts.month}-${parts.day}`;
  if (key === lastVerseKey) return;
  lastVerseKey = key;
  const verse = verseFor(parts.month, parts.day);
  verseText.textContent = verse.text;
  verseRef.textContent = verse.reference;
  verseWhy.textContent = verse.why;
}

function paintSummary(scene) {
  const key = scene.done ? "off" : `${scene.days}:${scene.hours}:${scene.minutes}`;
  if (key === lastSummaryKey) return;
  lastSummaryKey = key;
  summary.textContent = scene.done
    ? "You're off. Christmas vacation has started."
    : `${scene.days} ${plural(scene.days, "day")}, ${scene.hours} ${plural(scene.hours, "hour")}, and ${scene.minutes} ${plural(scene.minutes, "minute")} until December 17 at 4:30 p.m. Eastern.`;
}

function paintCopy(scene) {
  if (scene.tone === lastTone && headline.textContent === COPY[scene.tone].headline) return;
  lastTone = scene.tone;
  const copy = COPY[scene.tone];
  headline.textContent = copy.headline;
  subhead.textContent = copy.sub;
  pathCaptionEl.textContent = pathCaption(scene.phase);
}

function setToneClass(tone, phase) {
  for (const name of ["far", "long", "closing", "close", "festive", "off"]) {
    body.classList.remove(`tone-${name}`);
  }
  body.classList.toggle("is-festive", phase === "festive");
  body.classList.toggle("is-off", phase === "off");
  body.classList.add(`tone-${tone}`);
}

function motionOk() {
  return !motionQuery.matches;
}

function spawnBits(className, count, setup) {
  for (let i = 0; i < count; i += 1) {
    const bit = document.createElement("span");
    bit.className = className;
    setup(bit, i);
    weatherLayer.appendChild(bit);
  }
}

let weatherSignature = "";

function paintWeatherLayer() {
  const phase = root.dataset.phase || "";
  const signature = `${weatherState?.kind || "none"}|${motionOk() ? "move" : "still"}|${phase}|${window.innerWidth < 700 ? "narrow" : "wide"}`;
  if (signature === weatherSignature) return;
  weatherSignature = signature;
  weatherLayer.querySelectorAll(".flake, .drop, .mote").forEach((node) => node.remove());
  if (!motionOk()) return;
  if (weatherState?.kind === "snow") {
    const count = window.innerWidth < 700 ? 26 : 46;
    spawnBits("flake", count, (flake) => {
      const size = 2 + Math.random() * 3.2;
      flake.style.left = `${Math.random() * 100}%`;
      flake.style.width = `${size}px`;
      flake.style.height = `${size}px`;
      flake.style.opacity = String(0.35 + Math.random() * 0.55);
      flake.style.animationDuration = `${7 + Math.random() * 9}s`;
      flake.style.animationDelay = `${-Math.random() * 12}s`;
    });
  } else if (weatherState?.kind === "rain") {
    const count = window.innerWidth < 700 ? 28 : 50;
    spawnBits("drop", count, (drop) => {
      drop.style.left = `${Math.random() * 100}%`;
      drop.style.animationDuration = `${0.7 + Math.random() * 0.7}s`;
      drop.style.animationDelay = `${-Math.random() * 1.4}s`;
    });
  }
  if (phase === "off") {
    spawnBits("mote", 18, (mote) => {
      const size = 3 + Math.random() * 4;
      mote.style.left = `${Math.random() * 100}%`;
      mote.style.width = `${size}px`;
      mote.style.height = `${size}px`;
      mote.style.animationDuration = `${6 + Math.random() * 8}s`;
      mote.style.animationDelay = `${-Math.random() * 8}s`;
    });
  }
}

function paint(nowMs) {
  const scene = sceneFor(nowMs);
  root.dataset.phase = scene.phase;
  root.dataset.tone = scene.tone;
  root.dataset.warmth = scene.warmth.toFixed(3);
  root.dataset.lit = String(scene.lit);
  root.dataset.door = scene.door;
  root.dataset.target = new Date(TARGET_MS).toISOString();
  root.dataset.remaining = String(Math.max(0, scene.remainingMs));
  applyPalette(scene.warmth, scene.phase);
  setToneClass(scene.tone, scene.phase);
  paintCopy(scene);
  paintDigits(scene);
  paintCandles(scene.lit);
  paintDoor(scene.door);
  paintVerse(scene.parts);
  paintSummary(scene);
  if (scene.done) {
    document.title = "You're off · Christmas vacation";
  } else {
    document.title = `${scene.days}d ${pad(scene.hours)}h ${pad(scene.minutes)}m ${pad(scene.seconds)}s · Christmas vacation`;
  }
  paintWeatherLayer();
  background.sync(scene);
}

function renderWhen() {
  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    weekday: "long",
  }).format(new Date(TARGET_MS));
  const month = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    month: "long",
  }).format(new Date(TARGET_MS));
  document.querySelector("#when-date").textContent = `${weekday}, ${month} ${TARGET_WALL.day}, ${TARGET_WALL.year}`;
  document.querySelector("#when-clock").textContent = "4:30 p.m. Eastern";
}

function buildCandles() {
  for (let i = 0; i < CANDLE_COUNT; i += 1) {
    const candle = document.createElement("span");
    candle.className = "candle";
    candles.appendChild(candle);
  }
}

async function loadWeather() {
  try {
    weatherState = await fetchThorndaleWeather();
    weatherLayer.className = `weather ${weatherState.kind}`;
    weatherChip.hidden = false;
    weatherChip.textContent = formatWeather(weatherState);
    root.dataset.weather = weatherState.kind;
  } catch {
    weatherState = null;
    weatherLayer.className = "weather";
    weatherChip.hidden = true;
    weatherChip.textContent = "";
    root.dataset.weather = "unavailable";
  } finally {
    weatherSignature = "";
    paintWeatherLayer();
  }
}

function startClock() {
  const tick = () => {
    paint(Date.now());
    const delay = 1000 - (Date.now() % 1000) + 30;
    window.setTimeout(tick, delay);
  };
  tick();
}

function bootBackground() {
  startBackground(backgroundSlot).then((handle) => {
    background = handle;
    handle.sync(sceneFor(Date.now()));
  });
}

buildCandles();
renderWhen();
startClock();
loadWeather();
bootBackground();
motionQuery.addEventListener("change", () => {
  weatherSignature = "";
  paintWeatherLayer();
  bootBackground();
});
window.addEventListener("resize", () => {
  weatherSignature = "";
  paintWeatherLayer();
});

root.dataset.weather = "loading";
