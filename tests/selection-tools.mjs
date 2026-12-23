import assert from "node:assert/strict";
import { createSelectionTools } from "../src/selection-tools.js";

function node(type, children = []) {
  const value = { userData: { isEditorObj: true, type }, children };
  value.traverse = (visitor) => {
    visitor(value);
    children.forEach((child) => child.traverse(visitor));
  };
  return value;
}

const firstCube = node("cube");
const secondCube = node("cube");
const group = node("group", [firstCube, secondCube]);
const helperGroup = { children: [], clear() {} };

const selectedObjects = new Set([group, firstCube]);
const tools = createSelectionTools({
  THREE: {},
  selectedObjects,
  helperGroup,
  getPrimarySelection: () => firstCube,
});

assert.equal(tools.hasMultipleSelection(), true);
assert.deepEqual(
  tools.getBatchTargets(),
  [firstCube, secondCube],
  "a selected group expands to its editable children without duplicating a selected child",
);

selectedObjects.clear();
selectedObjects.add(secondCube);
assert.equal(tools.hasMultipleSelection(), false);
assert.deepEqual(tools.getBatchTargets(), [secondCube]);

console.log("PASS: multi-selection target expansion and deduplication");
