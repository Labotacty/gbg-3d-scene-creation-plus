import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const namedHtml = await readFile("index.html", "utf8");

assert.equal(namedHtml.includes("/* __"), false, "no build placeholders reach the distributable");
assert.match(namedHtml, /<style>[\s\S]+\.sidebar[\s\S]+<\/style>/, "styles are embedded");
assert.match(namedHtml, /function createHistoryManager/, "history module is embedded");
assert.match(namedHtml, /function createKeyboardShortcuts/, "keyboard module is embedded");
assert.match(namedHtml, /function createLocalizer/, "localization module is embedded");
assert.match(namedHtml, /function createGameCameraRig/, "game camera module is embedded");
assert.match(namedHtml, /<html lang="ja">/, "Japanese is the default language");

console.log("PASS: standalone build output is complete and synchronized");
