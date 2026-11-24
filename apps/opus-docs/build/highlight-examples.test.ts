import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { highlightExampleCode } from "../app/utils/highlight-example-code.ts";
import { vueExampleCode } from "../app/utils/vue-example-code.ts";
import { formatExample } from "./highlight-examples.ts";

test("copyable examples exclude stylesheets and classes owned by the preview", async () => {
  const code = await formatExample(`
<template>
  <PlaygroundExample title="Preview">
    <div class="example-actions example-actions--footer demo">Content</div>
    <span class="example-label__detail">Detail</span>
    <template #footer>Preview output</template>
  </PlaygroundExample>
</template>
<style scoped src="./example-actions.css" />
<style src="./preview.css"></style>
<style scoped>.demo { max-block-size: 12rem; overflow: auto; }</style>
`);
  assert.doesNotMatch(code, /example-actions|example-label|preview\.css|PlaygroundExample|Preview output/);
  assert.match(code, /<div class="demo">\n    Content\n  <\/div>/);
  assert.match(code, /<span>\n    Detail\n  <\/span>/);
  assert.match(code, /max-block-size: 12rem/);
});

test("standalone example sources also drop preview layout classes", async () => {
  const code = await formatExample(`<template><div class="example-surface__bar">Content</div></template>
<style src = "./preview.css" />`);
  assert.match(code, /<div>\n    Content\n  <\/div>/);
  assert.doesNotMatch(code, /example-surface|<style/);
});

test("form examples can copy their result footer as standalone markup", async () => {
  const code = await formatExample(`
<template>
  <PlaygroundExample title="Preview" copy-footer>
    <UIForm />
    <template v-if="saved" #footer><output>Saved</output></template>
  </PlaygroundExample>
</template>`);
  assert.match(code, /<UIForm\s*\/>\s*<footer v-if="saved">\s*<output>\n      Saved\n    <\/output>/);
  assert.doesNotMatch(code, /copy-footer|PlaygroundExample/);
});

test("file examples put template tags on separate lines and preserve raw text", async () => {
  const code = await formatExample(`<script setup lang="ts">const label = "<i></i>";</script>
<template><div><UIButton :disabled="count > 2">{{ label }}</UIButton><section><UIInput /></section><br /><span></span><pre><code>  keep
 spaces</code></pre><textarea> keep spaces </textarea></div></template>`);

  assert.match(code, /const label = "<i><\/i>";/);
  assert.match(code, /    <UIButton :disabled="count > 2">\n      \{\{ label \}\}\n    <\/UIButton>\n    <section>\n      <UIInput \/>\n    <\/section>\n    <br \/>\n    <span>\n    <\/span>/);
  assert.match(code, /<pre><code>  keep\n spaces<\/code><\/pre>/);
  assert.match(code, /<textarea> keep spaces <\/textarea>/);
});

test("live example code puts both tags on separate lines for plain text", () => {
  const code = vueExampleCode("UIButton", {
    script: ['import { UIButton } from "@connextable/ui";'],
    attributes: {},
    children: ["저장"],
  });

  assert.match(code, /<template>\n  <UIButton>\n    저장\n  <\/UIButton>\n<\/template>$/);
});

test("Dashboard and Workspace code panels exclude wireframe styles and preview imports", async () => {
  const app = new URL("../app/", import.meta.url);
  for (const page of ["dashboard", "workspace"]) {
    const route = await readFile(new URL(`pages/components/${page}.vue`, app), "utf8");
    const sources = [...route.matchAll(/from "~\/([^"?]+)\?example-code&raw"/g)].map(([, path]) => path!);
    assert.ok(sources.length, page);
    for (const path of sources) {
      const code = await formatExample(await readFile(new URL(path, app), "utf8"));
      assert.match(code, /from "@connextable\/ui"/, path);
      assert.doesNotMatch(code, /<style\b|\bfrom\s+["'](?:[.~@]\/|\.\.\/)|WireframePlaceholder/, path);
    }
  }
});

test("example syntax colors can follow the docs theme without rewriting the code", async () => {
  const html = await highlightExampleCode("const count = 1", "typescript");
  assert.match(html, /--shiki-light:/);
  assert.match(html, /--shiki-dark:/);
  assert.equal(html.match(/<code>(.*)<\/code>/)?.[1]?.replace(/<[^>]*>/g, ""), "const count = 1");
});
