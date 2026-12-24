/** Parent/child ordering helpers shared by the hierarchy UI. */
export function createHierarchyTools({ refreshTree, commitState }) {
  function attachAtIndex(object, parent, index) {
    parent.attach(object);
    const children = parent.children;
    const currentIndex = children.indexOf(object);

    if (currentIndex < index) index -= 1;
    if (currentIndex === -1) return;

    children.splice(currentIndex, 1);
    const safeIndex = Math.max(0, Math.min(index, children.length));
    children.splice(safeIndex, 0, object);
  }

  function moveObjectInTree(object, direction) {
    const parent = object.parent;
    if (!parent) return;

    const children = parent.children;
    const currentIndex = children.indexOf(object);
    if (currentIndex === -1) return;

    let targetIndex = currentIndex + direction;
    while (
      targetIndex >= 0 &&
      targetIndex < children.length &&
      !children[targetIndex].userData.isEditorObj
    ) {
      targetIndex += direction;
    }

    if (targetIndex < 0 || targetIndex >= children.length) return;
    [children[currentIndex], children[targetIndex]] = [
      children[targetIndex],
      children[currentIndex],
    ];
    refreshTree();
    commitState();
  }

  return { attachAtIndex, moveObjectInTree };
}
