import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { useCommandPalette, useDataSource } from "@connextable/ui";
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

test("an abort listener can replace the new reservation before it starts", async () => {
  const reads = [];
  let latest;
  const source = useDataSource({
    read(query, { signal }) {
      reads.push(query);
      if (query === "first") {
        signal.addEventListener("abort", () => { latest = source.request("latest"); }, { once: true });
      }
      return query;
    },
  });

  const first = source.request("first");
  const replaced = source.request("replaced");
  assert.ok(latest);
  assert.deepEqual(reads, ["first", "latest"]);
  assert.equal((await first).status, "canceled");
  assert.equal((await replaced).status, "canceled");
  assert.deepEqual(await latest, { status: "succeeded", result: "latest" });
  assert.deepEqual(source.snapshot.value.data, { query: "latest", result: "latest" });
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

test("invalid query keys fail through the outcome without replacing an active read", async () => {
  const error = new Error("invalid key");
  let resolve;
  let valid = false;
  const source = useDataSource({ read: () => new Promise(ready => { resolve = ready; }) }, {
    initial: { query: "initial", result: "prepared" },
    key(query) { if (!valid && query === "invalid") throw error; return query; },
  });

  assert.deepEqual(await source.request("invalid"), { status: "failed", error });
  assert.deepEqual(source.snapshot.value, {
    status: "failed", query: "invalid", error, data: { query: "initial", result: "prepared" },
  });
  valid = true;
  const retry = source.retry();
  assert.equal(source.snapshot.value.query, "invalid");
  resolve("retried");
  assert.deepEqual(await retry, { status: "succeeded", result: "retried" });

  const active = source.request("valid");
  valid = false;
  assert.deepEqual(await source.request("invalid"), { status: "failed", error });
  assert.equal(source.snapshot.value.status, "pending");
  assert.equal(source.snapshot.value.query, "valid");
  resolve("latest");
  assert.deepEqual(await active, { status: "succeeded", result: "latest" });
});

test("disposing the data scope while resolving a key prevents the read", async () => {
  const scope = effectScope();
  let reads = 0;
  const source = scope.run(() => useDataSource({ read: () => { reads++; } }, {
    key(query) { scope.stop(); return query; },
  }));

  assert.equal((await source.request("query")).status, "canceled");
  assert.equal(reads, 0);
  assert.equal(source.snapshot.value.status, "idle");
});

test("remote command groups finish the current query when another group changes it during lookup", async () => {
  const scope = effectScope();
  try {
    const query = shallowRef("A");
    const active = shallowRef(false);
    const reads = [];
    const groups = [
      { id: "first", label: "First", source: { read(input) {
        reads.push(["first", input]);
        if (input === "A") query.value = "B";
        return [{ id: input, label: input }];
      } } },
      { id: "second", label: "Second", source: { read(input) {
        reads.push(["second", input]);
        return [{ id: input, label: input }];
      } } },
    ];
    const results = scope.run(() => useCommandPalette({ groups, query, active }));

    active.value = true;
    await setImmediate();
    assert.deepEqual(reads, [["first", "A"], ["first", "B"], ["second", "B"]]);
    assert.deepEqual(results.value.map(group => [group.status, group.items[0]?.id]), [["ready", "B"], ["ready", "B"]]);
  } finally {
    scope.stop();
  }
});

test("updating group definitions requests only newly attached remote sources", async () => {
  const scope = effectScope();
  try {
    const reads = [];
    const group = id => ({ id, label: id, source: { read(query) { reads.push([id, query]); return []; } } });
    const first = group("first");
    const second = group("second");
    const groups = shallowRef([first]);
    scope.run(() => useCommandPalette({ groups, query: "B" }));
    await setImmediate();
    groups.value = [{ ...first, label: "Renamed first" }];
    groups.value = [second, ...groups.value];
    await setImmediate();
    assert.deepEqual(reads, [["first", "B"], ["second", "B"]]);
  } finally {
    scope.stop();
  }
});

test("command retry belongs to the active search and its failed result", async () => {
  const scope = effectScope();
  try {
    const active = shallowRef(true);
    const query = shallowRef("first");
    const reads = [];
    let online = false;
    const groups = [{ id: "reports", label: "Reports", source: {
      read(term) {
        reads.push(term);
        if (!online) throw new Error("Offline");
        return [{ id: term, label: term }];
      },
    } }];
    const results = scope.run(() => useCommandPalette({ groups, query, active }));
    await setImmediate();
    const retryFirst = results.value[0].retry;
    assert.equal(typeof retryFirst, "function");

    active.value = false;
    assert.equal(results.value[0].retry, undefined);
    assert.equal(await retryFirst(), undefined);
    assert.deepEqual(reads, ["first"]);

    query.value = "second";
    active.value = true;
    await setImmediate();
    assert.equal(await retryFirst(), undefined);
    online = true;
    assert.equal((await results.value[0].retry()).status, "succeeded");
    assert.deepEqual(reads, ["first", "second", "second"]);
    assert.equal(results.value[0].items[0]?.id, "second");
  } finally {
    scope.stop();
  }
});
