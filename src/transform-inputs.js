/** Connect one numeric field to its slider without copying the slider's rounded value back. */
export function bindTransformInput({ slider, field, apply, preview, commit }) {
  slider.oninput = () => apply(slider.valueAsNumber);
  slider.onchange = commit;
  field.oninput = () => {
    if (preview() && Number.isFinite(field.valueAsNumber)) apply(field.valueAsNumber);
  };
  field.onchange = () => {
    if (!Number.isFinite(field.valueAsNumber)) return;
    apply(field.valueAsNumber);
    commit();
  };
}

export function syncTransformFields(document, prefix, values, axes = ["x", "y", "z"]) {
  for (const axis of axes) {
    const id = prefix + axis;
    const field = document.getElementById(id + "_n");
    document.getElementById(id + "_s").value = values[axis];
    if (document.activeElement !== field) field.value = values[axis];
  }
}
