/** What each export is, shown at the head of its page. */
export const apiDescriptions: Readonly<Partial<Record<string, string>>> = {
  // Components and Vue
  ChartBar: '막대 레이어입니다. 막대의 위치를 차트가 그릴 때 정하므로 포인터가 어느 막대 위에 있는지 정확히 찾습니다.',
  ChartRenderer: '차트를 그리는 캔버스입니다. 기본 렌더러와 함께 축, 보조선, 범례를 DOM으로 표시합니다.',
  ColorPickerFormatTrigger: '색상을 다른 형식으로 표시합니다. 색상 값은 바뀌지 않으므로 읽기 전용일 때도 사용할 수 있습니다.',
  ComponentHandlers: 'Vue 컴포넌트 또는 등록된 컴포넌트 이름에서 이벤트 핸들러 타입을 가져옵니다.',
  Rating: '순서가 있는 값을 아이콘으로 표시하는 가로 라디오 그룹입니다.',
  TreeGridEditor: '셀의 텍스트를 편집하는 입력입니다. 편집 모드에서 강조된 셀에만 나타나고, 편집을 시작하면 포커스를 받습니다. 입력기로 조합 중인 글자는 그대로 유지합니다.',
  TreeGridGroup: 'TreeGrid의 펼침 상태에 맞춰 하위 행 그룹을 표시합니다.',
  TreeGridHeader: '트리 그리드에 열 제목 행을 배치합니다. 전체 행 수와 데이터 행 번호는 TreeGrid에서 관리합니다.',

  // Actions and async work
  startAsyncWork: '비동기 작업 하나를 실행합니다. `outcome`은 거부되지 않으며, 던진 오류와 거부, 취소를 모두 결과 값으로 전달합니다.',
  useFullscreen: '지정한 요소의 브라우저 전체 화면 상태를 읽고 진입과 종료를 요청합니다.',
  useMediaGesture: '드래그와 핀치에서 포인터의 이전 위치와 현재 위치를 받습니다. 콘텐츠의 위치와 배율은 호출부에서 계산합니다.',
  MediaGestureInput: '드래그나 핀치에서 포인터의 이전 위치와 현재 위치를 뷰포트 좌표로 전달합니다.',
  useShortcuts: '`Mod+K`는 <kbd>Ctrl+K</kbd> 또는 <kbd>⌘+K</kbd>에 반응합니다. `Primary+Code:KeyZ`는 플랫폼 기본 보조키와 물리 키 위치를 사용합니다. 안쪽 `target`이 우선합니다. 모달 뒤의 단축키 묶음은 `enabled: () => !dialog.value?.open`으로 일시 중지할 수 있습니다. Vue 스코프가 끝나거나 반환 함수를 호출하면 등록을 해제합니다.',

  // Data sources
  useDataSource: '요청할 때 소스에서 값을 읽습니다. 마지막 요청의 응답만 사용하고, 소스가 바뀌면 이전 소스의 값을 버립니다. 만든 Vue 스코프가 끝나면 함께 정리됩니다.',
  usePagedSource: '페이지 번호나 커서로 한 페이지씩 읽는 목록입니다. 소스는 한 페이지와 나머지에 대해 아는 것을 응답하고, 현재 페이지와 크기, 커서, 조건 변경, 다시 시도는 이 컴포저블이 관리합니다.',
  ContentState: '불러오는 내용의 상태입니다. 누가 불러오든 페이지는 이 상태만으로 화면을 정합니다.',
  DataSnapshot: '소스에 보낸 요청의 현재 상태입니다. 새 값을 기다리는 동안이나 실패한 뒤에도 마지막으로 읽은 값을 유지합니다.',
  DataSource: '조회 조건을 받아 데이터를 읽는 함수입니다.',
  DataValue: '읽은 값과 그 값을 얻은 조회 조건입니다.',
  PagedQuery: '페이지 소스에 보내는 요청입니다. 읽을 페이지와 목록의 조회 조건을 담습니다.',
  PagedResult: '목록의 한 페이지입니다. 전체 개수나 다음 커서, 다음 페이지가 있는지 등 서버가 나머지에 대해 아는 것을 함께 담습니다.',
  PagedSourcePagination: '페이지 이동 컴포넌트에 넘길 속성과 이벤트입니다. `v-bind`로 한 번에 연결합니다.',

  // Files
  FileInputDragCause: '선택 영역의 파일 드래그가 시작되거나 끝난 이유입니다. `unavailable`은 더 이상 파일을 받을 수 없는 상태가 되었다는 뜻입니다.',

  // Forms
  FormCompositionDiagnostic: 'FormField가 안의 컨트롤을 연결하지 못했을 때 개발자가 확인할 정보입니다.',
  FormSubmitEvent: '검증된 값과 브라우저 제출 이벤트를 전달하고, 제출을 제어할 수 있는 메서드를 제공합니다.',

  // Messages
  koMessages: '모든 영역의 한국어 내장 문구입니다. `AppProvider`의 `messages`에 전달합니다.',
  OpusMessageOverrides: '영어 내장 문구를 영역과 문구 단위로 바꾸는 값입니다.',
  OpusMessages: '컴포넌트 영역별 내장 문구입니다. 영어 문구는 각 컴포넌트와 함께 있으므로 번들에는 사용한 컴포넌트의 문구만 들어갑니다. `koMessages` 같은 언어 묶음은 모든 영역을 제공합니다.',

  // Overlays
  AnchorElement: '팝업의 배치 기준이나 팝업을 여는 요소입니다. 입력과 포커스를 받는 요소면 되므로 그림 안의 도형도 사용할 수 있습니다.',
  useOverlay: '팝업을 여닫는 상태와, 열기 전에 준비할 데이터를 관리합니다. `closeAfter`로 작업이 끝난 뒤 닫을 수 있습니다.',
  OverlayCloseOutcome: '`closeAfter`의 결과입니다. `accepted`는 팝업이 다 닫힌 뒤 작업의 결과를 전달합니다.',
  useControlledOverlay: '네이티브 프로세스나 공유 스토어처럼 다른 곳에 있는 열림 상태를 패널이 따르게 합니다.',
  ControlledOverlay: '열림 상태가 다른 곳에 있는 패널의 `controller`에 전달하는 값입니다.',
  createTooltipGroup: '여러 도움말이 열기 지연과 활성 상태를 공유하는 그룹을 만듭니다.',
  TimerRunningChangeCause: '타이머를 시작하거나 멈춘 동작입니다. 목표에 도달해 멈추면 `complete`입니다.',

  // Icons
  defineIcon: '가장 가까운 `AppProvider`의 `icons`에서 같은 이름의 아이콘을 찾아 그리고, 없으면 `fallback`을 그리는 아이콘을 선언합니다. 아이콘마다 따로 내보내므로 빌드에는 사용한 기본 아이콘만 남습니다.',
  IconNames: '바꿀 수 있는 아이콘의 이름입니다. Opus의 용도별 이름을 모두 포함하며, 앱의 이름은 이 인터페이스를 확장해 추가합니다. `defineIcon`과 `icons`가 추가한 이름도 함께 검사합니다.',
  IconOverrides: '이름별로 바꿀 아이콘입니다. 적지 않은 이름은 기본 아이콘을 유지합니다.',
  IconPurpose: 'Opus가 아이콘을 그리는 자리를 모양이 아닌 용도로 나눈 이름입니다. `previous`, `next`, `first`, `last`는 읽는 순서를, `moveStart`와 `moveEnd`는 글의 방향을 따르므로 아이콘을 바꿀 때 앱의 쓰기 방향에 맞는 모양을 고릅니다.',

  // Canvas, media and scrolling
  CanvasViewportView: '작업물의 중심이 화면 영역의 중심에서 떨어진 거리(작업물 단위)와 확대 비율(%)입니다. 영역의 크기가 달라도 작업물의 같은 곳을 가리킵니다.',
  ScrollSpyVisibleRange: '화면에 보이는 범위를 섹션 단위로 나타낸 값입니다. `i`번째 섹션은 `i`부터 `i + 1`까지이고, 글의 끝은 섹션의 개수와 같습니다.',
  svgToDataURL: 'SVG 마크업을 이미지의 src에 사용할 수 있는 데이터 URL로 변환합니다.',

  // Tables and their data
  TableData: '표의 열과 행을 얻는 방법입니다. 완성된 표와 그리드의 `data`에 전달합니다. 앱에 있는 행은 `createTableData`로, 한 페이지씩 요청하는 서버의 행은 `createRemoteTableData`로 만듭니다. 표에는 고른 방법의 코드만 포함됩니다.',
  createTableData: '행이 모두 앱에 있는 표의 데이터입니다. 필터와 정렬, 페이지는 표가 직접 처리합니다.',
  LocalTableData: '앱이 가진 행과 그 열입니다.',
  createRemoteTableData: '행이 서버에 있는 표의 데이터입니다. 필터와 정렬, 페이지 나누기는 서버가 처리하고, 표는 현재 페이지와 커서, 대기 상태, 실패를 관리합니다.',
  RemoteTableAnswer: '행 한 페이지와, 서버가 나머지에 대해 아는 것입니다. `total`, `nextCursor`, `hasNextPage` 중 하나로 알리며, 모두 없으면 다음 페이지가 없는 것으로 봅니다.',
  RemoteTableData: '서버에 있는 행과 그 열입니다.',
  RemoteTableRequest: '표가 서버에 보내는 요청입니다. `query`로 필터링하고 정렬한 행 가운데 한 페이지를 요청합니다.',
  createTableQueryParams: '표의 필터와 정렬 규칙을 표의 열에 맞춰 URL 매개변수로 바꾸고 다시 읽습니다. 페이지는 포함하지 않습니다. 열에 맞지 않는 매개변수는 건너뛰므로 주소를 고쳐도 오류가 나지 않습니다.',
  TabularQueryParamName: '필터에 사용할 매개변수의 이름입니다. `number`와 `date` 범위는 두 개를 사용하며, 둘 다 지정하지 않으면 `<name>.min`과 `<name>.max`입니다.',
  TabularQueryParamRecord: '라우터가 갖는 형태의 이름별 매개변수입니다. 목록은 같은 이름을 반복해 나타냅니다.',
  TabularTransferOutcome: '내보내기나 복사의 결과입니다. 표를 감싼 영역의 푸터처럼 원하는 곳에 직접 표시할 때 사용합니다. 표도 같은 결과를 보조 기술에 알립니다.',
  createInitialTabularView: '이미 준비한 행과 열로 테이블 컨트롤러의 첫 요청에 대한 응답을 만듭니다.',
  useTabularVirtual: '스크롤 영역에 보이는 행과 가운데 열만 렌더링합니다. 행과 상세 행을 배치하고, 읽지 않은 구간은 그만큼 높은 빈칸 하나로 둡니다. 행의 높이는 렌더링하면서 측정합니다. 커서가 있는 행과 편집 중인 행은 화면 밖에서도 유지합니다. 스크롤이 닿은 행은 컨트롤러에 요청하고, 이동한 셀은 화면 안으로 스크롤합니다. 결과를 본문의 `virtual`에 전달합니다. 배치에 쓰는 메모리는 불러온 행의 수에, 렌더링하는 양은 화면 크기에 비례합니다.',

  // Table filters
  useColumnFilter: '열의 필터 하나를 읽고 쓸 수 있는 값으로 연결합니다. 읽으면 현재 필터 값이나 `null`을 받고, 값을 쓰면 필터를 추가하거나 바꾸며, `null`을 쓰면 필터를 제거합니다. 상태 변경은 모두 컨트롤러가 처리합니다.',
  ColumnFilterController: '`useColumnFilter`가 컨트롤러에서 사용하는 부분입니다. 현재 상태를 읽고 이벤트를 보냅니다.',
  TabularFilterController: '필터 컨트롤과 필터 목록이 읽고 쓰는 Table, Grid 또는 TreeGrid 컨트롤러입니다.',
  TabularFilterKind: '열의 필터가 담는 값의 종류입니다. 필터를 입력할 컨트롤의 종류이기도 합니다.',

  // Table sources
  createClientTabularResolver: '이미 메모리에 있는 행을 정렬, 필터, 그룹, 집계하고 페이지로 나눠 각 요청에 응답합니다. `useDataTable`, `useDataGrid`, `useDataTreeGrid`의 `source`에 전달합니다. 그룹과 집계는 전달한 정책에 따라 Tabular가 계산합니다.',
  createTabularSource: '선언한 열과 `source`가 읽은 행으로 응답하는 데이터 소스를 만듭니다. 열 정보를 `columnSchema`로 함께 알리므로 필터나 정렬, 열 상태를 가진 표도 첫 행부터 직접 읽습니다.',
  TabularSourceResult: '소스의 응답입니다. 일반 객체나 Tabular 행으로 된 행과, 나머지 행에 대해 아는 것을 담습니다.',
  createTabularAggregations: '기본 집계 정책입니다. `sum`과 `average`는 숫자만 계산하고, 숫자가 없으면 0 대신 `null`을 반환해 빈칸으로 표시합니다. `min`과 `max`는 숫자와 ISO 날짜를 비교해 저장된 값을 그대로 반환합니다. `count`는 열의 값과 관계없이 그룹의 행을 셉니다. 집계마다 그룹의 행을 한 번만 읽습니다.',
  createTabularComparators: '기본 비교 정책입니다. 값은 행마다 한 번만 읽고 `null`은 비교하지 않으며, `null`의 위치는 정렬 규칙의 `nulls`가 정합니다. `date`는 ISO 8601 문자열이나 밀리초 단위의 시각을 읽습니다. 어느 시간대에서나 같은 순서로 정렬하려면 날짜와 시각 문자열에 시간대 오프셋을 넣습니다.',
  createTabularGroupings: '기본 그룹 정책입니다. `equals`는 값이 같은 행을 처음 나온 순서대로 묶습니다. 그룹 ID는 부모의 ID와 열, 값으로 만든 경로라서, 부모가 다르면 값이 같아도 다른 그룹입니다. 문자열이나 숫자가 아닌 값은 JSON 텍스트로 구별합니다.',
  createTabularPredicates: '기본 필터 조건입니다. 텍스트 조건은 표와 목록 컴포넌트, 서버가 같은 방식으로 글자를 비교하도록 Core의 비교 규칙을 사용합니다. `between`은 양 끝을 포함합니다. 날짜만 적은 `max`는 그날 전체를, `min`은 그날의 시작을 뜻합니다. 오프셋이 있는 셀은 시점으로, 없는 셀은 적힌 날짜로 비교합니다. 반환한 객체를 펼친 뒤 필요한 조건만 바꿀 수 있습니다.',

  // Table export
  exportDataTable: '표의 행을 묶음으로 나눠 내보내기 어댑터에 씁니다. 필요한 행과 선택한 행은 표의 소스에서 읽으므로 `resolve`를 지정하지 않습니다.',
  exportDataGrid: '그리드의 행을 묶음으로 나눠 내보내기 어댑터에 씁니다. 필요한 행과 선택한 행은 그리드의 소스에서 읽으므로 `resolve`를 지정하지 않습니다.',
  exportDataTreeGrid: '트리 그리드의 행을 묶음으로 나눠 내보내기 어댑터에 씁니다. 필요한 행과 선택한 행은 그리드의 소스에서 읽으므로 `resolve`를 지정하지 않습니다. 그룹 행은 쓰지 않습니다.',
  exportTabular: '표의 행을 묶음으로 나눠 어댑터에 씁니다. `view`는 불러온 행을, `selection`은 선택한 행을, `all-matching`은 조건에 맞는 모든 행을 씁니다. `selection`과 `all-matching`에는 `resolve`가 필요하고, 행을 그룹으로 묶은 상태에서는 사용할 수 없습니다. 그룹 행은 쓰지 않습니다. 컨트롤러와 조회 조건은 바꾸지 않으며, 한 번에 한 묶음만 메모리에 둡니다. `chunkSize`행마다 한 번씩 읽습니다. 옵션이 잘못되면 `invalid-interchange-options`, `signal`로 취소하면 `interchange-aborted`, `maxRows`를 넘으면 `row-ceiling-exceeded`, 읽거나 쓰는 중에 실패하면 `interchange-failed`로 끝납니다. `begin` 뒤에 실패하면 어댑터의 `abort`를 호출합니다.',
  TabularExportAdapter: '내보낸 행을 받는 곳입니다. `begin`을 한 번 호출하고, 행을 최대 `chunkSize`개씩 `write`로 넘긴 뒤 `end`가 반환한 값을 내보내기의 결과로 사용합니다. 중간에 멈추면 `end` 대신 `abort`를 호출하므로 열어 둔 자원을 정리할 수 있습니다. 호출마다 끝나기를 기다리므로 쓰기가 느려도 행이 메모리에 쌓이지 않습니다.',
  TabularExportController: '내보내기가 컨트롤러에서 사용하는 부분인 현재 상태입니다.',
  TabularExportRow: '내보낸 행 하나입니다. 행의 식별자와, `begin`이 받은 열 순서대로 놓인 값을 담습니다.',
  createTabularCSVExportAdapter: 'RFC 4180 CSV로 내보내는 기본 어댑터입니다. 행은 CRLF로 끝나고, 쉼표나 따옴표, 줄바꿈이 있는 값은 따옴표로 감쌉니다. 스프레드시트가 수식으로 읽을 수 있는 텍스트는 수식으로 실행되지 않게 바꾸고, 숫자는 그대로 둡니다. `sink`를 지정하면 쓴 내용을 보관하지 않아 메모리에는 한 묶음만 남습니다.',
  isTabularFormulaText: '스프레드시트가 텍스트를 수식으로 읽을 수 있는지 판단합니다. 앞의 공백과 제어 문자를 뺀 첫 글자가 `=`, `+`, `-`, `@`나 각각의 전각 문자이거나, 앞부분에 탭이나 캐리지 리턴이 있으면 `true`입니다. OWASP의 CSV injection 기준을 따릅니다.',
  neutralizeTabularFormula: '스프레드시트가 수식으로 읽을 수 있는 텍스트 앞에 작은따옴표를 붙여 일반 텍스트로 만듭니다. 원래 작은따옴표로 시작하는 텍스트에도 하나를 더 붙이므로 `restoreTabularFormula`가 원래 텍스트를 그대로 되돌립니다.',
  restoreTabularFormula: '`neutralizeTabularFormula`의 반대로, 내보낼 때 텍스트 앞에 붙인 작은따옴표를 뺍니다.',
  serializeTabularCSVRecord: '한 행을 줄바꿈 없는 RFC 4180 CSV로 만듭니다. 수식으로 읽히지 않게 바꾼 텍스트와, 빈 줄로 읽힐 수 있는 빈 값 하나짜리 행은 항상 따옴표로 감쌉니다.',
  serializeTabularHTMLTable: '값을 HTML 표로 만듭니다. 텍스트는 이스케이프하고 줄바꿈은 `<br>`로 바꾸며, 머리글 행은 `thead`에 넣습니다.',
  serializeTabularTSV: '값을 탭으로 구분한 텍스트로 만들고 행 사이에 LF를 넣습니다. 필요한 값만 따옴표로 감싸므로 스프레드시트에 붙여넣어도 같은 셀로 읽힙니다. 복사한 수식은 사용자가 복사한 값이므로 바꾸지 않습니다.',

  // Table import, copy and paste
  createTabularCSVImportAdapter: '문자열이나 나눠 받은 텍스트에서 RFC 4180 CSV를 읽는 기본 어댑터입니다. CRLF, CR, LF와 바이트 순서 표시, 따옴표 안의 줄바꿈, 빈 줄을 처리합니다. 머리글과 값의 개수가 다른 행은 `column-count`로 알리고 건너뛰며, 머리글에 같은 열이 두 번 있으면 모든 행을 `duplicate-column`으로 알립니다. 전체 크기와 관계없이 읽는 중인 행만 메모리에 둡니다.',
  importTabular: '어댑터로 읽은 행을 하나씩 검사해 올바른 행을 묶음으로 `commit`에 전달합니다. 잘못된 행은 건너뛰고 알린 뒤 계속합니다. 문제는 `maxErrors`개까지만 보관하고, 한 묶음의 `commit`이 끝나야 다음 묶음을 읽습니다. 옵션이 잘못되면 `invalid-interchange-options`, `signal`로 취소하면 `interchange-aborted`, 어댑터나 검사 함수, `commit`이 실패하거나 `commit`이 알린 행의 수가 맞지 않으면 `interchange-failed`로 끝납니다. 이미 저장한 묶음은 되돌리지 않습니다.',
  TabularImportAdapter: '원본을 행 단위로 읽습니다. `parse`는 비동기로도 반복할 수 있어, 나뉘어 도착하는 원본을 전부 보관하지 않고 오는 대로 읽습니다. `validate`는 읽은 행을 검사해 문제를 반환하고, 올바른 행이면 빈 목록을 반환합니다.',
  TabularImportCommitResult: '전달한 묶음에서 저장한 행과 거절한 행의 수입니다.',
  TabularImportIssue: '행을 가져올 수 없는 이유입니다. 문제가 있는 값이 하나로 정해지면 `columnID`로 알립니다.',
  TabularImportRecord: '원본의 행 하나입니다. 읽은 행이나, 읽지 못한 이유를 담습니다. `index`는 데이터 행을 0부터 셉니다.',
  TabularCSVImportRow: 'CSV의 행 하나입니다. 열 ID마다 텍스트 값을 담습니다.',
  TabularTextMatrix: '스프레드시트나 CSV 파일, 클립보드에서 읽은 텍스트를 행과 열로 담습니다. 행마다 길이가 다를 수 있습니다.',
  parseTabularCSV: 'RFC 4180 형식의 쉼표로 구분한 텍스트를 읽습니다. 값이 `maxCells`개를 넘으면 `range-cell-ceiling-exceeded`로 실패합니다.',
  parseTabularTSV: '클립보드의 탭으로 구분한 텍스트를 읽습니다. 따옴표로 감싼 값 안의 탭과 줄바꿈, 겹따옴표를 처리하고 LF, CR, CRLF를 모두 줄바꿈으로 읽습니다. 값이 `maxCells`개를 넘으면 `range-cell-ceiling-exceeded`로 실패합니다.',
  parseTabularHTMLTable: '브라우저나 스프레드시트가 클립보드에 넣은 HTML에서 첫 번째 표를 읽습니다. 표의 행과 셀만 읽고 `html`과 `body`, `StartFragment` 주석, 스타일은 무시합니다. 안에 든 표는 그 셀의 텍스트로 읽습니다. 공백은 화면에 보이는 대로 합치고 `<br>`은 줄바꿈으로 읽습니다. `colspan`은 빈 셀로 채우고 행 병합은 펼치지 않습니다. 셀이 `maxCells`개를 넘으면 `range-cell-ceiling-exceeded`로 실패합니다.',
  getTabularRangeValues: '셀 범위에 있는 값을 불러온 행에서 읽습니다. 전달한 범위, 선택한 셀 범위, 현재 셀 순서로 대상을 정합니다. 셀이 없는 상세 행은 빼고 그룹 행은 가진 셀을 읽습니다. 범위 안에 읽지 않은 구간이 있으면 빼고 `complete`로 알립니다.',
  TabularRangeValues: '범위 안의 값입니다. 그리드에 보이는 순서대로 행과 열로 담습니다.',
  TabularRangeProjection: '범위 읽기와 붙여넣기에 필요한 그리드의 상태입니다. 행, 보이는 열, 커서, 셀 범위와 셀을 편집할 수 있는지 판단하는 함수를 담습니다. `DataGridProjection`과 `DataTreeGridProjection`을 그대로 전달할 수 있습니다.',
  mapPasteRange: '텍스트를 `anchor` 셀부터 그리드에 맞춰 놓습니다. 값은 보이는 열을 따라 오른쪽으로, 행은 상세 행을 건너뛰며 아래로 놓습니다. 그리드를 벗어난 값은 잘라 내고 편집할 수 없는 셀은 건너뛰어 나머지를 붙여넣습니다. 읽지 않은 구간을 만나면 거기에서 멈춥니다. 텍스트가 비었거나 `anchor`가 그리드의 셀이 아니면 `invalid-cell-range`로 실패합니다.',
  TabularPasteChange: '붙여넣기로 바꿀 셀 하나입니다. 셀의 위치와 텍스트에서 읽은 값을 담습니다.',
  TabularPasteMapping: '붙여넣기의 결과입니다. `changes`를 `commit-values` 이벤트에 전달합니다.',

  // Fields
  CalendarGranularity: '달력에서 고르는 단위입니다. 하루, 한 주, 한 달, 한 해 중 하나입니다.',
  ClearableInputFieldExpose: '이메일, URL, 전화번호, 검색 필드의 템플릿 ref로 사용할 수 있는 기능입니다.',
  InputFieldExpose: '비밀번호 필드의 템플릿 ref로 사용할 수 있는 기능입니다.',
  TextFieldExpose: '텍스트 필드의 템플릿 ref로 사용할 수 있는 기능입니다.',
  koreaTelPolicies: '전화번호 필드에 사용할 한국 번호 규칙입니다. 값은 `+821012345678`처럼 `+82`와 맨 앞의 0을 뺀 번호이고, 화면에는 `010-1234-5678`로 표시합니다. 휴대전화 010, 서울 02, 지역 번호 031~033, 041~044, 051~055, 061~064, 인터넷전화 070을 받으며, 0으로 시작하거나 `+82`로 시작하는 번호를 모두 입력할 수 있습니다. 011과 016~019, 050, 080, 1588 같은 번호는 받지 않습니다. `parse`는 지원하지 않는 번호에 `null`을 반환하고, `format`은 지원하지 않는 값을 그대로 반환합니다.',
  NumberFormat: '필드에 숫자를 표시할 방식입니다. `Intl.NumberFormat`의 옵션을 사용하며, 로캘을 지정하지 않으면 앱의 로캘을 따릅니다.',
  TextMatchAnchor: '검색어가 텍스트의 어디에 있어야 하는지 정합니다.',
  TextMatchSensitivity: '두 글자를 다르게 볼 차이의 종류입니다. `Intl.Collator`의 sensitivity와 같은 값을 사용합니다.',

  // Styles and themes
  sidebarCollapsedRestoreAttribute: '저장한 사이드바 상태를 첫 화면부터 보여 줄 때 사용하는 속성 이름입니다. 문서나 Dashboard의 상위 요소에 지정하면 접을 수 있는 사이드바를 전환 효과 없이 접힌 모양으로 표시합니다. 정적으로 렌더링한 페이지는 펼친 상태로 도착하므로 첫 화면을 그리기 전에 지정하고, `sidebarCollapsed`에 저장한 값을 넣어 화면에 반영한 뒤 제거합니다.',
  styleColorPairs: '컴포넌트가 겹쳐 그리는 전경색과 배경색의 조합입니다. 읽는 글자는 대비가 4.5:1 이상이고, 선과 포커스 표시처럼 알아보기만 하면 되는 것은 3:1 이상입니다.',
  FieldVariant: '필드의 모양입니다. 테두리로 표시하거나, 테두리 없이 배경을 채웁니다.',
  SliderVariant: '슬라이더의 모양입니다. 컨트롤 높이만큼 굵은 막대나, 필드 안의 가는 막대로 표시합니다.',
  ColorScheme: '`light`와 `dark`는 한 가지 색상으로 고정하고, `system`은 운영체제 설정을 따릅니다. 지정하지 않으면 `system`입니다.',
  Density: '화면이 내용에 주는 여백입니다. 지정하지 않으면 `comfortable`입니다. `compact`는 편집기처럼 한 화면에 많은 것을 보여 줄 때 글자 크기는 유지하고 컨트롤과 여백을 줄입니다. `spacious`는 상점처럼 넉넉한 화면에 사용합니다.',
  ThemeOverrides: '`color`, `fontSize`, `radius`, `space`처럼 꾸밀 대상별로 묶은 테마 값입니다. 색상을 문자열로 지정하면 기준 색이 바뀌고, `{ accent: { base: \'#6748a2\', hover: \'#573a8e\' } }`처럼 객체로 지정하면 단계별 색도 바꿀 수 있습니다. 적지 않은 단계는 기준 색에서 계산합니다.',
  createTheme: '메인컬러 하나로 밝은 화면과 어두운 화면의 테마를 만듭니다. 색은 `#rrggbb`, `rgb()`, `hsl()`, `oklch()`로 지정합니다. 메인컬러를 그대로 쓸 수 있으면 채움 색으로 사용하고, 나머지 색은 겹치는 배경에서 읽을 수 있는 가장 가까운 색으로 정합니다. `measureThemeContrast(theme)`로 재면 글자는 4.5:1, 표시는 3:1 이상입니다. 상태와 차트 색은 테마 기본값을 유지합니다. 테마의 다른 값은 `defineTheme`과 같은 형식으로 `definition`에 지정하며, 바꾸지 않고 그대로 사용합니다. 배경색을 지정하면 그 위에서 읽히도록 글자색을 맞춥니다.',
  explainTheme: '`createTheme`가 메인컬러를 어떻게 바꾸는지 설명합니다. 채움 색이 메인컬러와 달라진 이유와 비슷해 보이는 상태 색을 알려 주므로 색을 고르는 화면에 사용할 수 있습니다. `createTheme`와 같은 인자를 받습니다.',
  ThemeColorChange: '채움 색이 메인컬러와 달라진 이유입니다. `limit`은 메인컬러가 밝은 화면의 글자색보다 어둡거나 어두운 화면의 글자색보다 밝다는 뜻입니다. `neutral`은 배경에 묻히는 회색을 글자색으로 바꿨다는 뜻입니다. `surface`는 배경과 구별되도록, `label`은 색 위의 글자를 읽을 수 있도록 옮겼다는 뜻입니다.',
  measureThemeContrast: '밝은 화면과 어두운 화면에서 컴포넌트가 겹쳐 그리는 색의 대비를 잽니다.',
  useColorScheme: '문서의 색상 모드를 읽고 바꿉니다. `light`와 `dark` 중 하나로 고정하거나 `system`으로 운영체제 설정을 따릅니다. 선택을 저장하고, Nuxt 모듈이나 Vite 플러그인이 첫 화면을 그리기 전에 복원합니다. 서버와 브라우저가 같은 화면을 그리도록 마운트하기 전까지는 `system`입니다.',

  // Virtual layouts
  createUniformExtentIndex: '항목의 공통 크기 또는 추정 크기로 위치 인덱스를 만듭니다. 크기가 다른 항목만 따로 기록합니다.',
}

/** What the other signatures of an overloaded function do. */
export const apiSignatureNotes: Readonly<Partial<Record<string, readonly string[]>>> = {
  useOverlay: [
    '옵션 없이 호출하면 전달할 값과 준비 과정 없이 엽니다.',
    '입력 타입만 지정하면 준비 과정 없이 열고, `triggerInput`, `bind`, `requestOpen`으로 전달한 입력을 `data`로 받습니다.',
    '`load`를 지정하면 입력으로 `load`를 실행하고 그 결과로 엽니다.',
  ],
}
