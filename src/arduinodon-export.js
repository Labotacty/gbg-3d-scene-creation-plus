import { closestColorCode, getArduinoShapeCode } from "./arduino-format.js";
import { convertDevicePixels, DEVICE_TEXTURE_PALETTE } from "./device-textures.js";
import { getTextureBindings } from "./texture-preview.js";

export const ARDUINODON_COLUMNS = 19;
export const ARDUINODON_ROWS = 11;
// ArduiNodon UI v1.6 permanently reserves (17,0) and (18,0).
const RESERVED_TOP_ROW_CELLS = 2;
export const ARDUINODON_GRID_LIMIT = ARDUINODON_COLUMNS * ARDUINODON_ROWS - RESERVED_TOP_ROW_CELLS;
const GAME_NODON_LIMIT = 512;
const MAX_TEXTURE_CONNECTIONS = 8;
const MAX_TEXTURE_NODONS = 128;
const FACE_BITS = { "-": 1, "+": 2, "-center": 4 };
const colorIds = new Map(DEVICE_TEXTURE_PALETTE.map(({ id, color }) =>
  [Number.parseInt(color.slice(1), 16), id],
));

function dominantImporterColor(pixels) {
  const counts = new Map();
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] === 0) continue;
    const rgb = (pixels[i] << 16) | (pixels[i + 1] << 8) | pixels[i + 2];
    counts.set(rgb, (counts.get(rgb) ?? 0) + 1);
  }
  if (!counts.size) return [13, 3];

  let dominant = 0;
  let highest = 0;
  for (const [rgb, count] of counts) {
    if (count > highest) {
      dominant = rgb;
      highest = count;
    }
  }
  const { pixels: [r, g, b] } = convertDevicePixels(Uint8ClampedArray.of(
    dominant >> 16, (dominant >> 8) & 255, dominant & 255, 255,
  ));
  const id = colorIds.get((r << 16) | (g << 8) | b);
  const row = Math.floor(id / 15);
  const column = id % 15;
  const group = column < 3 ? 0 : Math.floor(row / 3) * 4 + Math.floor(column / 3);
  return [group, (row % 3) * 3 + column % 3];
}

function importerGridCell(index) {
  const topRowCapacity = ARDUINODON_COLUMNS - RESERVED_TOP_ROW_CELLS;
  const offset = index < topRowCapacity ? index : index + RESERVED_TOP_ROW_CELLS;
  return [offset % ARDUINODON_COLUMNS, Math.floor(offset / ARDUINODON_COLUMNS)];
}

function planImporterTextures(objects, getTextureAsset, issues) {
  const textures = [];
  const drawings = new Map();
  for (const [index, object] of objects.entries()) {
    for (const { assetId, faces } of getTextureBindings(object.userData)) {
      const asset = getTextureAsset(assetId);
      if (!asset?.data) {
        issues.push({ key: "arduinodon.textureRead", name: asset?.name ?? assetId });
        continue;
      }
      const masks = { x: 0, y: 0, z: 0 };
      for (const face of faces) masks[face[0]] |= FACE_BITS[face.slice(1)];
      const faceBits = [masks.x, masks.y, masks.z];
      const key = faceBits.join(",");
      if (!drawings.has(asset.data)) drawings.set(asset.data, new Map());
      const batches = drawings.get(asset.data);
      const previous = batches.get(key);
      if (previous?.targets.includes(index)) continue;
      if (!previous || previous.targets.length === MAX_TEXTURE_CONNECTIONS) {
        const texture = { asset, faceBits, targets: [index] };
        batches.set(key, texture);
        textures.push(texture);
      } else {
        previous.targets.push(index);
      }
    }
  }
  return textures;
}

function formatImporterNumber(value) {
  const magnitude = Math.abs(value);
  // The Importer keypad keeps up to seven digits, including the integer part.
  const places = magnitude >= 100 ? 4 : magnitude >= 10 ? 5 : magnitude >= 1 ? 6 : 7;
  const rounded = Number(value.toFixed(places));
  if (rounded === 0) return "0";
  return rounded.toFixed(places).replace(/0+$/, "").replace(/\.$/, "");
}

/** Emit calls for the standalone ArduiNodon Importer v1.2. */
export async function createArduinodonExport({ THREE, world, objects, getTextureAsset = () => undefined, readTexturePixels }) {
  const objectCount = objects.length;
  const issues = [];
  if (!objectCount) issues.push({ key: "arduinodon.empty" });
  const textures = planImporterTextures(objects, getTextureAsset, issues);
  const textureCount = textures.length;
  const total = objectCount + textureCount;
  if (textureCount > MAX_TEXTURE_NODONS) {
    issues.push({ key: "arduinodon.textureLimit", count: textureCount, limit: MAX_TEXTURE_NODONS });
  }
  if (total > GAME_NODON_LIMIT) {
    issues.push({ key: "arduinodon.gameLimit", count: total, limit: GAME_NODON_LIMIT });
  }
  if (total > ARDUINODON_GRID_LIMIT) {
    issues.push({ key: "arduinodon.gridLimit", count: total, limit: ARDUINODON_GRID_LIMIT });
  }
  if (issues.length) return { objectCount, textureCount, issues, commands: "" };

  world.updateWorldMatrix(true, true);
  // The scene root mirrors Z for the editor display. Undo it before reading GBG coordinates.
  const fromWorld = world.matrixWorld.clone().invert();
  const matrix = new THREE.Matrix4();
  const recomposed = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const rotation = new THREE.Quaternion();
  const size = new THREE.Vector3();
  const rotationMatrix = new THREE.Matrix4();
  const creates = [];
  const connections = [];
  const edits = [];
  const locations = [];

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
    const [gridX, gridY] = importerGridCell(index);
    locations[index] = location;
    const shape = getArduinoShapeCode(type);
    const color = closestColorCode(object.userData.color ?? "#ffffff");
    const visible = object.userData.textureBodyVisible === false ? 0 : 1;
    // Solid, with movement and all four break/breakable masks off.
    creates.push(`createObjectNodon(${gridX},${gridY},${shape},${visible},1,0,0,0,0,0,0,0,${color});`);
    const values = [...dimensions, ...degrees, ...location].map(formatImporterNumber);
    edits.push(`editObject(${[gridX, gridY, ...values].join(",")});`);
  });

  if (!issues.length) {
    const colors = new Map();
    for (const [index, { asset, faceBits, targets }] of textures.entries()) {
      if (!colors.has(asset.data)) {
        try {
          colors.set(asset.data, dominantImporterColor(await readTexturePixels(asset)));
        } catch {
          issues.push({ key: "arduinodon.textureRead", name: asset.name ?? "" });
          colors.set(asset.data, null);
        }
      }
      const color = colors.get(asset.data);
      if (!color) continue;
      const cell = importerGridCell(objectCount + index);
      creates.push(`createTextureNodon(${[...cell, ...faceBits, ...color].join(",")});`);
      for (const target of targets) {
        // The Importer tracks repeated outgoing calls by the first (texture) cell.
        connections.push(`createObjectConnection(${[...cell, ...importerGridCell(target)].join(",")});`);
      }
      const location = locations[targets[0]].map(formatImporterNumber);
      edits.push(`editObject(${[...cell, 0, 0, 0, 0, 0, 0, ...location].join(",")});`);
    }
  }

  return { objectCount, textureCount, issues, commands: issues.length ? "" : [...creates, ...connections, ...edits].join("\n") };
}
