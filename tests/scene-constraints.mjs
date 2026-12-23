import assert from "node:assert/strict";
import { createSceneConstraints, hasOutOfRangeSize } from "../src/scene-constraints.js";

const THREE = {
  MathUtils: {
    clamp: (value, min, max) => Math.max(min, Math.min(max, value)),
  },
};
const { enforceConstraints } = createSceneConstraints({ THREE });

function object(type, position, scale) {
  return {
    userData: { type },
    position: { ...position },
    scale: {
      ...scale,
      setScalar(value) {
        this.x = value;
        this.y = value;
        this.z = value;
      },
    },
  };
}

const cube = object("cube", { x: -120, y: 45, z: 130 }, { x: -1, y: 4, z: 12 });
enforceConstraints(cube);
assert.deepEqual(cube.position, { x: -100, y: 45, z: 100 });
assert.deepEqual({ x: cube.scale.x, y: cube.scale.y, z: cube.scale.z }, { x: -1, y: 4, z: 12 });
assert.equal(hasOutOfRangeSize(cube.scale), true);

const cylinder = object("cylinder", { x: 0, y: 0, z: 0 }, { x: 8, y: 3, z: 12 });
enforceConstraints(cylinder);
assert.deepEqual({ x: cylinder.scale.x, y: cylinder.scale.y, z: cylinder.scale.z }, { x: 8, y: 3, z: 12 });

const sphere = object("sphere", { x: 0, y: 0, z: 0 }, { x: 6, y: 2, z: 9 });
enforceConstraints(sphere);
assert.deepEqual({ x: sphere.scale.x, y: sphere.scale.y, z: sphere.scale.z }, { x: 6, y: 2, z: 9 });

assert.equal(hasOutOfRangeSize({ x: 0.1, y: 10, z: 1 }), false, "endpoints are allowed");
assert.equal(hasOutOfRangeSize({ x: 0.09999, y: 1, z: 1 }), true);
assert.equal(hasOutOfRangeSize({ x: 1, y: 10.00001, z: 1 }), true);

const group = object("group", { x: 120, y: 0, z: 0 }, { x: 12, y: 12, z: 12 });
enforceConstraints(group);
assert.equal(group.position.x, 120, "groups are editor containers and are not clamped directly");

console.log("PASS: position constraints, size warnings, and legacy sizes");
