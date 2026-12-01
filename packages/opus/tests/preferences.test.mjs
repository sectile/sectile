import assert from "node:assert/strict";
import test from "node:test";
import { providePreferences, usePreference } from "@connextable/ui";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";

const collapsed = {
  key: "sidebar-collapsed",
  defaultValue: () => false,
  validate: value => typeof value === "boolean",
};

test("scoped preferences share a value and persist to independent keys", async () => {
  const saved = new Map([["docs:sidebar-collapsed", JSON.stringify({ version: 1, value: true })]]);
  const storage = {
    read: key => saved.get(key) ?? null,
    write: (key, value) => saved.set(key, value),
    remove: key => saved.delete(key),
  };
  let sidebar;
  let header;
  let workspace;
  let preview;
  const app = createSSRApp({
    setup() {
      sidebar = providePreferences({ namespace: "docs", storage }).usePreference(collapsed);
      return () => [h({
        setup() {
          header = usePreference(collapsed);
          return () => h("span", header.value.value ? "collapsed" : "expanded");
        },
      }), h({
        setup() {
          workspace = providePreferences({ namespace: "workspace" }).usePreference(collapsed);
          return () => null;
        },
      }), h({
        setup() {
          preview = providePreferences({ namespace: "preview", storage: false }).usePreference(collapsed);
          return () => null;
        },
      })];
    },
  });

  assert.match(await renderToString(app), /<span>collapsed<\/span>/);
  assert.equal(header.value.value, true);
  assert.equal(workspace.value.value, false);
  assert.equal(preview.value.value, false);

  workspace.value.value = true;
  preview.value.value = true;
  sidebar.reset();

  assert.equal(header.value.value, false);
  assert.equal(workspace.value.value, true);
  assert.deepEqual([...saved], [["docs:workspace:sidebar-collapsed", '{"version":1,"value":true}']]);
});

test("invalid or unavailable preference storage leaves each app usable", async () => {
  async function renderPreference(read) {
    let preference;
    const app = createSSRApp({
      setup() {
        preference = providePreferences({
          namespace: "docs",
          storage: {
            read,
            write() { throw new Error("Unavailable"); },
            remove() { throw new Error("Unavailable"); },
          },
        }).usePreference(collapsed);
        return () => h("span", String(preference.value.value));
      },
    });
    assert.equal(await renderToString(app), "<span>false</span>");
    return preference;
  }

  const broken = await renderPreference(() => { throw new Error("Unavailable"); });
  broken.value.value = true;
  assert.equal(broken.value.value, true);
  const invalid = await renderPreference(() => '{"version":1,"value":"true"}');
  await renderPreference(() => '{"version":2,"value":true}');
  assert.equal(invalid.value.value, false);
  broken.reset();
  assert.equal(broken.value.value, false);
});
