// Bundle source/{main.js,style.css} into a single importable JSON extension.
// Run with: node extensions/prompt-editor/build.mjs
import { readFileSync, writeFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const here = dirname(fileURLToPath(import.meta.url));
const js = readFileSync(join(here, "source/main.js"), "utf8");
const css = readFileSync(join(here, "source/style.css"), "utf8");

const bundle = {
  name: "Prompt Editor",
  description: "Edit registered prompt-override keys (default-vs-override, preview, reset).",
  css,
  js,
};

writeFileSync(join(here, "prompt-editor.json"), JSON.stringify(bundle, null, 2));
console.log("Wrote prompt-editor.json (" + (js.length + css.length) + " chars of source).");
