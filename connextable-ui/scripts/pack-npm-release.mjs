import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [destination] = process.argv.slice(2);
assert(destination, "Usage: node scripts/pack-npm-release.mjs <artifact-directory>");

const directory = resolve(destination);
const packageRoot = new URL("../packages/ui/", import.meta.url);
const workspace = new URL("../", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("package.json", packageRoot), "utf8"))
const { name, version } = manifest
const { GITHUB_REPOSITORY, GITHUB_SHA } = process.env;
if (GITHUB_REPOSITORY || GITHUB_SHA) {
  assert(GITHUB_REPOSITORY && GITHUB_SHA, "Both GitHub source fields must be present.");
  const git = args => execFileSync("git", args, { cwd: workspace, encoding: "utf8" }).trim();
  assert.equal(git(["rev-parse", "HEAD"]), GITHUB_SHA, "The package must be sealed against the workflow checkout.");
  assert.equal(git(["status", "--porcelain"]), "", "The workflow checkout must be clean before packing.");
}
mkdirSync(directory, { recursive: true });
const tarball = join(directory, `connextable-ui-${version}.tgz`);
execFileSync("pnpm", ["pack", "--silent", "--out", tarball], { cwd: packageRoot, stdio: "inherit" });

const files = new Set(execFileSync("tar", ["-tf", tarball], { encoding: "utf8" }).trim().split("\n"));
const packed = JSON.parse(execFileSync("tar", ["-xOf", tarball, "package/package.json"], { encoding: "utf8" }));
assert.equal(packed.name, name);
assert.equal(packed.version, version);
assert.equal(packed.license, "Apache-2.0");
assert.equal(packed.publishConfig.access, "public");
assert.equal(packed.publishConfig.registry, "https://registry.npmjs.org/");
assert.deepEqual(packed.exports, manifest.exports)

const exportTargets = Object.values(packed.exports).flatMap(target =>
  typeof target === "string" ? [target] : Object.values(target),
)
for (const target of [
  ...exportTargets,
  "./dist/auto.imports.js",
  "./dist/public.registry.json",
  "./dist/style.manifest.json",
  "./README.md",
  "./LICENSE",
  "./NOTICE",
]) {
  assert(files.has(`package/${target.slice(2)}`), `Missing packed file: ${target}`);
}
for (const [dependency, range] of Object.entries({ ...packed.dependencies, ...packed.peerDependencies })) {
  assert(!/^(?:catalog|workspace|link|file):/.test(range), `Unresolved dependency: ${dependency}@${range}`);
}

const consumer = mkdtempSync(join(tmpdir(), "connextable-ui-consumer-"));
const styleFixtures = ["CustomerPicker.vue", "StyleConsumer.vue"].map(file =>
  fileURLToPath(new URL(`./fixtures/npm-types/app/${file}`, import.meta.url)),
);
try {
  execFileSync("npm", [
    "install", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock",
    "--registry=https://registry.npmjs.org/", tarball,
  ], { cwd: consumer, stdio: "inherit" });
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { readFile } from "node:fs/promises";
    import * as ui from "@connextable/ui";
    import { checkStyleFiles } from "@connextable/ui/style-check";
    import vitePlugin from "@connextable/ui/vite";
    import vuePlugin from "@connextable/ui/vue";
    import { parse } from "postcss";
    import { createSSRApp, h } from "vue";
    import { renderToString } from "vue/server-renderer";
    assert(ui.Button);
    assert(!Object.keys(ui).some(name => /^(?:UI|createUI)[A-Z]/.test(name)));
    const app = createSSRApp({}).use(vuePlugin);
    assert.equal(app.component("UIButton"), ui.Button);
    assert.equal(app.component("UIDataTable"), ui.DataTable);
    const palette = await renderToString(createSSRApp({
      render: () => h(ui.CommandPalette, {
        groups: [{ id: "pages", label: "Pages", items: [{ id: "guide", label: "Guide", href: "/guide" }] }],
        modelValue: "Gui", clearable: true, clearLabel: "Clear search",
      }, {
        option: ({ item, bindings }) => h("a", { ...bindings, href: item.href }, item.label),
        footer: ({ selected, select }) => h("button", { onClick: select }, "Open " + selected?.label),
      }),
    }));
    const activeOption = palette.match(/aria-activedescendant="([^"]+)"/)?.[1];
    assert.ok(activeOption, "The active result is announced by the search input");
    const link = palette.match(/<a [^>]*>/)?.[0];
    assert.ok(link, "The custom result is rendered as a link");
    for (const attribute of ['id="' + activeOption + '"', 'role="option"', 'aria-selected="true"', 'href="/guide"']) {
      assert.ok(link.includes(attribute), attribute);
    }
    assert.match(palette, /aria-label="Clear search"/);
    assert.ok(palette.includes(">Open Guide</button>"));
    const custom = createSSRApp({}).use(vuePlugin, { prefix: "App" });
    assert.equal(custom.component("AppButton"), ui.Button);
    assert.equal(custom.component("UIButton"), undefined);
    const disabled = createSSRApp({}).use(vuePlugin, { components: false });
    assert.equal(disabled.component("UIButton"), undefined);
    assert.equal(typeof ui.useScrollSpy, "function");
    assert.equal(typeof vitePlugin, "function");
    assert((await vitePlugin({ components: false, composables: false, utilities: false, dts: false }))
      .some(plugin => plugin?.name === "connextable-ui"));
    for (const specifier of ["nuxt/kit", "@nuxt/kit", "@nuxt/schema", "vite"]) {
      assert.throws(() => import.meta.resolve(specifier), { code: "ERR_MODULE_NOT_FOUND" });
    }
    const manifest = new URL("./auto.imports.js", import.meta.resolve("@connextable/ui/vite"));
    const { default: names } = await import(manifest.href);
    const registry = JSON.parse(await readFile(new URL("./public.registry.json", manifest)));
    assert.deepEqual(names.components.toSorted(), Object.keys(registry.components).toSorted());
    assert.deepEqual(names.composables.toSorted(), registry.composables.toSorted());
    assert.deepEqual(Object.keys(ui).toSorted(), [
      ...names.components, ...names.composables, ...registry.utilities, ...Object.keys(registry.factories),
    ].toSorted());
    assert.deepEqual(checkStyleFiles(process.argv.slice(1)), []);
    const stylesheet = await readFile(new URL(import.meta.resolve("@connextable/ui/styles.css")), "utf8");
    assert.match(stylesheet, /@layer\\s+ui\\.base\\s*\\{/, "styles.css must include the app-wide browser baseline");
    assert((await readFile(new URL(import.meta.resolve("@connextable/ui/base.css")))).length > 0);

    const dashboard = await renderToString(createSSRApp({
      render: () => h(ui.Dashboard, null, {
        sidebar: () => h(ui.DashboardSidebar, { label: "Service" }, () =>
          h(ui.DashboardNavItem, { label: "Home", href: "/" })),
        default: () => h(ui.DashboardPanel, null, {
          sidebar: () => h(ui.DashboardSidebar, { label: "Section" }, () =>
            h(ui.DashboardNavItem, null, () => h(ui.Anchor, { href: "/guide", current: "page" }, () => "Guide"))),
          default: () => h(ui.NavigationMenu, {
            items: [{ id: "topics", label: "Topics", href: "/topics" }],
          }),
        }),
      }),
    }));
    assert.match(dashboard, /<a\\b[^>]*\\saria-current="page"/, "Custom navigation links announce the current page");
    const navItem = /<div\\b[^>]*\\bui-dashboard-nav-item__entry\\b[^>]*>/.exec(dashboard)?.[0] ?? "";
    const scopes = navItem.match(/\\bdata-v-[a-f\\d]{8}\\b/g) ?? [];
    assert(scopes.some(scope => stylesheet.includes(".ui-dashboard-nav-item__entry[" + scope + "]")),
      "Installed navigation markup must match its scoped package styles");

    const css = parse(stylesheet);
    function sidebarSurface(selector) {
      let value;
      css.walkDecls("--ui-dashboard-sidebar-default-background", declaration => {
        if (declaration.parent?.selector?.startsWith(selector)) value ??= declaration.value;
      });
      return value;
    }
    const serviceSurface = sidebarSurface(".ui-dashboard__sidebar[");
    const sectionSurface = sidebarSurface(".ui-dashboard-panel__sidebar[");
    assert(serviceSurface && sectionSurface && serviceSurface !== sectionSurface, "Dashboard navigation surfaces are distinct by default");

    let navigationPress = false;
    css.walkDecls(/^background(?:-color)?$/, declaration => {
      const selector = declaration.parent?.selector ?? "";
      if (selector.startsWith(":where([data-scope=navigation-menu])[data-part=item]:active")
        && declaration.value === "var(--ui-color-surface-active)") navigationPress = true;
    });
    assert(navigationPress, "NavigationMenu provides pressed feedback in the installed stylesheet");
  `, ...styleFixtures], { cwd: consumer, stdio: "inherit" });
} finally {
  rmSync(consumer, { recursive: true, force: true });
}

const integrity = `sha512-${createHash("sha512").update(readFileSync(tarball)).digest("base64")}`;
if (GITHUB_REPOSITORY) {
  writeFileSync(join(directory, "artifacts.json"), JSON.stringify({
    schema: 1,
    source: { repository: GITHUB_REPOSITORY, commit: GITHUB_SHA },
    packages: [{ name, version, tarball: basename(tarball), integrity }],
  }, null, 2) + "\n");
}
console.log(`${name}@${version} ${integrity}\n${tarball}`);
