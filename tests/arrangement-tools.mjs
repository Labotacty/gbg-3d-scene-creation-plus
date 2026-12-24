import assert from "node:assert/strict";
import { createArrangementTools } from "../src/arrangement-tools.js";

const constrained = [];
const tools = createArrangementTools({
  constrain: (object) => constrained.push(object),
});

function object(x, y = 0, z = 0) {
  return { position: { x, y, z } };
}

const objects = [object(8), object(2), object(5)];
assert.equal(tools.align(objects, "x", objects[2]), true);
assert.deepEqual(objects.map((entry) => entry.position.x), [5, 5, 5]);

objects[0].position.x = 0;
objects[1].position.x = 10;
objects[2].position.x = 4;
assert.equal(tools.distribute(objects, "x"), true);
assert.deepEqual(objects.map((entry) => entry.position.x), [0, 10, 5]);

assert.equal(tools.mirrorAcrossAnchor(objects, "x", objects[2]), true);
assert.deepEqual(objects.map((entry) => entry.position.x), [10, 0, 5]);
assert.equal(tools.distribute([object(0), object(1)], "x"), false);
assert.deepEqual(tools.linearOffsets(4, 2), [2, 4, 6]);
assert.deepEqual(tools.circularAngles(4), [Math.PI / 2, Math.PI, (Math.PI * 3) / 2]);
assert.equal(
  tools.faceSnapOffset({ min: { x: 4 }, max: { x: 8 } }, { min: { x: 1 }, max: { x: 3 } }, "x"),
  1,
);
assert.equal(
  tools.faceSnapOffset({ min: { x: 4 }, max: { x: 8 } }, { min: { x: 9 }, max: { x: 12 } }, "x"),
  -1,
);
assert.equal(constrained.length, 9);

console.log("PASS: alignment, even spacing, mirroring, arrays, and face snap offsets");
