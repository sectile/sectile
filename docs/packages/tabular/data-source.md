# Async data sources

A Tabular sort, filter, or page change is not an instruction to rearrange mounted rows. It is a **query change that requests a new view**. A source can evaluate that request in memory or send it to a server.

Search, sort, move to another page, and trigger a failure. The surface retains its last accepted rows while exposing loading or error state, and rejects a response that arrives too late. The Code tab shows the same lifecycle in Vue, DOM, and Core.

## One request lifecycle

1. The user changes sorting, filtering, expansion, or page/window access.
2. The controller creates a request with a unique ID plus current query, access, and revisions.
3. The source evaluates local data or performs HTTP/RPC.
4. The response is checked against the current pending request.
5. A matching view is accepted atomically; a stale or malformed response leaves the current view untouched.

Selection, cursor, and column state remain independent. Only targets missing from the accepted view are adjusted by profile-specific recovery rules.

## Serialize a request

Your server API can use any names, but transform query and access explicitly so their meaning is preserved.

| Tabular request | Example HTTP encoding |
| --- | --- |
| `query.sort` | `sort=name:asc,team:desc` |
| `query.filters` | `filter[status]=active&q=mina` |
| page access | `page=3&pageSize=25` |
| window access | `offset=200&limit=80` |
| `expansion.expandedGroupIDs` | `expanded=commerce,platform` |
| source/query revision | cache key or If-Match-style header |

The source and server define comparator and predicate semantics. Tabular does not impose a locale comparator or search language.

## Build a response envelope

Wrap server data with the request identity before synchronizing it.

```ts
return {
  protocolVersion: request.protocolVersion,
  requestID: request.requestID,
  sourceGeneration: request.sourceGeneration,
  queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision,
  viewRevision: payload.viewRevision,
  access: request.access,
  matchingLeafCount: { kind: 'known', value: payload.total },
  visibleRowCount: { kind: 'known', value: payload.rows.length },
  rows: payload.rows,
  columnSchema: {
    revision: request.columnSchemaRevision,
    columns: payload.columns,
    headers: payload.headers ?? [],
  },
  removedRowIDs: [],
}
```

This envelope prevents out-of-order responses or mismatched profile/schema data from being partially merged.

## Loading, empty, error, and retry

Tabular derives one load status from the request state, the accepted view, and the enabled filters. It stores nothing for it, so the status cannot disagree with the data it describes. Presentation stays with the host.

| Status | Meaning | Recommended presentation |
| --- | --- | --- |
| `not-loaded` | No request issued and no view accepted | A prompt to load, or nothing |
| `loading-initial` | A request is pending and no view was accepted | Skeleton or progress inside the table region |
| `refetching` | A request is pending and the last view is kept as stale | Keep the rows and show subtle progress |
| `ready` | The request settled and the view has rows | The rows |
| `stale` | The request was canceled and the last view is kept | The rows, marked as possibly out of date |
| `empty-no-data` | The view has no rows and no filter is enabled | Say that the source has no data |
| `empty-no-matches` | The view has no rows and a filter is enabled | Explain the query and offer filter reset |
| `error-initial` | The first request failed and there is no view | An error in place of the rows, with a described retry |
| `error-refetch` | A later request failed and the last view is kept | The rows with the error above them, with a described retry |

A known `matchingLeafCount` decides emptiness; otherwise an empty `rows` does. A global search with blank text is not a filter. Failure and cancellation never discard the accepted view. Cancellation is not an error: the request becomes idle and the view stays `stale` until the next request. A failure records `requestState.kind === 'failed'` with its `error` and `retryable` (default `true`), and retrying is `requestView()` (`reload()` in Vue), which issues the current revisions under a new request ID.

Whenever a request settles, Tabular emits `announce-load` with the status and counts, but only when the status or count differs from the last announcement; a failure is always announced. The host decides the words and where they go.

### Source executor

Vue's `useDataTable`, `useDataGrid`, and `useDataTreeGrid` accept `source` directly. Their controllers expose `status`, `error`, `reload`, `cancel`, `replaceResolver`, and `dispose`; `timeoutMs` aborts a request that stays pending and fails it with a retryable `TimeoutError`. DOM exposes the same policy as `connectTabularSource(connection, resolver, { timeoutMs, onError })`. The executor owns at most one `AbortController` and one timer, both belonging to the one pending request. Settling, canceling, superseding, and disposing release them, and an answer that arrives after that is dropped. Core adopts this policy through `failRequest(requestID, { error, retryable })` and `abandonRequest(requestID)`.

### Busy state and live region

The DOM and Vue roots project `data-state` with the status and set `aria-busy="true"` only while the status is `loading-initial` or `refetching`. Kept rows are not made inert. A connection keeps a polite `role="status"` live region after the root only when given `liveRegion: { message(announcement) => string | null }` (the `announce` prop of the Vue Root); announcements are coalesced by a 500 ms trailing throttle and the region leaves with the connection.

### Body states in Vue

An automatic `Body` renders its `loading`, `empty`, and `error` slots when it has no rows to repeat. `loading` replaces the rows while a request is pending and nothing is loaded. `empty` receives `{ status }` (`not-loaded`, `empty-no-data`, `empty-no-matches`, or `stale`). `error` receives `{ error, retryable, retry, status }`; it replaces the rows after an initial failure and is rendered above the kept rows after a refetch failure.

## Page and window access

Page access suits numbered navigation and total counts. Window access suits infinite scrolling or virtualization around an offset. A query change should reset either mode to a safe starting position and issue a new access revision.

Virtualization is not a source. When needed, consumer-installed `@sectile/virtual` only lays out the accepted visible rows. See [optional virtualization](./virtual.md).

## Application-owned responsibilities

- HTTP/RPC client, authentication, cache, and retry policy
- Loading, empty, and error presentation
- Optimistic updates and write-conflict resolution
- Server meaning of comparators and predicates
- Initial accepted view for SSR

Tabular owns request creation, revision comparison, stale-response rejection, accepted views, and typed commands. See [shared contracts](./contracts.md) for the complete state model.
