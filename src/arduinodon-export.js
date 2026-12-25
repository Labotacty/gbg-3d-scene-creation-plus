import { closestColorCode, getArduinoShapeCode } from "./arduino-format.js";

export const ARDUINODON_COLUMNS = 19;
export const ARDUINODON_ROWS = 11;
const GAME_NODON_LIMIT = 512;

function formatImporterNumber(value) {
  const magnitude = Math.abs(value);
  // The Importer keypad keeps up to seven digits, including the integer part.
  const places = magnitude >= 100 ? 4 : magnitude >= 10 ? 5 : magnitude >= 1 ? 6 : 7;
  const rounded = Number(value.toFixed(places));
  if (rounded === 0) return "0";
  return rounded.toFixed(places).replace(/0+$/, "").replace(/\.$/, "");
}

/** Emit calls for the standalone ArduiNodon Importer v1.2. */
export function createArduinodonExport({ THREE, world, objects }) {
  const objectCount = objects.length;
  const issues = [];
  if (!objectCount) issues.push({ key: "arduinodon.empty" });
  if (objectCount > GAME_NODON_LIMIT) {
    issues.push({ key: "arduinodon.gameLimit", count: objectCount, limit: GAME_NODON_LIMIT });
  }
  const gridLimit = ARDUINODON_COLUMNS * ARDUINODON_ROWS;
  if (objectCount > gridLimit) {
    issues.push({ key: "arduinodon.gridLimit", count: objectCount, limit: gridLimit });
  }
  if (issues.length) return { objectCount, issues, commands: "" };

  world.updateWorldMatrix(true, true);
  // The scene root mirrors Z for the editor display. Undo it before reading GBG coordinates.
  const fromWorld = world.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  const recomposed = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const commands = [];

  objects.forEach((object, index) => {
    matrix.multiplyMatrices(fromWorld, object.matrixWorld);
    matrix.decompose(position, rotation, size);
    recomposed.compose(position, rotation, size);
    const name = object.name;
    if (matrix.elements.some((value, i) => !Number.isFinite(value) ||
      Math.abs(value - recomposed.elements[i]) > 1e-8 * Math.max(1, Math.abs(value)))) {
      issues.push({ key: "arduinodon.transform", name });
      return;
    }
    const dimensions = size.toArray();
    const location = position.toArray();
    const sameSize = (a, b) => Math.abs(a - b) <= 1e-8;
    const type = object.userData.type;
    if (dimensions.some(value => !Number.isFinite(value) || value < 0.1 - 1e-8 || value > 10 + 1e-8) ||
      ((type === "cylinder" || type === "sphere") && !sameSize(size.x, size.z)) ||
      (type === "sphere" && !sameSize(size.x, size.y))) {
      issues.push({ key: "arduinodon.dimensions", name });
      return;
    }
    if (location.some(value => !Number.isFinite(value) || Math.abs(value) > 100 + 1e-8)) {
      issues.push({ key: "arduinodon.position", name });
      return;
    }

    // Extract GBG’s ZYX angles without discarding hundredths close to ±90°.
    const m = rotationMatrix.makeRotationFromQuaternion(rotation).elements;
    const cosY = Math.hypot(m[0], m[1]);
    const angles = cosY > 1e-12
      ? [Math.atan2(m[6], m[10]), Math.atan2(-m[2], cosY), Math.atan2(m[1], m[0])]
      : [0, Math.atan2(-m[2], cosY), Math.atan2(-m[4], m[5])];
    const degrees = angles.map(THREE.MathUtils.radToDeg);
    const gridX = index % ARDUINODON_COLUMNS;
    const gridY = Math.floor(index / ARDUINODON_COLUMNS);
    const shape = getArduinoShapeCode(type);
    const color = closestColorCode(object.userData.color ?? "#ffffff");
    // Visible and solid, with movement and all four break/breakable masks off.
    commands.push(`createObjectNodon(${gridX},${gridY},${shape},1,1,0,0,0,0,0,0,0,${color});`);
    const values = [...dimensions, ...degrees, ...location].map(formatImporterNumber);
    commands.push(`editObject(${[gridX, gridY, ...values].join(",")});`);
  });

  return { objectCount, issues, commands: issues.length ? "" : commands.join("\n") };
}
