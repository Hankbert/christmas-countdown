// Countdown clock for December 17, 2026, 4:30 p.m. America/Toronto.
// December is Eastern Standard Time (UTC−5). The conversion below still asks
// the runtime for the zone offset so the instant stays correct if zone data changes.

export const TIME_ZONE = "America/Toronto";

export const TARGET_WALL = {
  year: 2026,
  month: 12,
  day: 17,
  hour: 16,
  minute: 30,
  second: 0,
};

export const CANDLE_COUNT = 17;

function digits(value) {
  const n = Number(String(value).replace(/[^\d]/g, ""));
  return Number.isFinite(n) ? n : NaN;
}

export function zonedParts(date, timeZone = TIME_ZONE) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const map = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  let hour = digits(map.hour);
  if (hour === 24) hour = 0;
  return {
    year: digits(map.year),
    month: digits(map.month),
    day: digits(map.day),
    hour,
    minute: digits(map.minute),
    second: digits(map.second),
  };
}

export function wallToUtcMs(wall, timeZone = TIME_ZONE) {
  const want = Date.UTC(wall.year, wall.month - 1, wall.day, wall.hour, wall.minute, wall.second || 0);
  let utc = want;
  for (let i = 0; i < 4; i += 1) {
    const parts = zonedParts(new Date(utc), timeZone);
    const got = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const diff = want - got;
    utc += diff;
    if (diff === 0) break;
  }
  return utc;
}

export const TARGET_MS = wallToUtcMs(TARGET_WALL);

export function calendarDaysBetween(from, to) {
  const start = Date.UTC(from.year, from.month - 1, from.day);
  const end = Date.UTC(to.year, to.month - 1, to.day);
  return Math.round((end - start) / 86400000);
}

export function breakdown(remainingMs) {
  if (remainingMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, done: true };
  }
  const total = Math.floor(remainingMs / 1000);
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: false,
  };
}

function warmthFor(daysLeft) {
  const capped = Math.min(Math.max(daysLeft, 0), 24);
  return (1 - capped / 24) ** 1.35;
}

function toneFor(daysLeft) {
  if (daysLeft >= 18) return "far";
  if (daysLeft >= 11) return "long";
  if (daysLeft >= 6) return "closing";
  return "close";
}

export function sceneFor(nowMs, targetMs = TARGET_MS) {
  const parts = zonedParts(new Date(nowMs));
  const daysLeft = calendarDaysBetween(
    { year: parts.year, month: parts.month, day: parts.day },
    { year: TARGET_WALL.year, month: TARGET_WALL.month, day: TARGET_WALL.day },
  );
  const remainingMs = targetMs - nowMs;
  const partsBreakdown = breakdown(remainingMs);
  let phase = "countdown";
  if (partsBreakdown.done) phase = "off";
  else if (daysLeft <= 0) phase = "festive";

  let lit = CANDLE_COUNT - Math.min(Math.max(daysLeft, 0), CANDLE_COUNT);
  if (phase === "festive" || phase === "off") lit = CANDLE_COUNT;
  else lit = Math.max(1, lit);

  const tone = phase === "off" || phase === "festive" ? phase : toneFor(daysLeft);
  const warmth = phase === "off" || phase === "festive" ? 1 : warmthFor(daysLeft);

  let door = "shut";
  if (phase === "off") door = "open";
  else if (phase === "festive") door = "festive";
  else if (lit >= 8) door = "warm";

  return {
    phase,
    tone,
    warmth,
    daysLeft,
    lit,
    door,
    parts,
    remainingMs,
    ...partsBreakdown,
  };
}

export function pad(n) {
  return String(n).padStart(2, "0");
}

export const COPY = {
  far: {
    headline: "A long, quiet winter",
    sub: "December 17 is still a long way off.",
  },
  long: {
    headline: "The days stay quiet",
    sub: "The date is on its way, without any rush.",
  },
  closing: {
    headline: "The cold is thinning",
    sub: "December 17 is close enough to feel.",
  },
  close: {
    headline: "Almost at the door",
    sub: "Not many days left before the door opens.",
  },
  festive: {
    headline: "The merriest day",
    sub: "Today is the day. Vacation starts at 4:30 p.m. Eastern.",
  },
  off: {
    headline: "You're off",
    sub: "The countdown ended at 4:30 p.m. Eastern and stays finished.",
  },
};

export function pathCaption(phase) {
  if (phase === "off") return "The door is open.";
  if (phase === "festive") return "Every candle is lit.";
  return "Candles mark the way to December 17.";
}

export function plural(n, word) {
  return n === 1 ? word : `${word}s`;
}
