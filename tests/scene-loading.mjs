import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseSceneFile, SceneFileError } from "../src/scene-loading.js";

const valid = JSON.parse(await readFile(new URL("../examples/trail-markers.json", import.meta.url), "utf8"));
valid.objects[0].collisionEnabled = true;
valid.objects[0].movableEnabled = true;
assert.deepEqual(parseSceneFile(JSON.stringify(valid)), valid);

const rejects = (value, key) => assert.throws(
  () => parseSceneFile(value),
  (error) => error instanceof SceneFileError && error.key === key,
);
rejects("{", "error.sceneJson");
rejects('{"objects":[]}', "error.sceneStructure");
rejects('{"globals":{},"objects":[]}', "error.sceneStructure");
rejects(JSON.stringify({ ...valid, objects: [null] }), "error.sceneObject");
rejects(JSON.stringify({ ...valid, textureAssets: [] }), "error.sceneTextures");
for (const object of [
  { ...valid.objects[0], pos: [0, 1] },
  { ...valid.objects[0], texturePreviews: [{ assetId: "cross", faces: "z+" }] },
]) {
  rejects(JSON.stringify({ ...valid, objects: [object] }), "error.sceneObject");
}
const [first, second] = valid.objects;
rejects(JSON.stringify({ ...valid, objects: [
  { ...first, parent: second.uuid }, { ...second, parent: first.uuid },
] }), "error.sceneHierarchy");
