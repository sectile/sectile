import assert from "node:assert/strict";
import test from "node:test";
import { createSSRApp, h } from "vue";
import { renderToString } from "vue/server-renderer";
import {
  DataGrid, DataTable, createTableData, createDataTableComponents, createDataGridComponents, createDataTreeGridComponents,
  createTabularSource, useDataTable, useDataGrid, useDataTreeGrid,
} from "@connextable/ui";

const request = {
  protocolVersion: 1,
  requestID: 3,
  queryRevision: 2,
  sourceGeneration: 1,
  expansionRevision: 4,
  columnSchemaRevision: 5,
  access: { kind: "page", page: 1, itemsPerPage: 4 },
};
const columns = [{ id: "name" }];
const rows = [
  { kind: "group", id: "team", parentGroupID: null, depth: 0, expanded: true, cells: { name: "Team" } },
  { kind: "leaf", id: "person", parentGroupID: "team", depth: 1, cells: { name: "Ada" } },
];
const context = { signal: new AbortController().signal };

test("a synchronous source preserves request identity and counts group and leaf rows correctly", () => {
  const source = createTabularSource({ columns, source: { read: () => ({ rows }) } });
  assert.deepEqual(source(request, context), {
    protocolVersion: 1,
    requestID: 3,
    queryRevision: 2,
    sourceGeneration: 1,
    expansionRevision: 4,
    viewRevision: 3,
    access: { kind: "page", page: 1, itemsPerPage: 4 },
    rows,
    columnSchema: { revision: 5, columns, headers: [] },
    matchingLeafCount: { kind: "known", value: 1 },
    visibleRowCount: { kind: "known", value: 2 },
    removedRowIDs: [],
  });
});

test("an asynchronous source forwards requests and supports counts larger than the loaded page", async () => {
  const source = createTabularSource({
    columns,
    source: {
      async read(input, { signal }) {
        assert.equal(input, request);
        assert.equal(signal, context.signal);
        return { rows, matchingLeafCount: "unknown", visibleRowCount: 16, removedRowIDs: ["former"] };
      },
    },
  });
  const result = await source(request, context);
  assert.deepEqual(result.matchingLeafCount, { kind: "unknown" });
  assert.deepEqual(result.visibleRowCount, { kind: "known", value: 16 });
  assert.deepEqual(result.removedRowIDs, ["former"]);
});

test("local tables and grids render the first page and custom cells on the server", async () => {
  const data = createTableData({
    columns: [{ id: "name", label: "Name" }],
    rows: [
      { id: "ada", cells: { name: "Ada" } },
      { id: "grace", cells: { name: "Grace" } },
    ],
  });
  for (const component of [DataTable, DataGrid]) {
    const app = createSSRApp({
      render: () => h(component, { data, label: "People", pageSize: 1 }, {
        cell: ({ value }) => h("strong", value),
      }),
    });
    const html = await renderToString(app);
    assert.match(html, /<strong>Ada<\/strong>/);
    assert.doesNotMatch(html, /Grace/);
  }
});

test("the styled tree grid projects a remote group aggregate through Sectile", async () => {
  const html = await renderToString(createSSRApp({
    setup() {
      const tree = useDataTreeGrid({ defaultRowSelection: { kind: "explicit-rows", rowIDs: ["outside", "inside"] } });
      const Grid = createDataTreeGridComponents(tree);
      const { sourceGeneration, queryRevision, rowSelectionRevision } = tree.getSnapshot().tabular.state;
      const membershipRevision = 1;
      tree.dispatch({ type: "sync-group-membership-revision", sourceGeneration, queryRevision, membershipRevision });
      const target = { kind: "group-leaves", groupID: "team" };
      const groupSelection = {
        scope: { groupID: target.groupID, sourceGeneration, queryRevision, rowSelectionRevision, membershipRevision },
        totalLeafCount: 2,
        selectedLeafCount: 1,
      };
      return () => h(Grid.Provider, null, () => h(Grid.Root, null, () => [
        h(Grid.BulkSelectionControl, { id: "current-group", target, groupSelection }),
        h(Grid.BulkSelectionControl, { id: "pending-group", target, groupSelection: null }),
      ]));
    },
  }));

  const control = id => html.match(new RegExp(`<button\\b[^>]*\\bid="${id}"[^>]*>`))?.[0];
  assert.match(control("current-group"), /aria-checked="mixed"/);
  assert.match(control("pending-group"), /aria-disabled="true"/);
});

test("table and grid parts cannot operate on another controller's provider", async () => {
  for (const [create, use] of [
    [createDataTableComponents, useDataTable], [createDataGridComponents, useDataGrid], [createDataTreeGridComponents, useDataTreeGrid],
  ]) {
    const warnings = [];
    async function render(mismatched) {
      const app = createSSRApp({
        setup() {
          const controller = use({});
          const owner = create(controller);
          const other = create(use({}));
          assert.equal(create(controller), owner);
          const child = mismatched ? other : owner;
          return () => h(owner.Provider, null, () => h(owner.Root, null, () => h(child.Header, null, () => "Header")));
        },
      });
      app.config.warnHandler = message => warnings.push(message);
      return renderToString(app);
    }
    assert.match(await render(false), /Header/);
    assert.deepEqual(warnings, []);
    await assert.rejects(render(true), /requires its Data(?:Table|Grid|TreeGrid) provider instance/);
    assert.ok(warnings.length > 0);
    assert.ok(warnings.every(message => message.startsWith("Unhandled error during execution of setup function")));
  }
});
