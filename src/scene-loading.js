export class SceneFileError extends Error {
  constructor(key, params) {
    super(key);
    this.key = key;
    this.params = params;
  }
}

const isSceneRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const isSceneVector = (value) => Array.isArray(value) && value.length >= 3 && value.slice(0, 3).every(Number.isFinite);
const isSceneNumber = (value) =>
  (typeof value === "number" || (typeof value === "string" && value.trim() !== "")) &&
  Number.isFinite(Number(value));

function isSceneBinding(binding, usesFaces) {
  return isSceneRecord(binding) && typeof binding.assetId === "string" &&
    (usesFaces
      ? Array.isArray(binding.faces) && binding.faces.every((face) => typeof face === "string")
      : typeof binding.face === "string") &&
    ["sizeX", "sizeY", "rotation"].every((key) => binding[key] == null || isSceneNumber(binding[key]));
}

export function parseSceneFile(json) {
  let scene;
  try {
    scene = JSON.parse(json);
  } catch {
    throw new SceneFileError("error.sceneJson");
  }

  return validateSceneStructure(scene);
}

export function validateSceneStructure(scene) {
  const globals = scene?.globals;
  if (!isSceneRecord(scene) || !isSceneRecord(globals) || !Array.isArray(scene.objects) ||
      !["XYZ", "YXZ", "ZXY", "ZYX", "YZX", "XZY"].includes(globals.euler) ||
      !["colors", "textures"].includes(globals.renderMode) ||
      !["sunDir", "sunHeight", "floorAlpha"].every((key) => isSceneNumber(globals[key])) ||
      (globals.floorColor != null && typeof globals.floorColor !== "string") ||
      (globals.gridSize != null && !isSceneNumber(globals.gridSize))) {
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
        ![object.pos, object.rot, object.scl].every(isSceneVector) ||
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
