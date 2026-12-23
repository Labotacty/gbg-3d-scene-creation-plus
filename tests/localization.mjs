import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  TRANSLATIONS,
  createLocalizer,
  formatMessage,
  translateMessage,
} from "../src/localization.js";

assert.equal(DEFAULT_LOCALE, "ja");
assert.deepEqual(SUPPORTED_LOCALES, ["ja", "en"]);
assert.deepEqual(
  Object.keys(TRANSLATIONS.ja).sort(),
  Object.keys(TRANSLATIONS.en).sort(),
  "Japanese and English dictionaries must contain the same keys",
);
assert.equal(formatMessage("{count} / {name}", { count: 3, name: "Cube" }), "3 / Cube");
assert.equal(translateMessage("ja", "file.openScene"), "シーンを開く");
assert.equal(translateMessage("en", "file.openScene"), "Open Scene");
assert.equal(
  translateMessage("ja", "selection.count", { count: 2 }),
  "2個を選択中 — ギズモまたは変形値でまとめて編集できます。",
);

const template = await readFile(new URL("../src/index.template.html", import.meta.url), "utf8");
const markupKeys = [
  ...template.matchAll(
    /data-i18n(?:-(?:title|placeholder|aria-label|alt))?="([^"]+)"/g,
  ),
].map((match) => match[1]);
const runtimeKeys = [...template.matchAll(/\btr\(\s*"([^"]+)"/g)].map(
  (match) => match[1],
);
for (const key of new Set([...markupKeys, ...runtimeKeys])) {
  if (key.endsWith(".")) continue;
  assert.ok(TRANSLATIONS.ja[key], "Japanese translation missing: " + key);
  assert.ok(TRANSLATIONS.en[key], "English translation missing: " + key);
}
for (const key of [
  "common.on",
  "common.off",
  "hierarchy.visible",
  "hierarchy.hidden",
  "object.type.cube",
  "object.type.cylinder",
  "object.type.sphere",
  "object.type.group",
]) {
  assert.ok(TRANSLATIONS.ja[key], "Japanese dynamic translation missing: " + key);
  assert.ok(TRANSLATIONS.en[key], "English dynamic translation missing: " + key);
}

const translatedElement = {
  dataset: { i18n: "file.openScene" },
  textContent: "",
};
const languageSelect = { value: "" };
const fakeDocument = {
  documentElement: { lang: "en" },
  querySelectorAll(selector) {
    return selector === "[data-i18n]" ? [translatedElement] : [];
  },
  getElementById(id) {
    return id === "language-select" ? languageSelect : null;
  },
};
const saved = new Map();
const fakeStorage = {
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
};
const localizer = createLocalizer({
  document: fakeDocument,
  storage: fakeStorage,
});
assert.equal(fakeDocument.documentElement.lang, "ja");
assert.equal(translatedElement.textContent, "シーンを開く");
assert.equal(languageSelect.value, "ja");
localizer.setLocale("en");
assert.equal(fakeDocument.documentElement.lang, "en");
assert.equal(translatedElement.textContent, "Open Scene");
assert.equal(saved.get("gbg_editor_locale"), "en");

console.log("PASS: Japanese-first localization, English switching, and translation coverage");
