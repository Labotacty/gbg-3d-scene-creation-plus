export const GAME_CAMERA_ASPECT = 16 / 9;
export const GAME_CAMERA_DEFAULT = Object.freeze({
  pos: Object.freeze([0, 10, -10]),
  target: Object.freeze([0, 0, 0]),
  fovH: 90,
});

export function normalizeGameCamera(data) {
  const coordinate = (value, fallback) => Number.isFinite(value)
    ? Math.max(-100, Math.min(100, value))
    : fallback;
  const position = (key) => GAME_CAMERA_DEFAULT[key].map((fallback, axis) =>
    coordinate(data?.[key]?.[axis], fallback));
  return {
    pos: position("pos"),
    target: position("target"),
    fovH: Number.isFinite(data?.fovH)
      ? Math.max(1, Math.min(179, data.fovH))
      : GAME_CAMERA_DEFAULT.fovH,
  };
}

export function horizontalToVerticalFov(degrees) {
  return 2 * Math.atan(Math.tan(degrees * Math.PI / 360) / GAME_CAMERA_ASPECT) * 180 / Math.PI;
}

export function createGameCameraRig(THREE) {
  const camera = new THREE.PerspectiveCamera(1, GAME_CAMERA_ASPECT, 0.1, 1000);
  const frustumCamera = new THREE.PerspectiveCamera(1, GAME_CAMERA_ASPECT, camera.near, 40);
  const frustum = new THREE.CameraHelper(frustumCamera);
  frustum.frustumCulled = false;
  const guides = new THREE.Group();
  guides.add(frustum);

  const cameraMarker = new THREE.Mesh(
    new THREE.BoxGeometry(0.75, 0.55, 0.55),
    new THREE.MeshBasicMaterial({ color: 0xffb347 }),
  );
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.19, 0.32, 12), cameraMarker.material);
  lens.rotation.x = Math.PI / 2;
  lens.position.z = -0.38;
  cameraMarker.add(lens);
  const targetMarker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.4),
    new THREE.MeshBasicMaterial({ color: 0x68e8f0 }),
  );
  const markers = { pos: cameraMarker, target: targetMarker };
  guides.add(cameraMarker, targetMarker);

  const lookAt = new THREE.Vector3();
  const direction = new THREE.Vector3();
  function update({ pos, target, fovH }) {
    cameraMarker.position.set(pos[0], pos[1], -pos[2]);
    targetMarker.position.set(target[0], target[1], -target[2]);
    camera.position.copy(cameraMarker.position);
    lookAt.copy(targetMarker.position);
    direction.subVectors(lookAt, camera.position);
    if (direction.lengthSq() === 0) lookAt.z -= 1;
    // Choose a stable screen-up axis when looking straight up or down.
    const vertical = direction.x === 0 && direction.z === 0 && direction.y !== 0;
    camera.up.set(0, vertical ? 0 : 1, vertical ? Math.sign(direction.y) : 0);
    camera.lookAt(lookAt);
    cameraMarker.quaternion.copy(camera.quaternion);
    camera.fov = horizontalToVerticalFov(fovH);
    camera.updateProjectionMatrix();

    frustumCamera.position.copy(camera.position);
    frustumCamera.quaternion.copy(camera.quaternion);
    frustumCamera.fov = camera.fov;
    // Keep the guide near the subject while leaving the preview's draw distance intact.
    frustumCamera.far = Math.min(40, Math.max(8, direction.length() * 1.12));
    frustumCamera.updateMatrixWorld();
    frustumCamera.updateProjectionMatrix();
    frustum.update();
  }

  return { camera, guides, markers, update };
}
