# 비동기 source

Tabular의 정렬, 필터, 페이지 변경은 현재 DOM 행을 재배열하는 명령이 아니라 **새 view를 요청하는 query 변경**입니다. source는 그 request를 메모리에서 계산할 수도 있고 서버로 보낼 수도 있습니다.

검색하거나 정렬하고, 다음 페이지로 이동한 뒤 실패도 발생시켜 보세요. 화면은 마지막으로 승인된 결과를 유지하면서 별도의 loading/error 상태를 보여주고, 오래 도착한 응답은 거부합니다. 코드 탭에서는 같은 흐름을 Vue, DOM, Core로 전환할 수 있습니다.

## 한 요청이 처리되는 순서

1. 사용자가 정렬, 필터, expansion 또는 page/window를 바꿉니다.
2. controller가 고유한 request ID와 현재 query, access, revision을 담은 request를 만듭니다.
3. source가 로컬 배열을 계산하거나 HTTP/RPC를 실행합니다.
4. 응답이 현재 pending request와 같은 계약인지 검사합니다.
5. 일치하면 view 전체를 승인하고, 오래됐거나 잘못된 응답이면 기존 view를 그대로 둡니다.

선택, cursor, column 상태는 이 과정과 독립적으로 유지되며, 새 view에서 사라진 대상만 각 프로필의 복구 규칙으로 정리됩니다.

## request를 서버 규격으로 옮기기

서버 API 이름은 자유롭게 정할 수 있습니다. 다만 의미를 잃지 않도록 query와 access를 명시적으로 변환하세요.

| Tabular request | HTTP 예시 |
| --- | --- |
| `query.sort` | `sort=name:asc,team:desc` |
| `query.filters` | `filter[status]=active&q=mina` |
| page access | `page=3&pageSize=25` |
| window access | `offset=200&limit=80` |
| `expansion` | `expanded=commerce,platform` |
| source/query revision | cache key 또는 If-Match 계열 header |

comparator와 predicate 문자열의 실제 의미는 source와 서버가 공유하는 응용 프로그램 계약입니다. Tabular가 임의의 locale 비교나 검색 문법을 강제하지 않습니다.

### 필터와 정렬을 parameter로 옮기기

`@sectile/tabular/params`의 `createTabularQueryParams`는 query의 열 필터와 정렬 규칙을 parameter로 바꾸고 되돌립니다. 공유할 수 있는 주소와 API 요청에 함께 쓸 수 있습니다. 열은 한 번만 설명합니다.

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

parameter 이름은 `param`으로 정하지 않으면 열의 ID입니다. 목록은 같은 parameter를 반복하고, `number`와 `date` 범위는 `<이름>.min`과 `<이름>.max` 두 개로 나뉩니다. `toParams`는 라우터의 query로 바로 쓸 수 있는 객체를 돌려주며, 두 번째 인자로 넘긴 다른 parameter는 그대로 남깁니다. `fromParams`는 이런 객체나 `URLSearchParams`를 받습니다. 주소는 믿을 수 없는 입력이므로 형식이 다른 값, `values`에 없는 선택지, 존재하지 않는 날짜, 앞뒤가 바뀐 범위는 버리고 오류를 던지지 않습니다. 만들어진 descriptor는 Vue의 필터와 정렬 컨트롤이 쓰는 값과 같아서, 주소를 거쳐 돌아온 query가 새 요청을 만들지 않습니다. 페이지는 query에 속하지 않습니다. 꺼진 필터, 전역 필터, group, aggregate, pivot에는 parameter가 없습니다.

## response envelope 만들기

서버 결과를 바로 controller에 넣지 말고 요청 정보를 다시 포함한 view response로 만듭니다. `createTabularViewResponse`가 요청 정보를 옮겨 적고, 행에 없는 column은 빈 셀로 채웁니다.

```ts
import { createTabularViewResponse } from '@sectile/tabular/source'

return createTabularViewResponse(request, {
  columns,
  rows: payload.rows,
  // 이 페이지의 행 수가 아니라 모든 페이지의 행 수입니다.
  total: payload.total,
})
```

이 envelope 덕분에 응답 순서가 뒤바뀌거나 다른 profile/schema의 데이터가 와도 부분적으로 섞이지 않고 원자적으로 거부됩니다. 만들어진 응답에서 `visibleRowCount`는 모든 페이지의 행 수이고 `matchingLeafCount`는 조건에 맞는 record 수입니다. 두 값은 group을 표시할 때만 다르므로, group을 다루는 source는 `total` 대신 두 값을 따로 적습니다. 받은 행의 개수를 `visibleRowCount`로 적으면 표가 언제나 한 페이지로 끝납니다.

`removedRowIDs`에는 사라진 행을 적습니다. 표는 그 행을 선택, commit, 펼친 detail에서 지웁니다. 모든 행을 가진 source는 대신 응답에 `hasRow(rowID)`를 함께 줄 수 있습니다. 앞의 source에 있던 행이 새 source에 없으면 사라진 행으로 봅니다. client source가 이렇게 동작합니다.

## loading, empty, error, retry

Tabular는 request 상태, 승인된 view, 켜진 filter에서 load status 하나를 계산합니다. 저장하는 값이 아니므로 status가 데이터와 어긋날 수 없습니다. 화면은 host가 정합니다.

| status | 의미 | 권장 표현 |
| --- | --- | --- |
| `not-loaded` | request도 승인된 view도 없음 | 불러오기 안내 또는 비움 |
| `loading-initial` | request가 pending이고 승인된 view가 없음 | table 영역의 skeleton 또는 progress |
| `refetching` | request가 pending이고 마지막 view가 stale로 남아 있음 | 행을 유지하고 작은 progress |
| `ready` | request가 끝났고 view에 행이 있음 | 행 |
| `stale` | request가 취소됐고 마지막 view가 남아 있음 | 오래됐을 수 있음을 표시한 행 |
| `empty-no-data` | view에 행이 없고 켜진 filter도 없음 | source에 데이터가 없다고 안내 |
| `empty-no-matches` | view에 행이 없고 filter가 켜져 있음 | 현재 query를 설명하고 filter 초기화 제공 |
| `error-initial` | 첫 request가 실패했고 view가 없음 | 행 대신 오류와 retry |
| `error-refetch` | 이후 request가 실패했고 마지막 view가 남아 있음 | 남은 행 위에 오류와 retry |

비어 있는지는 `matchingLeafCount`가 알려져 있으면 그 값으로, 아니면 `rows`가 비었는지로 정합니다. 텍스트가 빈 전역 검색은 filter로 세지 않습니다. 실패와 취소는 승인된 view를 버리지 않습니다. 취소는 오류가 아니며 request가 idle이 되고 view는 다음 request까지 `stale`로 남습니다. 실패는 `requestState.kind === 'failed'`와 `error`, `retryable`(기본 `true`)을 기록하고, 재시도는 `requestView()`(Vue에서는 `reload()`)로 현재 revision에 새 request ID를 발급하는 것입니다.

request가 끝날 때마다 Tabular는 status와 개수를 담은 `announce-load` command를 내보냅니다. 마지막 안내와 status나 개수가 다를 때만 내보내고 실패는 항상 안내합니다. 문구와 출력 위치는 host가 정합니다.

### source executor

Vue의 `useDataTable`, `useDataGrid`, `useDataTreeGrid`는 `source`를 직접 받고 반환된 controller가 `status`, `error`, `reload`, `cancel`, `replaceResolver`, `dispose`를 제공합니다. `timeoutMs`를 주면 그 시간 안에 끝나지 않은 request를 중단하고 다시 시도할 수 있는 `TimeoutError`로 실패시킵니다. DOM은 같은 정책을 `connectTabularSource(connection, resolver, { timeoutMs, onError })`로 제공합니다. executor는 pending request 하나에 속한 `AbortController` 하나와 timer 하나만 가집니다. 완료, 취소, 교체, dispose에서 둘 다 해제하고 그 뒤에 도착한 응답은 버립니다. Core에서는 `failRequest(requestID, { error, retryable })`와 `abandonRequest(requestID)`로 이 정책을 구성합니다.

### busy 상태와 live region

DOM과 Vue root는 status를 `data-state`로 투영하고 status가 `loading-initial`이나 `refetching`일 때만 `aria-busy="true"`를 설정합니다. 남아 있는 행을 inert로 만들지는 않습니다. connection은 `liveRegion: { message(announcement) => string | null }`(Vue Root에서는 `announce` prop)을 받을 때만 root 뒤에 polite `role="status"` live region을 둡니다. 안내는 500 ms trailing throttle로 합쳐지고 region은 connection과 함께 사라집니다.

### Vue Body 상태

자동 `Body`는 반복할 행이 없을 때 `loading`, `empty`, `error` slot을 렌더링합니다. `loading`은 request가 pending이고 불러온 행이 없을 때 행을 대신합니다. `empty`는 `{ status }`(`not-loaded`, `empty-no-data`, `empty-no-matches`, `stale`)를 받습니다. `error`는 `{ error, retryable, retry, status }`를 받아 첫 실패에서는 행을 대신하고, 이후 실패에서는 남은 행 위에 렌더링됩니다.

## page와 window

Page는 번호가 있는 화면과 전체 개수가 필요한 목록에 적합합니다. Window는 무한 scroll이나 가상화처럼 offset 주변 범위만 필요할 때 사용합니다. 두 방식 모두 query가 바뀌면 안전한 시작 위치로 reset하고 새 access revision을 발급해야 합니다.

### 전체 개수를 모르는 source와 cursor

source가 전체 행 수를 몰라도 됩니다. `visibleRowCount: { kind: 'unknown' }`과 함께 `pageInfo`에 `hasNextPage`, 그리고 다음에 받고 싶은 `nextCursor`와 `previousCursor`를 담아 응답합니다. 이때 `getTabularPageNavigation(snapshot)`(Vue controller의 `pagination`)은 `total`을 `null`로 두고 지금까지 알게 된 페이지를 `firstPage`부터 `pageCount`까지 알려 줍니다. 그중 마지막이 목록의 끝이면 `ended`가 참입니다. 전체 개수를 알 때도 모를 때도 pager에 이 값을 그대로 넘깁니다.

응답에 없는 내용은 같은 query의 앞선 응답에서 이어받습니다. 그래서 전체 개수를 첫 페이지에서만 알려 줘도 됩니다. 앞선 응답과 어긋나면 새 응답을 따릅니다. 앞의 페이지가 모두 꽉 차 있었다면 목록의 끝에서 전체 개수도 알게 됩니다. 응답한 페이지 안에서 전체 개수가 끝나는데 행 수가 맞지 않으면 실제로 온 행을 따릅니다. 서버가 개수를 세는 시점과 행을 읽는 시점이 다르기 때문입니다. 스스로 어긋나는 응답은 거부합니다. 요청보다 많은 행을 보내거나, 전체 개수로는 뒤에 행이 더 있는데 페이지를 다 채우지 않거나, 다음 페이지가 있다면서 그 cursor를 빠뜨린 경우입니다. cursor로 받은 페이지는 꽉 차지 않아도 되고 전체 개수도 응답에 적힌 대로 받아들입니다. 앞 페이지에서 행이 늘거나 줄면 뒤의 행이 밀리므로, 다음 페이지가 있는지는 다음 cursor로만 판단합니다.

페이지 request에는 `access.cursor`가 들어 있습니다. 1페이지와 cursor를 쓰지 않는 source에서는 `null`입니다. 응답에 cursor가 한 번이라도 있었으면 Tabular는 그 페이지의 cursor를 받은 경우에만 요청하고, 그렇지 않으면 `cursor-unavailable`로 실패합니다. cursor는 최대 `limits.maxRetainedCursors`(64)개를 보관하며 현재 페이지에서 먼 것부터 버립니다.

`set-page` event는 페이지를 옮기고, `set-items-per-page`는 페이지당 행 수를 바꾸면서 보고 있던 첫 행이 든 페이지에 머무릅니다. cursor로 이동하는 source는 1페이지부터 다시 시작합니다. 보고 있던 페이지가 없어졌다는 응답을 받으면, 전체 개수를 알 때는 마지막 페이지로, 모를 때는 한 페이지 앞으로 간 뒤 그것도 없으면 1페이지로 옮깁니다. 기다리던 페이지를 취소하면 화면에 있는 페이지로 돌아갑니다.

조건에 맞는 모든 행을 내보낼 때는 표가 읽는 방식 그대로 source를 읽습니다. page 접근에서는 앞 페이지의 cursor를 넘기며 한 페이지씩, window 접근에서는 window 단위로 요청합니다. 한 번에 `chunkSize`행씩 요청하므로 source는 자기만의 크기가 아니라 요청에 적힌 페이지 크기로 응답해야 합니다. source가 알려 준 전체 개수보다 적은 행을 받으면 내보내기는 `interchange-failed`로 실패합니다. 한 번에 보낼 수 있는 행 수가 정해진 source는 window 요청보다 적은 행을 보내도 됩니다. 전체 개수나 `hasNextPage: true`가 뒤에 행이 더 있다고 알려 주면 Tabular는 받은 마지막 행의 다음부터 이어서 요청합니다. 둘 다 없는데 행이 모자라면 거기서 목록이 끝난 것으로 봅니다. window의 전체 개수는 행을 새로 읽기 전까지 이어집니다. 다시 불러오거나 펼침 상태가 바뀌면 응답이 다시 알려 줄 때까지 모르는 상태가 됩니다.

가상화는 source가 아닙니다. 필요한 경우 소비자가 설치한 `@sectile/virtual`이 승인된 visible row의 배치만 맡습니다. 자세한 경계는 [선택적 가상화](./virtual.md)를 참고하세요.

## 응용 프로그램이 소유하는 것

- fetch/RPC client, 인증, cache와 retry 정책
- loading, empty, error의 문구와 시각 디자인
- optimistic update와 저장 충돌 해결
- comparator와 predicate의 서버 의미
- SSR에서 사용할 initial accepted view

Tabular가 소유하는 것은 request 생성, revision 비교, stale 응답 거부, 승인된 view와 typed command입니다. 전체 상태의 의미는 [공통 계약](./contracts.md)에서 확인할 수 있습니다.
