import { normalizeSceneGlobals, sceneNumber } from "./scene-loading.js";

/** Scene graph to GBG scene-data conversion. */
export function createSceneSerializer({ world, getGlobals, getCamera, getTextureAssets = () => ({}) }) {
  const round = (value) => Math.round(value * 10_000) / 10_000;

  function serialize({ includeTextureAssets = false } = {}) {
    const scene = { globals: normalizeSceneGlobals(getGlobals()), objects: [] };
    if (getCamera) scene.camera = getCamera();
    if (includeTextureAssets) scene.textureAssets = getTextureAssets();

    world.traverse((object) => {
      if (!object.userData.isEditorObj) return;

      const isGroup = object.userData.type === "group";
      scene.objects.push({
        uuid: object.uuid,
        parent: object.parent.userData.isEditorObj ? object.parent.uuid : "root",
        name: object.name,
        type: object.userData.type,
        color: object.userData.color,
        ...(isGroup ? {} : { collisionEnabled: object.userData.collisionEnabled === true }),
        ...(!isGroup && object.userData.movableEnabled === true ? { movableEnabled: true } : {}),
        snapEnabled: object.userData.snapEnabled,
        collapsed: object.userData.collapsed,
        textureBodyVisible: object.userData.textureBodyVisible,
        texturePreview: object.userData.texturePreview
          ? { ...object.userData.texturePreview }
          : undefined,
        texturePreviews: Array.isArray(object.userData.texturePreviews)
          ? object.userData.texturePreviews.map((binding) => ({
              ...binding,
              faces: [...binding.faces],
            }))
          : undefined,
        pos: isGroup
          ? [0, 0, 0]
          : [round(sceneNumber(object.position.x, 0)), round(sceneNumber(object.position.y, 0)), round(sceneNumber(object.position.z, 0))],
        rot: isGroup
          ? [0, 0, 0]
          : [round(sceneNumber(object.rotation.x, 0)), round(sceneNumber(object.rotation.y, 0)), round(sceneNumber(object.rotation.z, 0))],
        scl: isGroup
          ? [1, 1, 1]
          : [sceneNumber(object.scale.x, 1), sceneNumber(object.scale.y, 1), sceneNumber(object.scale.z, 1)],
      });
    });

    return JSON.stringify(scene);
  }

  return { serialize };
}
