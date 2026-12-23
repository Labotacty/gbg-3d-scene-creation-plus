/** Position-based layout helpers for a set of editor objects. */
export function createArrangementTools({ constrain }) {
  function align(objects, axis, anchor) {
    if (objects.length < 2) return false;
    const target = anchor.position[axis];

    objects.forEach((object) => {
      object.position[axis] = target;
      constrain(object);
    });
    return true;
  }

  function distribute(objects, axis) {
    if (objects.length < 3) return false;
    const ordered = [...objects].sort((first, second) => first.position[axis] - second.position[axis]);
    const start = ordered[0].position[axis];
    const end = ordered[ordered.length - 1].position[axis];
    const step = (end - start) / (ordered.length - 1);

    ordered.forEach((object, index) => {
      object.position[axis] = start + step * index;
      constrain(object);
    });
    return true;
  }

  function mirrorAcrossAnchor(objects, axis, anchor) {
    if (objects.length === 0) return false;
    objects.forEach((object) => {
      const mirrored = 2 * anchor.position[axis] - object.position[axis];
      object.position[axis] = Object.is(mirrored, -0) ? 0 : mirrored;
      constrain(object);
    });
    return true;
  }

  function linearOffsets(total, step) {
    return Array.from({ length: Math.max(0, total - 1) }, (_, index) => step * (index + 1));
  }

  function circularAngles(total) {
    return Array.from(
      { length: Math.max(0, total - 1) },
      (_, index) => ((index + 1) / total) * Math.PI * 2,
    );
  }

  function faceSnapOffset(anchorBounds, targetBounds, axis) {
    const beforeAnchor = anchorBounds.min[axis] - targetBounds.max[axis];
    const afterAnchor = anchorBounds.max[axis] - targetBounds.min[axis];
    return Math.abs(beforeAnchor) <= Math.abs(afterAnchor) ? beforeAnchor : afterAnchor;
  }

  return {
    align,
    distribute,
    mirrorAcrossAnchor,
    linearOffsets,
    circularAngles,
    faceSnapOffset,
  };
}
