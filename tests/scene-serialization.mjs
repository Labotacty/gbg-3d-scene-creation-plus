import assert from "node:assert/strict";
import { createSceneSerializer } from "../src/scene-serialization.js";
import { GAME_CAMERA_DEFAULT, horizontalToVerticalFov, normalizeGameCamera } from "../src/game-camera.js";

function editorObject({ uuid, name, type, parent, position, rotation, scale }) {
  return {
    uuid,
    name,
    parent,
    children: [],
    userData: { isEditorObj: true, type, color: "#ff0000", snapEnabled: true, collapsed: false },
    position,
    rotation,
    scale,
  };
}

const root = { userData: {}, children: [] };
const group = editorObject({
  uuid: "group-id",
  name: "group",
  type: "group",
  parent: root,
  position: { x: 9, y: 8, z: 7 },
  rotation: { x: 6, y: 5, z: 4 },
  scale: { x: 3, y: 2, z: 1 },
});
const cube = editorObject({
  uuid: "cube-id",
  name: "cube",
  type: "cube",
  parent: group,
  position: { x: 1.234567, y: -2.345678, z: 3.456789 },
  rotation: { x: 0.21537362969610024, y: 0.2, z: 0.3 },
  scale: { x: 1, y: 2, z: 3 },
});
cube.userData.texturePreviews = [{
  assetId: "texture-1",
  faces: ["x+", "z+"],
  sizeX: 0.5,
  sizeY: 1,
  rotation: 0,
}];
root.children.push(group);
group.children.push(cube);

const world = {
  traverse(callback) {
    function visit(node) {
      callback(node);
      node.children.forEach(visit);
    }
    visit(root);
  },
};

const { serialize } = createSceneSerializer({
  world,
  getGlobals: () => ({ euler: "ZYX", gridSize: "0.80" }),
  getTextureAssets: () => ({ "texture-1": "data:image/png;base64,test" }),
  getCamera: () => normalizeGameCamera({ pos: [1, 8, -15], target: [2, 1, 5], fovH: 75 }),
});
const scene = JSON.parse(serialize());
cube.userData.collisionEnabled = true;
cube.userData.movableEnabled = true;
const savedScene = JSON.parse(serialize({ includeTextureAssets: true }));
assert.equal(scene.objects[0].collisionEnabled, undefined);
assert.equal(scene.objects[1].collisionEnabled, false);
assert.equal(savedScene.objects[1].collisionEnabled, true);
assert.ok(!("movableEnabled" in scene.objects[1]));
assert.equal(savedScene.objects[1].movableEnabled, true);

assert.deepEqual(scene.globals, {
  euler: "ZYX", gridSize: "0.80", sunDir: "45", sunHeight: "45", floorAlpha: "100",
  floorVis: false, gridVis: true, uiVis: true, axisVis: false, shadowVis: true,
  renderMode: "colors", floorColor: "#ffffff",
});
assert.equal(scene.objects.length, 2);
assert.deepEqual(scene.objects[0].pos, [0, 0, 0], "groups retain neutral transforms");
assert.deepEqual(scene.objects[0].scl, [1, 1, 1]);
assert.equal(scene.objects[1].parent, "group-id");
assert.deepEqual(scene.objects[1].pos, [1.234567, -2.345678, 3.456789]);
assert.equal(scene.objects[1].rot[0], 0.21537362969610024);
assert.equal(scene.textureAssets, undefined, "history snapshots omit binary texture assets");
assert.equal(scene.objects[1].texturePreviews[0].assetId, "texture-1");
assert.deepEqual(scene.objects[1].texturePreviews[0].faces, ["x+", "z+"]);
assert.equal(savedScene.textureAssets["texture-1"], "data:image/png;base64,test");
assert.deepEqual(savedScene.camera, { pos: [1, 8, -15], target: [2, 1, 5], fovH: 75 });
assert.deepEqual(savedScene.camera, scene.camera, "camera is included in history as well as saved files");
assert.deepEqual(normalizeGameCamera(), GAME_CAMERA_DEFAULT, "legacy scenes use the default camera");
assert.deepEqual(normalizeGameCamera({ pos: [110, null, -105], fovH: 180 }), {
  pos: [100, 10, -100], target: [0, 0, 0], fovH: 179,
});
assert.ok(Math.abs(horizontalToVerticalFov(90) - 58.715507085582544) < 1e-10);

console.log("PASS: scene serialization hierarchy, numeric precision, and group compatibility");

cube.position.x = NaN;
cube.rotation.y = NaN;
cube.scale.z = Infinity;
const repaired = JSON.parse(serialize()).objects[1];
assert.equal(repaired.pos[0], 0);
assert.equal(repaired.rot[1], 0);
assert.equal(repaired.scl[2], 1);
