import assert from "node:assert/strict";
import { createHierarchyTools } from "../src/hierarchy-tools.js";

function object(name, isEditorObj = true) {
  return { name, userData: { isEditorObj }, parent: null };
}

function parentWith(...children) {
  const parent = {
    children: [],
    attach(child) {
      if (child.parent) {
        const oldIndex = child.parent.children.indexOf(child);
        if (oldIndex !== -1) child.parent.children.splice(oldIndex, 1);
      }
      child.parent = this;
      this.children.push(child);
    },
  };
  children.forEach((child) => parent.attach(child));
  return parent;
}

let refreshes = 0;
let commits = 0;
const { attachAtIndex, moveObjectInTree } = createHierarchyTools({
  refreshTree: () => { refreshes += 1; },
  commitState: () => { commits += 1; },
});

const first = object("first");
const internal = object("internal", false);
const second = object("second");
const parent = parentWith(first, internal, second);

attachAtIndex(second, parent, 0);
assert.deepEqual(parent.children.map((child) => child.name), ["second", "first", "internal"]);

const moveFirst = object("moveFirst");
const moveInternal = object("moveInternal", false);
const moveSecond = object("moveSecond");
const moveParent = parentWith(moveFirst, moveInternal, moveSecond);

moveObjectInTree(moveFirst, 1);
assert.deepEqual(moveParent.children.map((child) => child.name), ["moveSecond", "moveInternal", "moveFirst"]);
assert.equal(refreshes, 1);
assert.equal(commits, 1);

moveObjectInTree(moveSecond, -1);
assert.equal(refreshes, 1, "a move beyond the first item is ignored");
assert.equal(commits, 1);

console.log("PASS: hierarchy attachment and editor-only reordering");
