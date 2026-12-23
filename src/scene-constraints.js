export function hasOutOfRangeSize({ x, y, z }) {
  return [x, y, z].some((size) =>
    !Number.isFinite(size) || size < 0.1 || size > 10,
  );
}

/** はじプロの位置制約。サイズは警告表示のみ。 */
export function createSceneConstraints({ THREE }) {
  function enforceConstraints(object) {
    if (!object || object.userData.type === "group") return;

    object.position.x = THREE.MathUtils.clamp(object.position.x, -100, 100);
    object.position.y = THREE.MathUtils.clamp(object.position.y, -100, 100);
    object.position.z = THREE.MathUtils.clamp(object.position.z, -100, 100);
  }

  return { enforceConstraints };
}
