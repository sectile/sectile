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
| page access | `page=3&pageSize=25`, plus `cursor=<token>` for cursor sources |
| window access | `offset=200&limit=80` |
| `expansion` | `expanded=commerce,platform` |
| source/query revision | cache key or If-Match-style header |

The source and server define comparator and predicate semantics. Tabular does not impose a locale comparator or search language.

### Filters and sort rules as parameters

`createTabularQueryParams` from `@sectile/tabular/params` converts the column filters and sort rules of a query to parameters and back, for an address that can be shared and for the request to an API. Describe the columns once:

```ts
const params = createTabularQueryParams({
  columns: [
    { id: 'title', filter: 'text', sort: 'text' },
    { id: 'status', filter: 'multiple', values: ['open', 'closed'] },
    { id: 'created', filter: 'date', sort: 'date', param: { min: 'from', max: 'to' } },
  ],
})

params.toParams(query, { page: '2' })
// { page: '2', title: 'report', status: ['open', 'closed'], from: '2026-01-01', sort: 'created.desc' }
params.fromParams(new URLSearchParams(location.search))
```

A parameter takes the id of its column unless `param` names it. A list repeats its parameter, and a `number` or `date` range has two, `<name>.min` and `<name>.max`. `toParams` returns a plain record, which a router takes as its query, and keeps the parameters of others that you pass as its second argument. `fromParams` takes such a record or `URLSearchParams`. It treats them as untrusted input: a value of the wrong type, a choice that is not in `values`, an impossible date, or a reversed range is left out, and it never throws. The descriptors equal those the Vue filter and sort controls write, so a round trip starts no request. The page is not part of a query. Disabled and global filters, groups, aggregates, and pivots have no parameter.

## Build a response envelope

Wrap server data with the request identity before synchronizing it. `createTabularViewResponse` echoes that identity and gives each column that a row leaves out an empty cell.

```ts
import { createTabularViewResponse } from '@sectile/tabular/source'

return createTabularViewResponse(request, {
  columns,
  rows: payload.rows,
  // The rows on all pages, not the rows of this one.
  total: payload.total,
})
```

This envelope prevents out-of-order responses or mismatched profile/schema data from being partially merged. In the response that it makes, `visibleRowCount` counts the rows of every page and `matchingLeafCount` the records that match; they differ only while groups are shown, so a grouped source names both in place of `total`. A `visibleRowCount` of the rows that came would make every table one page long.

`removedRowIDs` names rows that are gone, and the table lets go of them in its selection, commits, and open details. A source that has all of its rows at hand can give `hasRow(rowID)` with the response instead: a row that the source before held and this one does not counts as removed. The client source does so.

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

Page access suits numbered navigation. Window access suits infinite scrolling or virtualization around an offset. A query change should reset either mode to a safe starting position and issue a new access revision.

### Unknown totals and cursor pages

A source does not have to know how many rows exist. Answer `visibleRowCount: { kind: 'unknown' }` and add `pageInfo` to the response: `hasNextPage`, and the `nextCursor` and `previousCursor` the source wants to be called with. The controller then does not treat the missing total as a synchronization failure, `aria-rowcount` is `-1`, and `getTabularPageNavigation(snapshot)` (the `pagination` ref of the Vue controllers) reports `total` as `null` with the pages that are known so far: `firstPage` to `pageCount`, and `ended` once the last of them is the last page. A pager takes these values as they are, for a known and for an unknown total.

What an answer leaves out still holds from an earlier one of the same query, so a total that comes with the first page only counts the pages after it. An answer that contradicts what an earlier one told is right. The end of the list tells the total when every page before it was full. Where a total ends on the very page that is answered, the rows that came decide, because a server counts at another moment than it reads. An answer that contradicts itself is refused: more rows than were asked for, a page that is not full although its own total goes on after it, or cursors that do not name the page that follows. A page that came by a cursor need not be full, and its total is taken as it is told: rows that arrive or leave on the pages before move the ones after, so only the next cursor tells whether a page follows.

A page request carries `access.cursor`. It is `null` for page 1 and for sources that never return cursors. Once a response carried cursors, Tabular asks for a page only with a cursor it was given for that page; a jump to any other page fails with `cursor-unavailable` instead of guessing. At most `limits.maxRetainedCursors` (64) cursors are kept; the farthest pages are dropped first. Cursors are bound to the source generation, query revision and page size, so a new query starts again from page 1.

The event `set-page` goes to a page and `set-items-per-page` changes the page size, which keeps the first row of the page in view; a source that pages by cursor starts over at page 1. When an answer shows that the page is not there any more, Tabular goes to the last page of a known total, or one page back and then to page 1 without one. Canceling a page that is awaited goes back to the page that is shown.

An export of all matching rows reads the source the way the table does: page by page for page access, each page with the cursor of the one before, and by windows for window access. It asks for `chunkSize` rows at a time, so a source has to answer the page size of the request and not one of its own. An export that got fewer rows than the total that the source told fails with `interchange-failed`.

### Appending windows

A flat window is loaded as aligned blocks of `windowBlockSize` rows (100 by default). The controller asks for the first missing block of the viewport, merges the answer into the blocks it already holds and asks for the next missing block until the viewport is covered. The view stays current while a block is appended, so the load status does not fall back to `refetching`. At most `limits.maxRetainedWindowRows` rows stay in memory; blocks farthest from the viewport are released first, and a viewport that alone needs more rows fails with `row-ceiling-exceeded`. A query or source change drops every block, and so does a removed row that was retained, because the positions after it moved. Grouped windows are always the exact viewport and replace the view.

Rows keep their position among the rows of the whole source. An automatic Vue `Body` renders one `aria-hidden` gap element (`data-part="gap"`, `data-start`, `data-count`) for each unloaded range between loaded blocks, with the `gap` slot as its content; gaps carry no cells, cannot take focus and are never registered. Hosts that render rows themselves read `projectTabularRows(view)` for the same sequence.

A response may report the total (`known`), or leave it unknown. A source that caps its answers may send fewer rows than were asked for: as long as the total or `hasNextPage: true` says that rows follow, the rest of the block is asked for next, starting behind the last row received. Without either, a short block fixes the total at the end of the rows received, and so does `hasNextPage: false`. An empty answer ends the list whatever it says about rows after it. Where a total ends inside the block that is answered, the rows that came decide, as they do for a page. A total that arrives with a response is written into `accessState.window.total`, and the viewport is clamped to it. It holds for the next windows until the rows are read anew: a reload or another expansion makes it unknown until an answer tells it again. A window that turns out to lie past the end goes back to the last rows, or to the start while only that empty answer is known.

### Row positions for assistive technology

`aria-rowcount` is the header rows plus the total, or `-1` while the total is unknown. `aria-rowindex` of a row is the header rows plus its absolute position in the source, so a row stays at the same index whatever blocks are loaded or released. Column header cells carry their own header row index. `aria-colindex` stays absolute over the visible columns.

### Server-side processing

`TabularRequest` is plain JSON. `@sectile/tabular/source` gives a server the same checks the client applies:

- `toTabularWireRequest(request)` returns a fresh copy with a fixed key order, so equal requests serialize to equal text.
- `parseTabularWireRequest(input, limits)` admits a parsed body with the shape, identity and size checks of the client, using the server's own ceilings.
- `validateTabularQuery(query, columnSchema, limits)` checks that every sorted, filtered, grouped, aggregated or pivoted column exists and declares the capability.
- `resolveClientTabularRequest(source, request)` over `createClientTabularSource` with `createTabularPredicates()` and `createTabularComparators()` answers exactly as a client table would, which is how a server and a client stay in agreement. The collation locale is not part of a query: `createTabularComparators` collates in `en-US` unless given a `locale`, never in the host's default locale, so pass the same explicit `locale` to it on both sides when you change it. `createTabularPredicates` takes no locale; its text predicates match through the Core text matcher, which folds case independently of locale.

```ts
const parsed = parseTabularWireRequest(JSON.parse(body), { maxRows: 1_000 })
if (!parsed.ok) return reject(parsed.error)
const valid = validateTabularQuery(parsed.value.query, columnSchema)
if (!valid.ok) return reject(valid.error)
return resolveClientTabularRequest(source, parsed.value)
```

Virtualization is not a source. When needed, consumer-installed `@sectile/virtual` only lays out the accepted visible rows. See [optional virtualization](./virtual.md).

## Application-owned responsibilities

- HTTP/RPC client, authentication, cache, and retry policy
- Loading, empty, and error presentation
- Optimistic updates and write-conflict resolution
- Server meaning of comparators and predicates
- Initial accepted view for SSR

Tabular owns request creation, revision comparison, stale-response rejection, accepted views, and typed commands. See [shared contracts](./contracts.md) for the complete state model.
