import assert from "node:assert/strict";
import {
  CAMERA_VIEW_DIRECTIONS,
  getCameraViewDirection,
  settleOrbitAfterCameraSnap,
} from "../src/camera-navigation.js";

assert.deepEqual(Object.keys(CAMERA_VIEW_DIRECTIONS), ["top", "front", "back", "left", "right"]);
assert.deepEqual(getCameraViewDirection("front"), [0, 0, 1]);
assert.equal(getCameraViewDirection("top")[1], 1);
assert.ok(getCameraViewDirection("top")[2] > 0, "top view avoids the exact OrbitControls pole");
assert.throws(() => getCameraViewDirection("bottom"), /Unknown camera view/);

const updates = [];
const orbit = {
  enableDamping: true,
  update() { updates.push(this.enableDamping); },
};
settleOrbitAfterCameraSnap(orbit);
assert.deepEqual(updates, [false]);
assert.equal(orbit.enableDamping, true);

console.log("PASS: camera presets preserve Y-up orbit control and clear damping inertia");
