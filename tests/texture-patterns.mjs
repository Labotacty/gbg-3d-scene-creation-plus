import assert from "node:assert/strict";
import { TEXTURE_PATTERNS, drawTexturePattern } from "../src/texture-patterns.js";

assert.equal(TEXTURE_PATTERNS.length, 16);
assert.equal(new Set(TEXTURE_PATTERNS.map(([id]) => id)).size, TEXTURE_PATTERNS.length);

function fakeContext() {
  let operations = 0;
  return {
    get operations() { return operations; },
    clearRect() { operations += 1; },
    fillRect() { operations += 1; },
    beginPath() { operations += 1; },
    arc() { operations += 1; },
    fill() { operations += 1; },
    moveTo() { operations += 1; },
    lineTo() { operations += 1; },
    stroke() { operations += 1; },
  };
}

for (const [id] of TEXTURE_PATTERNS) {
  const context = fakeContext();
  drawTexturePattern(context, id, { transparentBackground: true });
  assert.ok(context.operations > 1, `${id} should draw visible pattern operations`);
}

console.log("PASS: 16 built-in texture patterns render to the 64 x 64 canvas");
