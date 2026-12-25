import assert from "node:assert/strict";
import { bindTransformInput, syncTransformFields } from "../src/transform-inputs.js";
import { createSceneSerializer } from "../src/scene-serialization.js";
import { parseSceneFile } from "../src/scene-loading.js";

const root = { userData: {} };
const object = {
  uuid: "cube",
  name: "Cube",
  parent: root,
  userData: { isEditorObj: true, type: "cube", color: "#dddddd" },
  position: { x: 0, y: 0, z: 0 },
  scale: { x: 1, y: 1, z: 1 },
  rotation: { x: 0, y: 0, z: 0 },
};
const { serialize } = createSceneSerializer({
  world: { traverse: (visit) => visit(object) },
  getGlobals: () => ({}),
});
const elements = {};
const document = { activeElement: null, getElementById: (id) => elements[id] };
let saved;

function bind(prefix, axis, model, toModel = Number, fromModel = Number) {
  const field = {
    value: "",
    get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); },
  };
  const slider = {
    set value(value) { this.valueAsNumber = Math.round(value * 10) / 10; },
  };
  elements[prefix + axis + "_n"] = field;
  elements[prefix + axis + "_s"] = slider;
  bindTransformInput({
    field, slider,
    apply(value) {
      model[axis] = toModel(value);
      syncTransformFields(document, prefix, { [axis]: fromModel(model[axis]) }, [axis]);
    },
    preview: () => true,
    commit: () => { saved = serialize(); },
  });
  return { field, slider };
}

const x = bind("p", "x", object.position);
const y = bind("p", "y", object.position);
const width = bind("s", "x", object.scale);
const angle = bind("r", "x", object.rotation, (v) => v * Math.PI / 180, (v) => v * 180 / Math.PI);

function enter(field, value) {
  document.activeElement = field;
  field.value = value;
  field.oninput();
  document.activeElement = null;
  field.onchange();
}

enter(x.field, "0.25");
assert.equal(x.slider.valueAsNumber, 0.3);
assert.equal(Number(x.field.value), 0.25);
enter(angle.field, "12.345678");
enter(y.field, "0.123456");

document.activeElement = width.field;
width.field.value = "1.275";
width.field.oninput();
y.field.value = "4.234567";
width.field.onchange();
assert.equal(y.field.value, "4.234567");
assert.equal(width.field.onblur, undefined);
assert.equal(parseSceneFile(saved).objects[0].pos[1], 0.123456);
y.field.oninput();
y.field.onchange();

const [reopened] = parseSceneFile(saved).objects;
assert.deepEqual(reopened.pos, [0.25, 4.234567, 0]);
assert.deepEqual(reopened.scl, [1.275, 1, 1]);
assert.ok(Math.abs(reopened.rot[0] * 180 / Math.PI - 12.345678) < 1e-12);
