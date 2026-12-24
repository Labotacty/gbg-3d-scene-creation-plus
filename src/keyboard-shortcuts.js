/** Keyboard commands that do not depend on the DOM or Three.js directly. */
export function createKeyboardShortcuts({
  isTyping,
  hasSelection,
  undo,
  redo,
  duplicate,
  remove,
  setToolMode,
  focus,
}) {
  function handleKeyDown(event) {
    if (isTyping()) return;

    const key = event.key.toLowerCase();
    const modifier = event.ctrlKey || event.metaKey;

    if (modifier && key === "z") {
      event.preventDefault();
      undo();
      return;
    }
    if (modifier && key === "y") {
      event.preventDefault();
      redo();
      return;
    }
    if (modifier && key === "d") {
      event.preventDefault();
      duplicate();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && hasSelection()) {
      event.preventDefault();
      remove();
      return;
    }

    const modes = { "1": "translate", m: "translate", "2": "rotate", r: "rotate", "3": "scale", s: "scale" };
    if (modes[key]) {
      setToolMode(modes[key]);
      return;
    }
    if (key === "f" && hasSelection()) {
      event.preventDefault();
      focus();
    }
  }

  return { handleKeyDown };
}
