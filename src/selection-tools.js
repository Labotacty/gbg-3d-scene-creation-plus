/**
 * Selection-only Three.js helpers.
 * UI state remains in the editor template; this module owns selected-target
 * expansion and the oriented outlines rendered in the viewport.
 */
export function createSelectionTools({
  THREE,
  selectedObjects,
  helperGroup,
  getPrimarySelection,
}) {
  function hasMultipleSelection() {
    return selectedObjects.size > 1;
  }

  function getBatchTargets() {
    const targets = new Set();
    for (const object of selectedObjects) {
      if (object.userData.type === "group") {
        object.traverse((child) => {
          if (child.userData.isEditorObj && child.userData.type !== "group") {
            targets.add(child);
          }
        });
      } else {
        targets.add(object);
      }
    }
    return [...targets];
  }

  function updateSelectionHelperTransforms() {
    for (const helper of helperGroup.children) {
      const target = helper.userData.selectionTarget;
      const center = helper.userData.selectionCenter;
      target.updateMatrixWorld();
      helper.matrix.multiplyMatrices(
        target.matrixWorld,
        new THREE.Matrix4().makeTranslation(center.x, center.y, center.z),
      );
    }
  }

  function clearHelpers() {
    for (const helper of helperGroup.children) {
      helper.geometry.dispose();
      helper.material.dispose();
    }
    helperGroup.clear();
  }

  function updateSelectionHelpers() {
    clearHelpers();
    const primary = getPrimarySelection();

    for (const target of getBatchTargets()) {
      if (!target.geometry) continue;
      const color = hasMultipleSelection() && target !== primary ? 0x00ffff : 0xffaa00;
      target.geometry.computeBoundingBox();

      const box = target.geometry.boundingBox;
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const helper = new THREE.LineSegments(
        new THREE.EdgesGeometry(
          new THREE.BoxGeometry(
            Math.max(size.x, 0.001),
            Math.max(size.y, 0.001),
            Math.max(size.z, 0.001),
          ),
        ),
        new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }),
      );

      helper.matrixAutoUpdate = false;
      helper.renderOrder = 999;
      helper.userData.selectionTarget = target;
      helper.userData.selectionCenter = center;
      helperGroup.add(helper);
    }
    updateSelectionHelperTransforms();
  }

  return {
    hasMultipleSelection,
    getBatchTargets,
    updateSelectionHelpers,
    updateSelectionHelperTransforms,
  };
}
