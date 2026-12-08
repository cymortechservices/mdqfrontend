import { test } from "node:test";
import assert from "node:assert/strict";
import { isTheme, DEFAULT_THEME, THEMES, THEME_STORAGE_KEY } from "../src/features/theme/theme";
import { isCalmRoute } from "../src/features/theme/FestiveAtmosphere";

test("theme model: festive default, two themes, validation", () => {
  assert.equal(DEFAULT_THEME, "festive");
  assert.deepEqual([...THEMES], ["festive", "original"]);
  assert.equal(THEME_STORAGE_KEY, "mdq-theme");
  assert.ok(isTheme("original") && isTheme("festive"));
  assert.ok(!isTheme("dark") && !isTheme(null) && !isTheme(undefined));
});

test("calm routes disable festive effects", () => {
  assert.ok(isCalmRoute("/examinterface"));
  assert.ok(!isCalmRoute("/portal") && !isCalmRoute("/examroom") && !isCalmRoute("/"));
});
