import assert from "node:assert/strict";
import test from "node:test";
import { useDataSource } from "@connextable/ui";
import { effectScope, shallowRef } from "vue";

test("query ownership retains the previous projection but only commits the latest query", async () => {
  const requests = new Map();
  const source = useDataSource({
    read(query, { signal }) {
      return new Promise(resolve => { requests.set(query.term, { resolve, signal }); });
    },
  }, { initial: { query: { term: "" }, result: ["initial"] }, key: query => query.term });

  const first = source.request({ term: "a" });
  assert.equal(first, source.request({ term: "a" }));
  const latest = source.request({ term: "b" });
  assert.equal(requests.get("a").signal.aborted, true);
  assert.equal(source.snapshot.value.query.term, "b");
  assert.equal(source.snapshot.value.data.query.term, "");
  requests.get("b").resolve([]);
  assert.deepEqual(await latest, { status: "succeeded", result: [] });
  requests.get("a").resolve(["stale"]);
  assert.equal((await first).status, "canceled");
  assert.deepEqual(source.snapshot.value.data, { query: { term: "b" }, result: [] });
});

test("retry uses the failed input and source replacement discards previous data", async () => {
  const scope = effectScope();
  const error = new Error("offline");
  let attempts = 0;
  const resolver = shallowRef({ read() { if (++attempts === 1) throw error; } });
  const source = scope.run(() => useDataSource(resolver));
  assert.deepEqual(await source.request("a"), { status: "failed", error });
  assert.deepEqual(await source.retry(), { status: "succeeded", result: undefined });
  assert.deepEqual(source.snapshot.value.data, { query: "a", result: undefined });
  resolver.value = { read: () => "replacement" };
  assert.deepEqual(source.snapshot.value, { status: "idle" });
  scope.stop();
  assert.equal((await source.request("b")).status, "canceled");
});
