import assert from "node:assert/strict";
import { createKeyboardShortcuts } from "../src/keyboard-shortcuts.js";

let typing = false;
let selected = true;
const calls = [];
const handler = createKeyboardShortcuts({
  isTyping: () => typing,
  hasSelection: () => selected,
  undo: () => calls.push("undo"),
  redo: () => calls.push("redo"),
  duplicate: () => calls.push("duplicate"),
  remove: () => calls.push("remove"),
  setToolMode: (mode) => calls.push(mode),
  focus: () => calls.push("focus"),
}).handleKeyDown;

function keyEvent(key, options = {}) {
  let prevented = false;
  handler({
    key,
    ctrlKey: false,
    metaKey: false,
    preventDefault: () => { prevented = true; },
    ...options,
  });
  return prevented;
}

assert.equal(keyEvent("z", { ctrlKey: true }), true);
assert.equal(keyEvent("d", { ctrlKey: true }), true);
assert.equal(keyEvent("Delete"), true);
assert.equal(keyEvent("F"), true);
keyEvent("m");
keyEvent("2");
assert.deepEqual(calls, ["undo", "duplicate", "remove", "focus", "translate", "rotate"]);

typing = true;
keyEvent("F");
assert.equal(calls.includes("focus"), true, "typing does not add a new shortcut action");
assert.equal(calls.filter((call) => call === "focus").length, 1);

selected = false;
typing = false;
assert.equal(keyEvent("Delete"), false);
assert.equal(keyEvent("F"), false);

console.log("PASS: keyboard shortcuts and input protection");
