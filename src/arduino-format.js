/**
 * GBG / Arduino transfer format.
 *
 * Keep this module free of DOM and Three.js dependencies so that the browser
 * editor and regression tests use the same implementation.
 */
export const ARDUINO_BYTES_PER_OBJECT = 29;
export const ARDUINO_VALUE_MIN = -256;
export const ARDUINO_VALUE_MAX = 255.99996948242188;

const shapeCodes = { cube: 0, cylinder: 1, sphere: 2 };
const colorPalette = [
  { name: "Auto", hex: "#ffffff", code: 0 },
  { name: "Blue", hex: "#0000ff", code: 1 },
  { name: "Red", hex: "#ff0000", code: 2 },
  { name: "Green", hex: "#008000", code: 3 },
  { name: "Yellow", hex: "#ffff00", code: 4 },
  { name: "Light Blue", hex: "#00ffff", code: 5 },
  { name: "Pink", hex: "#ff69b4", code: 6 },
  { name: "Lime", hex: "#00ff00", code: 7 },
  { name: "Orange", hex: "#ff8800", code: 8 },
  { name: "Purple", hex: "#8800ff", code: 9 },
  { name: "Brown", hex: "#8b4513", code: 10 },
  { name: "White", hex: "#dddddd", code: 11 },
  { name: "Black", hex: "#000000", code: 12 },
];

function hexToRgb(hex) {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return match
    ? { r: Number.parseInt(match[1], 16), g: Number.parseInt(match[2], 16), b: Number.parseInt(match[3], 16) }
    : null;
}

function colorDistance(first, second) {
  const a = hexToRgb(first);
  const b = hexToRgb(second);
  return a && b ? Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b) : Infinity;
}

export function closestColorCode(hex) {
  let closest = colorPalette[0];
  let distance = Infinity;
  for (const color of colorPalette) {
    const candidateDistance = colorDistance(hex, color.hex);
    if (candidateDistance < distance) [closest, distance] = [color, candidateDistance];
  }
  return closest.code;
}

export function getArduinoShapeCode(type) {
  return shapeCodes[type];
}

export function isArduinoObject(object) {
  return Object.prototype.hasOwnProperty.call(shapeCodes, object.type);
}

export function floatToThreeBytes(value) {
  value = Math.min(ARDUINO_VALUE_MAX, Math.max(ARDUINO_VALUE_MIN, value));
  let integer = Math.floor(value);
  const fraction = Math.round((value - integer) * 32768) & 65535;
  if (integer < 0) integer = 512 + integer;
  const encoded = (integer << 15) + fraction;
  return [(encoded >> 16) & 255, (encoded >> 8) & 255, encoded & 255];
}

export function getArduinoExportReportFromScene(scene) {
  const objects = scene.objects ?? [];
  const exportable = objects.filter(isArduinoObject);
  const warnings = new Set();
  for (const object of exportable) {
    const values = [...object.scl, ...object.pos, ...object.rot.map((radians) => radians * 180 / Math.PI)];
    for (const value of values) {
      if (!Number.isFinite(value)) warnings.add(`${object.name}: invalid numeric value`);
      else if (value < ARDUINO_VALUE_MIN || value > ARDUINO_VALUE_MAX) {
        warnings.add(`${object.name}: value ${value.toFixed(2)} will be clamped`);
      }
    }
  }
  return {
    objectCount: exportable.length,
    byteCount: exportable.length * ARDUINO_BYTES_PER_OBJECT,
    ignoredCount: objects.length - exportable.length,
    warnings: [...warnings],
  };
}

export function generateArduinoStringFromScene(scene) {
  const degreesPerRadian = 180 / Math.PI;
  return scene.objects
    .filter(isArduinoObject)
    .flatMap((object) => [
      getArduinoShapeCode(object.type),
      closestColorCode(object.color ?? "#ffffff"),
      ...object.scl.flatMap(floatToThreeBytes),
      ...object.pos.flatMap(floatToThreeBytes),
      ...object.rot.map((radians) => radians * degreesPerRadian).flatMap(floatToThreeBytes),
    ])
    .join(",");
}
