import { getShapeSizeWarning } from "./scene-constraints.js";
import { validateSceneStructure } from "./scene-loading.js";
import { getArduinoExportReportFromScene } from "./arduino-format.js";
import { applyTextureBinding, getTextureBindings, supportsTexturePreview } from "./texture-preview.js";
import { deviceBindingProblems } from "./device-textures.js";
import { translateMessage } from "./localization.js";

export const GBG_OBJECT_TYPES = ["cube", "cylinder", "sphere"];
export const GBG_POSITION_LIMIT = 100;
export const GBG_SCALE_LIMIT = 10;
const GBG_SCALE_MIN = 0.1;
const GBG_NODON_LIMIT = 512;
const GBG_TEXTURE_LIMIT = 128;

const round = (value) => Math.round(value * 10_000) / 10_000;
const clamp = (value, min, max) => Math.min(max, Math.max(min, Number(value) || 0));
const clone = (value) => JSON.parse(JSON.stringify(value));

function vector(value, fallback) {
  return [0, 1, 2].map((index) => Number(value?.[index] ?? fallback[index]) || 0);
}

function nextIdentifier(scene, prefix) {
  let index = 1;
  const used = new Set(scene.objects.map((object) => object.uuid));
  while (used.has(`${prefix}-${index}`)) index += 1;
  return `${prefix}-${index}`;
}

function nextName(scene, type) {
  let index = 1;
  const used = new Set(scene.objects.map((object) => object.name));
  while (used.has(`${type}_${index}`)) index += 1;
  return `${type}_${index}`;
}

export function createGbgScene({ name = "MCP Scene" } = {}) {
  return {
    metadata: { name, generator: "gbg-scene-mcp", version: 1 },
    globals: {
      sunDir: 45,
      sunHeight: 45,
      euler: "ZYX",
      renderMode: "colors",
      floorColor: "#ffffff",
      floorVis: false,
      floorAlpha: 100,
      gridVis: true,
      uiVis: true,
      axisVis: false,
      shadowVis: true,
      gridSize: 0.8,
    },
    objects: [],
    textureAssets: {},
  };
}

export function normalizeGbgObject(scene, spec = {}) {
  if (!GBG_OBJECT_TYPES.includes(spec.type)) throw new Error(`Unsupported object type: ${spec.type}`);
  const position = vector(spec.position ?? spec.pos, [0, 0, 0]).map((value) => clamp(value, -GBG_POSITION_LIMIT, GBG_POSITION_LIMIT));
  let scale = vector(spec.scale ?? spec.scl, [0.8, 0.8, 0.8]).map((value) => clamp(value, GBG_SCALE_MIN, GBG_SCALE_LIMIT));
  if (spec.type === "cylinder") scale[0] = scale[2] = Math.max(scale[0], scale[2]);
  if (spec.type === "sphere") scale = [scale[0], scale[0], scale[0]];
  const rotationDegrees = vector(spec.rotationDegrees, [0, 0, 0]);
  const rotation = spec.rot
    ? vector(spec.rot, [0, 0, 0])
    : rotationDegrees.map((degrees) => degrees * Math.PI / 180);

  return {
    uuid: spec.uuid || nextIdentifier(scene, "mcp-object"),
    parent: spec.parent || "root",
    name: spec.name || nextName(scene, spec.type),
    type: spec.type,
    color: spec.color || "#ff0000",
    ...(spec.type === "group" ? {} : { collisionEnabled: spec.collisionEnabled === true }),
    ...(spec.type !== "group" && spec.movableEnabled === true ? { movableEnabled: true } : {}),
    snapEnabled: spec.snapEnabled !== false,
    collapsed: false,
    pos: position.map(round),
    rot: rotation.map(round),
    scl: scale.map(round),
    ...(typeof spec.textureBodyVisible === "boolean" ? { textureBodyVisible: spec.textureBodyVisible } : {}),
    ...(Array.isArray(spec.texturePreviews) ? { texturePreviews: clone(spec.texturePreviews) } : {}),
    ...(spec.texturePreview ? { texturePreview: clone(spec.texturePreview) } : {}),
  };
}

export function addGbgObjects(scene, specs) {
  const ids = new Set(scene.objects.map((object) => object.uuid));
  const created = [];
  for (const spec of specs) {
    const object = normalizeGbgObject(scene, spec);
    if (ids.has(object.uuid)) throw new Error(`Duplicate object id: ${object.uuid}`);
    ids.add(object.uuid);
    scene.objects.push(object);
    created.push(object);
  }
  return created;
}

export function findGbgObjects(scene, { ids = [], names = [] } = {}) {
  const idSet = new Set(ids);
  const nameSet = new Set(names);
  if (!idSet.size && !nameSet.size) return [];
  return scene.objects.filter((object) => idSet.has(object.uuid) || nameSet.has(object.name));
}

export function updateGbgObjects(scene, selection, changes = {}) {
  const targets = findGbgObjects(scene, selection);
  for (const object of targets) {
    if (changes.position) object.pos = vector(changes.position, object.pos).map((value) => clamp(value, -100, 100));
    if (changes.positionDelta) object.pos = object.pos.map((value, index) => clamp(value + Number(changes.positionDelta[index] || 0), -100, 100));
    if (changes.rotationDegrees) object.rot = vector(changes.rotationDegrees, [0, 0, 0]).map((value) => value * Math.PI / 180);
    if (changes.rotationDeltaDegrees) object.rot = object.rot.map((value, index) => value + Number(changes.rotationDeltaDegrees[index] || 0) * Math.PI / 180);
    if (changes.scale) object.scl = vector(changes.scale, object.scl).map((value) => clamp(value, GBG_SCALE_MIN, GBG_SCALE_LIMIT));
    if (changes.scaleMultiplier !== undefined) {
      const multiplier = Array.isArray(changes.scaleMultiplier)
        ? vector(changes.scaleMultiplier, [1, 1, 1])
        : [Number(changes.scaleMultiplier), Number(changes.scaleMultiplier), Number(changes.scaleMultiplier)];
      object.scl = object.scl.map((value, index) => clamp(value * multiplier[index], GBG_SCALE_MIN, GBG_SCALE_LIMIT));
    }
    if (changes.color) object.color = changes.color;
    if (object.type !== "group" && typeof changes.collisionEnabled === "boolean") {
      object.collisionEnabled = changes.collisionEnabled;
    }
    if (object.type !== "group" && typeof changes.movableEnabled === "boolean") {
      if (changes.movableEnabled) object.movableEnabled = true;
      else delete object.movableEnabled;
    }
    if (object.type === "cylinder") object.scl[0] = object.scl[2] = Math.max(object.scl[0], object.scl[2]);
    if (object.type === "sphere") object.scl = [object.scl[0], object.scl[0], object.scl[0]];
    object.pos = object.pos.map(round);
    object.rot = object.rot.map(round);
    object.scl = object.scl.map(round);
  }
  return targets;
}

function cloneForArray(scene, source, suffix) {
  return normalizeGbgObject(scene, {
    ...clone(source),
    uuid: undefined,
    name: `${source.name}_${suffix}`,
    position: source.pos,
    rot: source.rot,
    scale: source.scl,
  });
}

export function createLinearArray(scene, { ids, names, copies, offset }) {
  const sources = findGbgObjects(scene, { ids, names });
  if (!sources.length) throw new Error("No source objects matched the selection.");
  const step = vector(offset, [1, 0, 0]);
  const created = [];
  for (let index = 1; index <= copies; index += 1) {
    for (const source of sources) {
      const copy = cloneForArray(scene, source, `linear_${index}`);
      copy.pos = source.pos.map((value, axis) => round(clamp(value + step[axis] * index, -100, 100)));
      scene.objects.push(copy);
      created.push(copy);
    }
  }
  return created;
}

export function createCircularArray(scene, {
  ids,
  names,
  copies,
  center = [0, 0, 0],
  orientation = "keep",
}) {
  const sources = findGbgObjects(scene, { ids, names });
  if (!sources.length) throw new Error("No source objects matched the selection.");
  const pivot = vector(center, [0, 0, 0]);
  const created = [];
  for (let index = 1; index <= copies; index += 1) {
    const angle = Math.PI * 2 * index / (copies + 1);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (const source of sources) {
      const copy = cloneForArray(scene, source, `circle_${index}`);
      const dx = source.pos[0] - pivot[0];
      const dz = source.pos[2] - pivot[2];
      copy.pos[0] = round(clamp(pivot[0] + dx * cos + dz * sin, -100, 100));
      copy.pos[2] = round(clamp(pivot[2] - dx * sin + dz * cos, -100, 100));
      if (orientation !== "keep") {
        const toward = Math.atan2(pivot[0] - copy.pos[0], pivot[2] - copy.pos[2]);
        copy.rot[1] = round(toward + (orientation === "out" ? Math.PI : orientation === "tangent" ? Math.PI / 2 : 0));
      }
      scene.objects.push(copy);
      created.push(copy);
    }
  }
  return created;
}

export function registerTextureAsset(scene, { id, name, data, device = false }) {
  let index = 1;
  while (Object.hasOwn(scene.textureAssets, "mcp-texture-" + index)) index += 1;
  const assetId = id || "mcp-texture-" + index;
  scene.textureAssets[assetId] = { name: name || `${assetId}.png`, data, ...(device ? { device } : {}) };
  return assetId;
}

export function assignTextureToObjects(scene, selection, settings) {
  if (!Object.hasOwn(scene.textureAssets, settings.assetId)) throw new Error(`Texture asset not found: ${settings.assetId}`);
  const targets = findGbgObjects(scene, selection);
  if (!targets.length) throw new Error("No target objects matched the selection.");
  const assignments = targets.map((object) => {
    if (!supportsTexturePreview(object.type)) throw new Error(`Textures require a cube, cylinder, or sphere: ${object.name}`);
    const device = scene.textureAssets[settings.assetId].device === true;
    const current = getTextureBindings(object);
    const bindings = applyTextureBinding(current, {
      assetId: settings.assetId,
      faces: settings.faces,
      sizeX: clamp(settings.sizeX ?? 1, 0.1, 10),
      sizeY: clamp(settings.sizeY ?? 1, 0.1, 10),
      rotation: clamp(settings.rotation ?? 0, -180, 180),
      flipX: Boolean(settings.flipX),
      flipY: Boolean(settings.flipY),
    });
    if (device) {
      const problems = deviceBindingProblems(object.type, bindings);
      if (problems.length) {
        throw new Error(`${object.name} — ${problems.map((code) => translateMessage("en", `device.${code}`)).join(" ")}`);
      }
    }
    return { object, bindings };
  });
  for (const { object, bindings } of assignments) {
    const alreadyTextured = getTextureBindings(object).length > 0;
    object.textureBodyVisible = settings.textureBodyVisible ?? object.textureBodyVisible ?? !alreadyTextured;
    object.texturePreviews = bindings;
    delete object.texturePreview;
  }
  return targets;
}

export function validateGbgScene(scene) {
  const errors = [];
  const warnings = [];
  const names = new Set();
  const objectIds = new Set(scene.objects.map((object) => object.uuid));
  const drawings = new Set();
  let objectNodons = 0;
  try {
    // Check the same structural contract as Open Scene, including parent cycles.
    validateSceneStructure(scene);
  } catch (error) {
    return { valid: false, errors: [translateMessage("en", error.key, error.params)], warnings };
  }
  for (const object of scene.objects) {
    if (names.has(object.name)) warnings.push(`Duplicate name: ${object.name}`);
    names.add(object.name);
    if (object.parent && object.parent !== "root" && !objectIds.has(object.parent)) errors.push(`${object.name}: missing parent ${object.parent}`);
    if (object.type === "group") continue;
    objectNodons += 1;
    if (object.pos.some((value) => Math.abs(value) > GBG_POSITION_LIMIT)) errors.push(`${object.name}: position is outside -100..100`);
    if (object.scl.some((value) => value < GBG_SCALE_MIN || value > GBG_SCALE_LIMIT)) errors.push(`${object.name}: dimensions are outside 0.1..10 m`);
    const [x, y, z] = object.scl;
    const shapeWarning = getShapeSizeWarning(object.type, { x, y, z });
    if (shapeWarning) warnings.push(`${object.name}: ${translateMessage("en", shapeWarning)}`);
    for (const binding of getTextureBindings(object)) {
      if (!Object.hasOwn(scene.textureAssets ?? {}, binding.assetId)) {
        errors.push(`${object.name}: missing texture ${binding.assetId}`);
        continue;
      }
      drawings.add(scene.textureAssets[binding.assetId].data);
    }
  }
  // Counting each distinct drawing once is a lower bound for a scene that uses all drawings.
  const minimum = { objects: objectNodons, textures: drawings.size, total: objectNodons + drawings.size };
  if (minimum.textures > GBG_TEXTURE_LIMIT) errors.push(`At least ${minimum.textures} Texture Nodon needed; the limit is ${GBG_TEXTURE_LIMIT}.`);
  if (minimum.total > GBG_NODON_LIMIT) errors.push(`At least ${minimum.total} Nodon needed; the limit is ${GBG_NODON_LIMIT}.`);
  return { valid: errors.length === 0, errors, warnings, minimum, arduino: getArduinoExportReportFromScene(scene) };
}

export function summarizeGbgScene(scene) {
  const byType = Object.fromEntries(GBG_OBJECT_TYPES.map((type) => [type, scene.objects.filter((object) => object.type === type).length]));
  return {
    name: scene.metadata?.name || "Scene",
    objectCount: scene.objects.length,
    byType,
    textureCount: Object.keys(scene.textureAssets || {}).length,
    objects: scene.objects.map(({ uuid, name, type, pos, rot, scl, color }) => ({ uuid, name, type, pos, rot, scl, color })),
  };
}
