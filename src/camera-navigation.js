/** Stable camera-view presets that keep OrbitControls on a single Y-up axis. */
export const CAMERA_VIEW_DIRECTIONS = Object.freeze({
  top: [0, 1, 0.000001],
  front: [0, 0, 1],
  back: [0, 0, -1],
  left: [-1, 0, 0],
  right: [1, 0, 0],
});

export function getCameraViewDirection(view) {
  const direction = CAMERA_VIEW_DIRECTIONS[view];
  if (!direction) throw new Error(`Unknown camera view: ${view}`);
  return [...direction];
}

export function settleOrbitAfterCameraSnap(orbit) {
  const damping = orbit.enableDamping;
  orbit.enableDamping = false;
  try {
    orbit.update();
  } finally {
    orbit.enableDamping = damping;
  }
}
