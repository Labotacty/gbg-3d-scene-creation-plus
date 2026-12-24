export class SceneFileError extends Error {
  constructor(key, params) {
    super(key);
    this.key = key;
    this.params = params;
  }
}

const isSceneRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isSceneNumber = (value) =>
  (typeof value === "number" || (typeof value === "string" && /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim()))) &&
  Number.isFinite(Number(value));

export function sceneNumber(value, fallback) {
  return isSceneNumber(value) ? Number(value) : fallback;
}

const sceneEulerOrders = ["XYZ", "YXZ", "ZXY", "ZYX", "YZX", "XZY"];
const sceneNumericDefaults = { sunDir: "45", sunHeight: "45", floorAlpha: "100", gridSize: "0.80" };
const sceneBooleanDefaults = { floorVis: false, gridVis: true, uiVis: true, axisVis: false, shadowVis: true };

export function normalizeSceneGlobals(globals) {
  const normalized = { ...globals };
  for (const [key, fallback] of Object.entries(sceneNumericDefaults)) {
    if (!isSceneNumber(globals[key]) || (key === "gridSize" && Number(globals[key]) <= 0)) {
      normalized[key] = fallback;
    } else if (typeof globals[key] === "string") {
      normalized[key] = globals[key].trim();
    }
  }
  for (const [key, fallback] of Object.entries(sceneBooleanDefaults)) {
    if (typeof globals[key] !== "boolean") normalized[key] = fallback;
  }
  if (!sceneEulerOrders.includes(globals.euler)) normalized.euler = "ZYX";
  if (!["colors", "textures"].includes(globals.renderMode)) normalized.renderMode = "colors";
  if (typeof globals.floorColor !== "string" || !/^#[0-9a-f]{6}$/i.test(globals.floorColor)) normalized.floorColor = "#ffffff";
  return normalized;
}

function normalizeSceneVector(values, fallback) {
  const coordinates = Array.isArray(values) ? values : [];
  return [0, 1, 2].map((axis) => sceneNumber(coordinates[axis], fallback));
}

function normalizeSceneBinding(binding) {
  const normalized = { ...binding };
  for (const [key, fallback] of Object.entries({ sizeX: 1, sizeY: 1, rotation: 0 })) {
    if (key in binding && !isSceneNumber(binding[key])) normalized[key] = fallback;
  }
  return normalized;
}

function isSceneBinding(binding, usesFaces) {
  return isSceneRecord(binding) && typeof binding.assetId === "string" &&
    (usesFaces
      ? Array.isArray(binding.faces) && binding.faces.every((face) => typeof face === "string")
      : typeof binding.face === "string");
}

export function parseSceneFile(json) {
  let scene;
  try {
    scene = JSON.parse(json);
  } catch {
    throw new SceneFileError("error.sceneJson");
  }

  validateSceneStructure(scene);
  return {
    ...scene,
    globals: normalizeSceneGlobals(scene.globals),
    objects: scene.objects.map((object) => {
      const rotation = normalizeSceneVector(object.rot, 0);
      if (sceneEulerOrders.includes(object.rot?.[3])) rotation.push(object.rot[3]);
      return {
        ...object,
        pos: normalizeSceneVector(object.pos, 0),
        rot: rotation,
        scl: normalizeSceneVector(object.scl, 1),
        ...(object.texturePreview && { texturePreview: normalizeSceneBinding(object.texturePreview) }),
        ...(object.texturePreviews && { texturePreviews: object.texturePreviews.map(normalizeSceneBinding) }),
      };
    }),
  };
}

export function validateSceneStructure(scene) {
  if (!isSceneRecord(scene) || !isSceneRecord(scene.globals) || !Array.isArray(scene.objects)) {
    throw new SceneFileError("error.sceneStructure");
  }
  if (scene.textureAssets != null && (!isSceneRecord(scene.textureAssets) ||
      Object.values(scene.textureAssets).some((asset) => !isSceneRecord(asset) ||
        typeof asset.data !== "string" || (asset.name != null && typeof asset.name !== "string")))) {
    throw new SceneFileError("error.sceneTextures");
  }

  const objectIndexes = new Map();
  for (const [offset, object] of scene.objects.entries()) {
    if (!isSceneRecord(object) || typeof object.uuid !== "string" || !object.uuid ||
        object.uuid === "root" || objectIndexes.has(object.uuid) || typeof object.name !== "string" ||
        !["cube", "cylinder", "sphere", "group"].includes(object.type) ||
        (object.color != null && typeof object.color !== "string") ||
        (object.parent != null && typeof object.parent !== "string") ||
        (object.texturePreviews != null && (!Array.isArray(object.texturePreviews) ||
          !object.texturePreviews.every((binding) => isSceneBinding(binding, true)))) ||
        (object.texturePreview != null && !isSceneBinding(object.texturePreview, false))) {
      throw new SceneFileError("error.sceneObject", { index: offset + 1 });
    }
    objectIndexes.set(object.uuid, offset);
  }

  const checked = new Set();
  for (const object of scene.objects) {
    const path = new Set();
    let id = object.uuid;
    while (objectIndexes.has(id) && !checked.has(id)) {
      if (path.has(id)) {
        throw new SceneFileError("error.sceneHierarchy", { index: objectIndexes.get(id) + 1 });
      }
      path.add(id);
      id = scene.objects[objectIndexes.get(id)].parent;
    }
    for (const visited of path) checked.add(visited);
  }
  return scene;
}
