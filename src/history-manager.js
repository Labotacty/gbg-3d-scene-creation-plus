/** Bounded scene-history manager used by Undo/Redo. */
export function createHistoryManager({
  capture,
  restore,
  beforeCommit,
  afterCommit,
  canCommit,
  maxEntries = 30,
}) {
  const entries = [];
  let pointer = -1;

  function commitState() {
    if (!canCommit()) return;

    beforeCommit();
    if (pointer < entries.length - 1) entries.splice(pointer + 1);
    entries.push(capture());
    if (entries.length > maxEntries) entries.shift();
    else pointer += 1;
    afterCommit();
  }

  function undo() {
    if (pointer <= 0) return;
    pointer -= 1;
    restore(entries[pointer]);
  }

  function redo() {
    if (pointer >= entries.length - 1) return;
    pointer += 1;
    restore(entries[pointer]);
  }

  return { commitState, undo, redo };
}
