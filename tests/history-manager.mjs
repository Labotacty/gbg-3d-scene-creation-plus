import assert from "node:assert/strict";
import { createHistoryManager } from "../src/history-manager.js";

let state = "initial";
let commits = 0;
let saves = 0;

const history = createHistoryManager({
  capture: () => state,
  restore: (snapshot) => {
    state = snapshot;
  },
  beforeCommit: () => {
    commits += 1;
  },
  afterCommit: () => {
    saves += 1;
  },
  canCommit: () => true,
  maxEntries: 3,
});

history.commitState();
state = "first";
history.commitState();
state = "second";
history.commitState();

history.undo();
assert.equal(state, "first", "undo restores the preceding state");
history.redo();
assert.equal(state, "second", "redo restores the following state");

history.undo();
state = "branch";
history.commitState();
history.redo();
assert.equal(state, "branch", "a new commit discards redo history");

state = "third";
history.commitState();
state = "fourth";
history.commitState();
history.undo();
history.undo();
history.undo();
assert.equal(state, "branch", "history retains only the configured newest entries");
assert.equal(commits, 6, "each commit runs pre-commit work once");
assert.equal(saves, 6, "each commit runs post-commit work once");

console.log("PASS: history manager undo, redo, branching, and limit");
