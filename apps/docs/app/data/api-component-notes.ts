import type { ApiNote, ApiNotes } from './catalog-reference.ts'

const buttonTone = '버튼의 의미 색상을 지정합니다. 지정하지 않으면 `solid`와 `soft`는 강조색을, `outline`과 `ghost`는 글자색을 사용합니다.'

const buttonVariant: ApiNote = { description: '버튼의 시각적 강조 방식을 선택합니다.', default: 'solid' }

const calendarSheet: ApiNote = {
  description: '좁은 화면에서 달력을 화면 아래쪽의 모달 시트로 표시합니다. 기준 너비는 AppProvider의 `screens`에서 정하며, 열려 있는 동안 화면이 바뀌면 모양도 바뀝니다.',
  default: 'true',
}

const highlight: ApiNotes = {
  'highlighted-value': '키보드나 포인터가 있는 항목을 연결합니다. 없으면 `null`입니다. 아직 목록에 없는 항목을 지정하면 그 항목이 생길 때 강조하고, 강조한 항목이 사라지면 다른 항목을 새 값으로 전달합니다.',
  'default-highlighted-value': '처음 강조할 항목입니다. 지정하지 않으면 선택한 항목이나 첫 항목에서 시작하고, `null`이면 강조하지 않습니다.',
}

const renderedItems = '지금 렌더링한 옵션의 식별자 목록입니다. 긴 목록에서 보이는 옵션만 렌더링할 때 지정합니다. 지정하지 않으면 모든 옵션을 렌더링한 것으로 봅니다.'

const itemName: ApiNote = { description: '항목의 이름을 반환합니다. 글자를 입력해 항목을 찾을 때 사용합니다.', default: 'id => id' }

const optionalItemName = '항목의 이름을 반환합니다. 지정하면 글자를 입력해 항목을 찾을 수 있습니다.'

const sharedTrigger: ApiNotes = {
  side: '활성 트리거를 중심으로 우선 열릴 방향을 지정합니다.',
  align: { description: '활성 트리거를 기준으로 시작, 가운데, 끝 중 어디에 맞출지 지정합니다.', default: 'center' },
  'side-offset': { description: '활성 트리거와의 거리를 픽셀로 지정합니다.', default: '8' },
  '#default': '트리거를 배치합니다. 트리거마다 고유한 값으로 `trigger(value)`를 연결합니다.',
}

const filterController = '필터를 읽고 쓸 Table, Grid 또는 TreeGrid 컨트롤러를 지정합니다.'

const columnFilter: ApiNotes = {
  controller: filterController,
  column: '필터를 적용할 열을 지정합니다. 열 정의에 `filter` 기능이 있어야 합니다.',
  predicate: '필터에 사용할 비교 조건을 지정합니다. 지정하지 않으면 컨트롤의 종류에 맞는 조건을 사용합니다.',
  id: '편집할 필터의 식별자를 지정합니다. 한 열에 필터가 여럿일 때 사용하며, 지정하지 않으면 그 열에 적용한 필터를 편집합니다.',
  options: '하나 또는 여러 개를 고르는 `choice`와 `multiple` 컨트롤의 선택지를 전달합니다.',
}

const columnNames = '열 id마다 표시할 열 이름을 전달합니다. 이름이 없는 열은 id를 표시합니다.'

const outcomeStatus = (event: string): ApiNote => ({
  description: `결과를 버튼 옆에 글로 표시합니다. \`hidden\`이면 표시하지 않고 보조 기술에만 알리므로 이벤트(\`${event}\`, \`@error\`)를 받아 직접 표시합니다.`,
  default: 'visible',
})

const cellEditor: ApiNotes = {
  column: '이 편집기가 값을 쓸 열을 지정합니다. 행은 편집기를 렌더링한 행입니다.',
}

const columnResizeHandle: ApiNotes = {
  step: { description: '화살표 키를 한 번 누를 때 바꿀 너비를 픽셀로 지정합니다. <kbd>Shift</kbd>를 함께 누르면 네 단계씩 바꿉니다.', default: '8' },
}

const nativeEditor: ApiNotes = {
  'commit-on': '`settle`은 <kbd>Enter</kbd>나 포커스 이동에서, `change`는 입력이 값을 바꿀 때도 셀 값을 확정합니다. 지정하지 않으면 네이티브 선택 상자와 체크박스는 `change`, 나머지는 `settle`입니다.',
}

const nullable ='빈 값을 `null`로 저장합니다. 켜지 않으면 빈 값을 받지 않습니다.'

const fieldVariant: ApiNote = { description: '입력 상자의 모양을 테두리(`outline`)와 옅은 배경(`soft`) 중에서 선택합니다.', default: 'outline' }

const expansion: ApiNotes = {
  'expanded-values': '펼쳐진 하위 항목의 식별자 목록을 연결합니다.',
  '@update:expanded-values': '펼침 상태가 바뀌면 펼쳐진 항목의 식별자 목록을 전달합니다.',
}

const typedDraft: ApiNotes = {
  draft: '편집 중인 문자열을 외부 상태와 연결합니다.',
  'default-draft': '편집 문자열을 외부에서 제어하지 않을 때 사용할 초기값입니다. `null`이면 현재 값을 표시합니다.',
  '@update:draft': '편집 중인 문자열이 바뀌면 새 값을 전달합니다.',
}

const gridEdit: ApiNotes = {
  'edit-mode': '그리드에서 셀을 편집하는 모드를 외부 상태와 연결합니다.',
  'default-edit-mode': '편집 모드를 외부에서 제어하지 않을 때 사용할 초기 모드입니다.',
  '@update:edit-mode': '셀 탐색과 편집 사이에서 모드가 바뀌면 새 모드를 전달합니다.',
}

const panel: ApiNotes = {
  title: '팝업 제목에 표시할 텍스트를 지정합니다.',
  controller: '열기와 닫기, 열기 전 준비 상태를 외부에서 제어할 컨트롤러를 연결합니다.',
  'move-label': '팝업 이동을 시작하는 손잡이의 접근성 이름을 지정합니다.',
  'show-close': '패널 헤더에 닫기 버튼을 표시합니다.',
  movable: '열린 패널의 위치를 포인터나 키보드로 옮길 수 있게 합니다.',
  'remember-position': '다시 열 때 이전에 옮긴 패널 위치를 복원합니다.',
  'swipe-to-dismiss': '패널을 지정된 방향으로 밀어 닫을 수 있게 합니다.',
  'swipe-threshold': '패널을 밀어 닫는 동작을 확정하기 위한 거리 기준을 지정합니다.',
  'swipe-velocity-threshold': '패널을 밀어 닫는 동작을 확정하기 위한 속도 기준을 지정합니다.',
  inline: '패널을 오버레이로 열지 않고 본문 안에 배치합니다. 항상 닫힌 상태로 두고 `unmount-on-exit`를 끈 채 사용합니다.',
  block: '인라인 시트가 배치 영역의 가로 공간을 채웁니다.',
}

const guideNotes: Readonly<Record<string, ApiNotes>> = {
  'alert-dialog': panel,
  anchor: {
    'tab-index': '키보드 <kbd>Tab</kbd> 탐색에서 링크의 순서를 지정합니다.',
    replace: '내부 이동 시 브라우저 방문 기록의 현재 항목을 교체합니다.',
    '#content': '링크 상태를 받아 실제 링크 콘텐츠를 구성합니다.',
  },
  'async-action': { '@status-change': '실행 상태가 바뀌면 이전 상태, 현재 상태, 사유와 함께 성공 결과, 실패 오류 또는 취소 사유를 받습니다.' },
  'copy-to-clipboard': { '@status-change': '복사 시작, 성공, 실패와 피드백 초기화로 상태가 바뀌면 이전 상태, 현재 상태와 사유를 받습니다. 실패하면 `detail.error`도 받습니다.' },
  carousel: {
    paused: '자동 재생을 일시 정지할지 외부 상태와 연결합니다.',
    'default-paused': '자동 재생의 초기 일시 정지 상태를 지정합니다.',
    autoplay: '슬라이드를 자동으로 넘길지와 재생 옵션을 지정합니다. `delayMs`는 슬라이드마다 머무는 시간이며, 지정하지 않으면 5000밀리초입니다. 포인터가 올라와 있거나 포커스가 안에 있는 동안에는 기다리며, `pauseOnHover`와 `pauseOnFocus`로 끌 수 있습니다. 사용자가 직접 슬라이드를 옮기면 자동 재생을 멈추며, `stopOnInteraction`을 `false`로 두면 계속합니다.',
    'get-slide-label': '식별자와 현재 순서, 전체 개수로 각 슬라이드의 접근성 이름을 만듭니다.',
    'get-indicator-label': '해당 슬라이드로 이동하는 인디케이터의 접근성 이름을 만듭니다.',
    'indicator-group-label': '슬라이드 인디케이터를 묶는 영역의 접근성 이름입니다.',
    'get-pause-label': '일시 정지 여부에 따라 재생 버튼의 접근성 이름을 만듭니다.',
    '@update:paused': '자동 재생의 일시 정지 상태가 바뀌면 새 값을 전달합니다.',
    wrap: '마지막 슬라이드 다음에 첫 슬라이드로 순환할 수 있게 합니다.',
  },
  'checkbox-tree': { ...expansion, 'text-value': optionalItemName, 'disabled-propagation': '부모 노드의 비활성 상태를 자식에게 전파할지 지정합니다.' },
  'color-picker': {
    ...typedDraft,
    format: '색상 값을 표시하거나 편집할 색상 형식을 지정합니다.',
    'default-format': '색상 형식을 외부에서 제어하지 않을 때 사용할 초기 형식입니다.',
    'allow-alpha': '투명도를 바꿀 수 있게 합니다. 켜지 않으면 모든 색을 불투명하게 다루며, 투명한 색을 연결하면 불투명하게 바꾼 값을 전달합니다.',
    'channel-step': { description: '빨강, 초록, 파랑 입력에서 화살표 키를 한 번 누를 때 바뀌는 폭입니다. 0에서 255 사이 값을 기준으로 지정합니다.', default: '1' },
    'alpha-step': '투명도 입력에서 화살표 키를 한 번 누를 때 바뀌는 폭입니다. 0에서 255 사이 값 기준이며, 지정하지 않으면 입력에 표시되는 가장 작은 단위로 움직입니다.',
    '@update:format': '색상 형식이 바뀌면 새 형식을 전달합니다.',
    coordinate: '색상 모델에서 이 입력이 편집할 좌표를 지정합니다.',
  },
  calendar: { 'browse-periods': { description: '이전과 다음 버튼으로 선택할 수 있는 날짜가 있는 기간으로만 이동합니다. 그런 기간이 없으면 버튼을 비활성화합니다.', default: 'false' } },
  'cascade-select': { variant: '필드의 모양을 테두리(`outline`)와 옅은 배경(`soft`) 중에서 선택합니다. 본문에 목록만 표시할 때는 적용하지 않습니다.' },
  combobox: {
    variant: fieldVariant,
    inline: '결과 목록을 팝업으로 띄우지 않고 본문 안에 표시합니다.',
    'anchor-to': '결과 목록을 배치할 기준을 지정합니다. `input`은 입력 전체, `caret`은 입력 커서 위치입니다.',
    autocomplete: '입력에 따라 결과 목록이 달라지는지 보조 기술에 알립니다. 무엇을 입력해도 목록이 같으면 `none`을 지정합니다.',
    'item-id': '옵션의 값에서 DOM id를 생성하는 함수를 지정합니다.',
    '@accept': '사용자가 옵션을 수락하면 그 옵션의 id를 전달합니다.',
    clear: '선택한 값과 입력한 텍스트를 함께 비웁니다. 비활성이거나 읽기 전용이면 아무것도 바꾸지 않고 `false`를 반환합니다.',
  },
  'context-menu': {
    strategy: { description: '메뉴를 배치할 CSS 위치 지정 방식을 `absolute` 또는 `fixed`로 선택합니다.', default: 'fixed' },
    'side-offset': { description: '메뉴를 연 위치와 메뉴 사이의 거리를 픽셀로 지정합니다.', default: '0' },
  },
  dashboard: {
    '@update:sidebar-collapsed': '사이드바가 접히거나 펼쳐지면 새 접힘 상태를 전달합니다.',
    current: '이 항목이 현재 페이지를 가리킨다는 접근성 상태를 지정합니다.',
    active: '탐색 항목을 활성 스타일로 표시할지 지정합니다.',
    'disclosure-label': '하위 탐색 항목을 펼치거나 접는 조작의 접근성 이름을 지정합니다.',
    expanded: '하위 탐색 목록의 펼침 상태를 외부 상태와 연결합니다.',
    '@update:expanded': '하위 탐색 목록의 펼침 상태가 바뀌면 새 값을 전달합니다.',
    '#children': '이 항목이 펼쳐졌을 때 표시할 하위 탐색 항목을 렌더링합니다.',
    'sticky-header': '패널을 스크롤할 때 헤더를 상단에 고정합니다.',
    fade: '사이드바에서 스크롤할 수 있는 방향의 가장자리에 페이드를 표시합니다.',
    'toggle-target': '사이드바 전환 버튼을 배치할 DOM 대상을 지정합니다. 지정하면 toggle-placement보다 우선합니다.',
    'toggle-placement': '사이드바 전환 버튼을 머리글 옆(top)이나 맨 아래(bottom)에 배치합니다. 맨 아래에 두면 접힌 상태에서도 계속 보입니다.',
    'toggle-button-style': '사이드바 전환 버튼의 크기와 강조 방식을 지정합니다.',
    '#collapsed-header': '사이드바가 접힌 상태에서 표시할 헤더를 렌더링합니다.',
    '#navigation-header': '사이드바 탐색 목록 앞에 표시할 헤더를 렌더링합니다.',
    scrollNavigationToTop: '사이드바 탐색 목록을 맨 위로 스크롤합니다.',
  },
  'date-field': {
    granularity: { description: '날짜를 일, 월 또는 연도 단위로 표시합니다.', default: 'day' },
    sheet: calendarSheet,
    variant: fieldVariant,
  },
  'date-range-field': {
    granularity: { description: '날짜 범위를 일, 월 또는 연도 단위로 표시합니다.', default: 'day' },
    sheet: calendarSheet,
    variant: fieldVariant,
    format: '각 범위 끝점의 날짜를 표시할 문자열을 반환합니다.',
    'start-placeholder': '시작 날짜가 없을 때 표시할 안내 문구입니다.',
    'end-placeholder': '종료 날짜가 없을 때 표시할 안내 문구입니다.',
  },
  'date-time-field': { sheet: calendarSheet, variant: fieldVariant },
  'date-time-range-field': { sheet: calendarSheet, variant: fieldVariant },
  dialog: panel,
  disclosure: {
    'content-id': '트리거가 접근성 속성으로 참조할 콘텐츠 영역의 id를 지정합니다.',
    flush: '콘텐츠 영역의 기본 안쪽 여백을 제거합니다.',
  },
  drawer: panel,
  editable: {
    as: { description: '기본 요소 대신 렌더링할 HTML 태그나 Vue 컴포넌트를 지정합니다.', default: 'span' },
    '@editing-change': '읽기와 편집 상태가 전환될 때 새 상태를 전달합니다.',
    normalize: '입력값을 확정하기 전에 정규화하는 함수를 지정합니다.',
    size: '높이와 글자의 크기를 `xs`, `sm`, `md`, `lg`, `xl` 중에서 선택합니다. 지정하지 않으면 주변 글자의 크기와 줄 높이를 따릅니다.',
  },
  feed: {
    '@request-window': '앞이나 뒤의 항목을 더 요청하면 방향, 그쪽 끝의 항목, 목록 번호와 요청 번호를 담은 객체 하나를 전달합니다.',
    '#item': '각 피드 항목의 데이터와 상태를 받아 내용을 렌더링합니다.',
  },
  'file-input': {
    '@drag-change': '선택 영역의 파일 드래그가 시작되거나 끝나면 드래그 여부와 사유를 차례로 받습니다.',
    '@change': '선택이 적용되면 파일 목록과 변경 출처를 전달합니다.',
    '@reject': '정책에 의해 파일 선택이 거절되면 오류를 전달합니다.',
    'max-accept-code-units': '파일 형식 제한 문자열에서 처리할 UTF-16 코드 단위의 상한을 지정합니다.',
    'max-metadata-code-units': '파일 메타데이터에서 처리할 UTF-16 코드 단위의 상한을 지정합니다.',
    clear: '선택한 파일을 모두 비우고 조작이 적용됐는지 반환합니다.',
    selectFiles: '전달한 파일을 검증해 입력에 선택하고 조작이 적용됐는지 반환합니다.',
    removeFile: '선택한 파일 중 지정한 위치의 파일을 하나 제거하고 조작이 적용됐는지 반환합니다.',
    refresh: '현재 네이티브 파일 입력의 선택 상태를 다시 읽습니다.',
  },
  'file-upload': {
    '@file-change': '선택한 파일이 바뀌면 이전 파일, 현재 파일과 변경 출처를 받습니다.',
    '@status-change': '전송 상태가 바뀌면 이전 상태, 현재 상태, 사유와 파일 및 시도 정보를 받습니다. 성공하면 `detail.receipt`를, 실패하면 `detail.failure`를 받습니다.',
    '#upload': '업로드를 시작하는 동작과 상태를 받아 시작 버튼을 구성합니다.',
    '#cancel': '업로드를 중단하는 동작과 상태를 받아 취소 버튼을 구성합니다.',
  },
  'file-upload-queue': {
    '@item-status-change': '대기열 항목의 전송 상태가 바뀌면 항목 ID, 시도 정보, 이전 상태, 현재 상태와 결과를 받습니다.',
    start: '지정한 항목의 전송을 시작합니다.',
    cancel: '지정한 항목의 전송을 중단합니다.',
    reset: '지정한 항목의 전송 상태를 초기화합니다.',
    getItem: '식별자로 업로드 대기열의 항목을 조회합니다.',
  },
  form: {
    issues: '폼의 오류 목록에 반영할 검증 결과를 전달합니다.',
    validate: '폼 값을 검증하고 찾은 문제를 반환하는 함수를 지정합니다.',
    'validate-on': '사용자 입력 중 검증을 처음 실행할 상호작용을 지정합니다.',
    'revalidate-on': '검증을 마친 값을 다시 검사할 상호작용을 지정합니다.',
    'map-submit-error': '제출 시 발생한 오류를 폼에서 표시할 문제로 변환합니다.',
    'prepare-submission': '폼이 제출할 값을 수집하기 전에 컨트롤 상태를 정리하는 함수를 등록합니다.',
    'label-mode': '레이블을 단일 입력의 `for`, 접근성 참조 또는 필드셋의 `legend`로 연결합니다.',
    '#message': '필드 상태를 받아 메시지 또는 오류 설명을 렌더링합니다.',
    select: '폼이나 필드 상태에서 구독할 부분을 고르는 함수를 지정합니다.',
    equals: '이전 구독값과 새 구독값이 같은지 비교하는 함수를 지정합니다.',
  },
  fullscreen: { '@active-change': '브라우저에서 대상 요소의 실제 전체 화면 활성 여부가 바뀌면 이전 값, 현재 값과 사유를 받습니다.' },
  grid: {
    ...gridEdit,
    '@edit-cancel': '편집을 취소한 셀의 식별자를 전달합니다.',
    '@edit-commit': '편집을 확정한 셀의 식별자를 전달합니다.',
    '@edit-start': '편집을 시작한 셀의 식별자를 전달합니다.',
  },
  'host-provider': {
    'create-id': '하위 컴포넌트가 사용하는 식별자를 생성할 함수를 지정합니다.',
    'layer-host': '하위 오버레이에서 사용할 레이어 호스트를 지정합니다.',
    active: '이 호스트의 하위 컴포넌트가 상호작용할 수 있는 상태인지 지정합니다.',
  },
  image: {
    srcset: '같은 이미지를 다른 너비나 픽셀 밀도로 준비한 후보입니다. HTML의 `srcset`과 같은 형식으로 적습니다. 지정하면 연결한 이미지 서비스를 거치지 않습니다.',
    sizes: '이미지가 표시될 너비를 화면 조건에 따라 지정합니다. HTML의 `sizes`와 같은 형식으로 적습니다.',
    crossorigin: '다른 출처의 이미지를 요청할 때 자격 증명을 보낼지 지정합니다.',
    referrerpolicy: '이미지를 요청할 때 전달할 리퍼러 정보의 범위를 지정합니다.',
    '@load': '이미지가 준비되면 한 번 실행합니다. 브라우저가 고른 주소 `src`와 이미지의 원래 크기 `width`, `height`를 받습니다.',
    '@error': '이미지를 불러오지 못하면 한 번 실행합니다. 실패한 주소 `src`를 받습니다.',
  },
  'infinite-scroll': {
    content: '크기 변화를 관찰할 스크롤 콘텐츠 요소를 지정합니다.',
    '@load-status-change': '불러오기 상태가 바뀌면 이전 상태, 현재 상태, 사유와 방향, 요청 세대, 자동 실행 여부를 받습니다.',
  },
  'scroll-spy': { '@active-id-change': '활성 섹션이 바뀌면 이전과 현재의 섹션 ID와 사유를 받습니다.' },
  lightbox: {
    '@update:index': '표시 중인 이미지가 바뀌면 새 인덱스를 전달합니다.',
  },
  listbox: {
    ...highlight,
    'text-value': itemName,
    'rendered-items': renderedItems,
    'clear-on-escape': 'Escape 키로 선택을 지울지 정합니다. `false`이면 Escape를 상위 요소로 넘깁니다.',
  },
  'meter-group': {
    low: '측정값이 낮은 구간에 해당하는지 판단할 경계를 지정합니다.',
    high: '측정값이 높은 구간에 해당하는지 판단할 경계를 지정합니다.',
    optimum: '측정 범위에서 바람직한 값으로 표시할 기준을 지정합니다.',
  },
  'multi-thumb-slider': { 'allow-cross': '슬라이더 손잡이가 서로의 위치를 지나갈 수 있게 합니다.' },
  'navigation-menu': { as: { description: '기본 요소 대신 렌더링할 HTML 태그나 Vue 컴포넌트를 지정합니다.', default: 'nav' } },
  'number-field': {
    variant: fieldVariant,
    getText: '편집 중인 글자를 반환합니다. `format`을 지정한 필드도 편집용 숫자를 돌려줍니다.',
    commitValue: '지정한 값을 필드에 확정하고 처리 결과를 반환합니다.',
    clear: '현재 입력 값을 지웁니다.',
    stepBy: '지정한 크기만큼 값을 바꿉니다. 크기는 `\'0.1\'`이나 `\'-1\'` 같은 십진수 문자열입니다.',
  },
  'overlay-motion-surface': {
    ...panel,
    'track-anchor': '팝업이 기준 요소를 따라 움직일 때 위치 변화를 추적합니다.',
    motion: '팝업의 위치와 크기 변경에 모션을 적용할지 지정합니다.',
    retarget: '현재 위치와 크기를 다시 측정해 진행 중인 전환의 목표를 갱신합니다.',
  },
  pagination: {
    'sibling-count': '현재 페이지의 양옆에 표시할 페이지 수를 지정합니다.',
    'show-edges': '첫 페이지와 마지막 페이지를 페이지 목록에 표시합니다.',
    'show-controls': '이전 및 다음 페이지 버튼을 표시합니다.',
    'get-page-label': '페이지 번호를 받아 이동 버튼의 접근성 이름을 만듭니다.',
    'get-control-label': '첫 페이지, 이전, 다음, 마지막 등 이동 조작의 접근성 이름을 만듭니다.',
    '@update:items-per-page': '한 페이지에 표시할 항목 수가 바뀌면 새 값을 전달합니다.',
  },
  'pin-input': {
    otp: '브라우저가 일회용 인증 코드를 자동으로 채울 수 있도록 입력 목적을 표시합니다.',
    accept: '입력하거나 붙여넣을 수 있는 문자를 제한합니다. 붙여넣은 코드의 공백은 언제나 빼고, 하이픈은 여기에서 허용하지 않으면 뺍니다.',
    inputmode: '휴대전화에 띄울 자판을 지정합니다. 문자가 섞인 코드에는 `text`를 사용합니다.',
    variant: fieldVariant,
  },
  popover: panel,
  primitive: { 'element-ref': '실제로 렌더링한 DOM 요소를 참조에 연결합니다.' },
  progress: { 'show-value': '진행 상태 표시와 함께 현재 값을 텍스트로 보여 줍니다.' },
  'quantity-field': {
    variant: fieldVariant,
    'default-display-unit': '표시 단위를 외부에서 제어하지 않을 때 시작할 단위를 지정합니다. 지정하지 않으면 단위계의 기본 단위로 시작합니다.',
    precision: '표시 단위로 보여 줄 소수 자릿수를 지정합니다. 저장하는 수량은 더 많은 자릿수를 가지므로 입력한 숫자가 그대로 다시 보입니다.',
    rounding: '지정한 자릿수에 맞춰 숫자를 보여 줄 때 사용할 반올림 방식을 지정합니다.',
    '@commit': '사용자가 편집을 끝내고 수량을 확정할 때 결과를 전달합니다.',
    '@update:display-unit': '수량의 표시 단위가 바뀌면 새 단위를 전달합니다.',
  },
  'radio-group': { '#option-label': '라디오 옵션의 레이블을 직접 렌더링합니다.' },
  'scroll-area': {
    'viewport-id': '스크롤 뷰포트의 DOM id를 지정합니다.',
    tabindex: '스크롤 뷰포트의 키보드 <kbd>Tab</kbd> 순서를 지정합니다.',
    refresh: '스크롤 위치와 뷰포트 크기, 경계 상태를 다시 읽습니다.',
    state: '페이드 표시를 계산하는 데 사용할 스크롤 상태를 전달합니다.',
    viewport: '스크롤 크기와 위치를 기준으로 삼을 뷰포트 요소를 지정합니다.',
    edges: '페이드를 적용할 스크롤 영역의 가장자리를 지정합니다.',
    sticky: '페이드로부터 따로 처리할 고정 행이나 열의 요소를 지정합니다.',
  },
  select: {
    ...highlight,
    variant: fieldVariant,
    'text-value': itemName,
    'rendered-items': renderedItems,
    'form-options': '선택값이 폼에 참여할 때 적용할 옵션을 지정합니다.',
  },
  sheet: panel,
  slider: {
    'page-step': { description: '<kbd>Page Up</kbd> 또는 <kbd>Page Down</kbd>을 한 번 누를 때 이동할 단계 수를 지정합니다.', default: '10' },
    role: '슬라이더가 보조 기술에 노출할 역할을 지정합니다.',
  },
  'spin-button': {
    ...typedDraft,
    variant: fieldVariant,
    page: { description: '<kbd>Page Up</kbd> 또는 <kbd>Page Down</kbd>을 한 번 누를 때 이동할 단계 수를 지정합니다.', default: '10' },
    parse: '편집 중인 문자열을 확정할 숫자 값으로 해석합니다.',
  },
  'tags-input': {
    'default-input-value': '아직 태그로 추가하지 않은 입력의 초기 문자열을 지정합니다.',
    'remove-label': '개별 태그 제거 버튼의 접근성 이름을 지정합니다.',
    'allow-duplicate': '같은 값을 가진 태그의 추가를 허용합니다.',
  },
  'time-field': {
    label: '시각 입력과 시간 선택 팝업의 접근성 이름을 지정합니다.',
    variant: fieldVariant,
    select: '편집 입력에 표시된 시각 문자열 전체를 선택합니다.',
    selectChoice: '시간 목록의 항목을 프로그래밍 방식으로 선택합니다.',
  },
  'time-range-field': {
    variant: fieldVariant,
    'close-on-focus-leave': { description: '모달이 아닌 선택 팝업에서 포커스가 바깥 요소로 옮겨 가면 팝업을 닫습니다.', default: 'true' },
  },
  timer: {
    'auto-start': '타이머가 초기화되면 바로 시작합니다.',
    '@complete': '타이머가 완료 시점에 도달하면 호출됩니다.',
    countdown: '시간을 남은 시간 기준으로 표시하는 카운트다운 모드를 사용합니다.',
    'start-ms': '타이머가 시작할 시간 값을 밀리초로 지정합니다.',
    'target-ms': '타이머가 도달해야 할 목표 시간 값을 밀리초로 지정합니다.',
    'interval-ms': '타이머 값을 갱신하는 간격을 밀리초로 지정합니다.',
    '@tick': '타이머가 갱신될 때 새 시간값을 밀리초로 전달합니다.',
    '@running-change': '실행 여부가 바뀌면 새 실행 여부와, 바꾼 동작 또는 목표 도달을 뜻하는 `complete`를 차례로 받습니다.',
    action: '이 트리거로 실행할 타이머 동작을 지정합니다.',
  },
  toast: {
    toasts: '표시 중인 알림 목록을 외부 상태와 연결합니다.',
    'default-toasts': '목록을 외부에서 제어하지 않을 때 처음 표시할 알림을 지정합니다.',
    'default-duration-ms': '알림이 자동으로 닫히기까지의 기본 시간을 밀리초로 지정합니다. 진행 중인 작업처럼 끝나는 때를 모르는 알림에는 알림별 durationMs를 `null`로 두고, 결과로 갱신할 때 시간을 지정합니다.',
    'max-visible': '동시에 표시할 알림의 최대 개수를 지정합니다. 새 알림으로 개수를 넘으면 표시 시간이 정해진 알림 가운데 가장 오래된 것부터 닫고, 직접 닫을 때까지 남는 알림은 유지합니다.',
    'persistent-overflow': '보이는 알림이 모두 직접 닫을 때까지 남는 알림일 때, 개수를 넘으면 어느 것을 닫을지 정합니다. `oldest`는 가장 오래된 알림을 닫고, `newest`는 새 알림을 표시하지 않습니다.',
    hotkey: '알림 영역으로 이동하는 키 조합을 지정합니다.',
    'pause-on-window-blur': '브라우저 창이 포커스를 잃는 동안 자동 닫기 시간을 일시 정지합니다.',
    'close-on-escape': '<kbd>Escape</kbd>를 누르면 알림을 닫습니다.',
    'swipe-direction': '알림을 밀어 닫을 수 있는 방향을 지정합니다.',
    'swipe-threshold': '알림을 밀어 닫는 동작을 확정하기 위한 이동 거리 기준입니다.',
    '@update:toasts': '알림을 추가하거나 갱신하거나 닫으면 새 목록을 전달합니다. 남은 표시 시간이 줄어드는 동안에는 전달하지 않습니다.',
    position: '화면에서 알림을 쌓는 가장자리와 정렬을 지정합니다.',
    expand: '겹쳐 있는 알림을 펼친 상태로 표시합니다.',
  },
  'toggle-group': {
    ...highlight,
    'selection-mode': '한 번에 한 항목만 켤지(`single`) 여러 항목을 함께 켤지(`multiple`) 지정합니다.',
    deselectable: '이미 선택한 항목을 다시 눌러 선택 해제할 수 있는지 정합니다. `false`이면 마지막으로 선택된 항목은 다시 눌러도 남습니다.',
  },
  toolbar: { pressed: '이 항목을 현재 누른 상태의 토글 버튼으로 표시합니다.' },
  tooltip: {
    portal: '`false`이면 포털 대상 대신 컴포넌트가 있는 자리에 도움말을 렌더링합니다.',
    'open-delay': '포인터가 트리거에 올라온 뒤 도움말을 열기까지 기다리는 시간을 밀리초로 지정합니다.',
    'close-delay': '포인터가 트리거와 도움말을 벗어난 뒤 닫기까지 기다리는 시간을 밀리초로 지정합니다. 그 사이에 돌아오면 닫지 않습니다.',
    'when-anchor-hidden': { description: '트리거가 보이지 않게 되었을 때의 동작을 정합니다. `keep`은 그대로 두고, `hide`는 다시 보일 때까지 숨기며, `close`는 닫기를 요청합니다.', default: 'close' },
    text: '도움말에 표시할 텍스트를 지정합니다.',
    '@anchor-positioned': '열려 있는 도움말에 새 배치 기준이 적용되면 해당 요소를 한 번 전달합니다. SVG 도형일 수도 있으며 타입은 `AnchorElement`입니다.',
  },
  transfer: {
    controlled: '항목이 이동한 결과를 외부 상태에서 반영하는 제어 모드로 동작합니다.',
    'source-value': '출발 목록에서 선택한 항목의 식별자를 연결합니다.',
    'target-value': '도착 목록에서 선택한 항목의 식별자를 연결합니다.',
    'default-source-value': '출발 목록에서 처음 선택할 항목의 식별자를 지정합니다.',
    'default-target-value': '도착 목록에서 처음 선택할 항목의 식별자를 지정합니다.',
    'source-highlighted-value': '출발 목록에서 강조 중인 항목을 연결합니다.',
    'target-highlighted-value': '도착 목록에서 강조 중인 항목을 연결합니다.',
    'default-source-highlighted-value': '출발 목록에서 처음 강조할 항목을 지정합니다.',
    'default-target-highlighted-value': '도착 목록에서 처음 강조할 항목을 지정합니다.',
    'text-value': { description: '항목에 표시하고 글자를 입력해 찾을 때 쓸 이름을 반환합니다.', default: 'id => id' },
    'can-move': '현재 항목을 반대편 목록으로 이동할 수 있는지 판단하는 콜백입니다.',
    'source-capacity': '출발 목록에 수용할 수 있는 항목 수의 상한을 지정합니다.',
    'target-capacity': '도착 목록에 수용할 수 있는 항목 수의 상한을 지정합니다.',
    '@move': '항목이 떠난 목록(`from`)과 옮긴 항목의 식별자(`ids`), 이동을 반영한 항목 구조(`nodes`)를 전달합니다.',
    '@update:nodes': '이동을 반영한 항목 구조를 전달합니다.',
    '@update:source-value': '출발 목록의 선택값이 바뀌면 새 값을 전달합니다.',
    '@update:target-value': '도착 목록의 선택값이 바뀌면 새 값을 전달합니다.',
    '@update:source-highlighted-value': '출발 목록에서 새로 강조된 항목을 전달합니다.',
    '@update:target-highlighted-value': '도착 목록에서 새로 강조된 항목을 전달합니다.',
    move: '출발 목록과 항목을 지정해 반대편으로 이동하고 적용 여부를 반환합니다.',
    moveAll: '출발 목록에서 비활성화되지 않고 이동할 수 있는 항목을 모두 반대편으로 옮기고 적용 여부를 반환합니다.',
  },
  'tree-grid': {
    ...gridEdit,
    rows: '그리드에서 계층으로 표시할 행을 전달합니다.',
    headers: '열 머리글과 열 구조를 지정합니다.',
    'get-cell-value': '셀의 id를 받아 편집할 때 입력란에 넣을 텍스트를 반환합니다. 편집하지 않는 그리드에서는 생략합니다.',
    'set-cell-value': '셀의 id와 새 텍스트를 받아 데이터에 반영합니다. 입력하는 동안 호출하고, 편집을 취소하면 처음 텍스트로 다시 호출합니다.',
    'disabled-items': '이동하거나 편집할 수 없는 셀의 식별자 목록을 지정합니다.',
    'expanded-values': '펼쳐진 행의 식별자 목록을 외부 상태와 연결합니다.',
    'default-expanded-values': '처음 펼칠 행의 식별자 목록을 지정합니다.',
    '@update:expanded-values': '펼쳐진 행이 바뀌면 식별자의 새 목록을 전달합니다.',
    for: '이 부품으로 조작할 행이나 셀의 식별자를 지정합니다.',
    'column-index': '이 열 제목이 놓일 열을 1부터 세어 지정합니다.',
  },
  'tree-select': {
    ...expansion,
    variant: fieldVariant,
    position: { description: '트리 목록을 기준 요소에 맞춰 배치할지 지정합니다.', default: 'true' },
    'disabled-items': '선택할 수 없는 항목의 식별자 목록을 지정합니다.',
    results: '`@search`로 받은 요청의 응답을 전달합니다. 검색어가 바뀐 뒤 도착한 이전 요청의 응답은 반영하지 않습니다.',
    matches: '검색어에 일치하는 항목을 애플리케이션이 직접 찾을 때 그 식별자 목록을 전달합니다. 전달하는 동안에는 `search` 이벤트가 발생하지 않습니다.',
    'input-value': '현재 검색어를 외부 상태와 연결합니다.',
    'default-input-value': '검색어를 외부에서 제어하지 않을 때 초기 검색어를 지정합니다.',
    'close-on-select': '항목을 선택하면 열려 있는 트리 목록을 닫습니다.',
    '@search': '트리를 검색할 때 사용할 검색어와 요청 정보를 전달합니다.',
    '@update:input-value': '검색어가 바뀌면 새 문자열을 전달합니다.',
    resolveSearch: '검색 요청에 대한 결과를 반영합니다.',
  },
  'tree-view': {
    ...expansion,
    'text-value': optionalItemName,
    'selection-mode': '한 번에 한 항목만 선택할지(`single`) 여러 항목을 함께 선택할지(`multiple`) 지정합니다.',
    'default-expanded-values': '처음 펼칠 트리 항목의 식별자 목록을 지정합니다.',
  },
  'window-splitter': {
    thumb: '크기 조절 경계에 손잡이 표시를 추가합니다.',
    side: '이 패널을 크기 조절 경계의 앞이나 뒤에 배치합니다.',
  },
}

const componentNotes: Readonly<Record<string, ApiNotes>> = {
  ...Object.fromEntries(['IconButton', 'IntervalActionButton', 'FormReset'].map(name => [name, { tone: buttonTone }])),
  FormSubmit: { tone: buttonTone, variant: buttonVariant },
  ToggleButton: { variant: buttonVariant, value: '토글 그룹 안에서 이 버튼을 식별할 값을 지정합니다.' },
  DisclosureTrigger: { variant: buttonVariant },
  ...Object.fromEntries(['DataTable', 'DataGrid', 'DataTreeGrid'].flatMap(table => [
    [`${table}.ColumnResizeHandle`, columnResizeHandle], [`${table}.Editor`, nativeEditor],
  ])),
  CarouselIndicator: { value: '이 인디케이터를 누를 때 이동할 슬라이드의 식별자를 지정합니다.' },
  ChartBar: { body: { description: '막대의 굵기를 자리에 대한 비율(`ratio`)과 최대 픽셀(`maximum`)로 정하고, 같은 범주에 있는 막대 사이의 간격(`gap`)을 픽셀로 지정합니다.', default: '{ ratio: 0.66, gap: 2, maximum: 48 }' } },
  ChartYAxis: { categories: 'scale이 categorical인 축에 temporal을 지정하면 각 범주를 시점으로 읽습니다. 날짜 사이의 간격과 관계없이 시점마다 같은 폭을 주고, 눈금은 날짜로 표시합니다.' },
  DashboardNavbar: {
    title: '시작 쪽 콘텐츠 뒤에 표시할 제목을 지정합니다. 작은 컨트롤과 같은 높이와 글자 크기로 표시합니다.',
    '#title': '제목 텍스트를 제목 요소와 같은 다른 콘텐츠로 바꿉니다.',
  },
  DateFieldCell: { value: '달력 셀이 나타내는 날짜를 지정합니다.' },
  DateFieldMonthCell: { value: '월 셀이 나타내는 연도와 월을 지정합니다.' },
  DateFieldValue: { value: '표시할 확정 날짜를 연결합니다. `null`이면 안내 문구를 표시합니다.' },
  DateRangeFieldCell: { value: '날짜 범위의 끝점으로 선택할 수 있는 날짜 셀 값을 지정합니다.' },
  DateRangeFieldMonthCell: { value: '날짜 범위에서 월 셀이 나타내는 연도와 월을 지정합니다.' },
  DateRangeFieldValue: { value: '시작일과 종료일로 구성된 확정 날짜 범위를 표시합니다.' },
  DisclosureContent: { 'hidden-until-found': '닫힌 본문도 브라우저의 페이지 내 검색으로 찾을 수 있게 합니다. 찾으면 본문을 엽니다.' },
  FeedItem: { value: '이 요소를 연결할 피드 항목의 식별자를 지정합니다.' },
  FormControl: {
    disabled: '사용자가 컨트롤을 조작하지 못하도록 비활성화합니다. 지정하지 않으면 FormField의 값을 따릅니다.',
    readonly: '현재 값을 읽을 수 있게 두고 사용자 조작에 의한 변경을 막습니다. 지정하지 않으면 FormField의 값을 따릅니다.',
    required: '값을 입력해야 한다는 제약을 적용합니다. 지정하지 않으면 FormField의 값을 따릅니다.',
  },
  FormFieldGroup: { messages: '값이 없는 입력처럼 브라우저의 제약 검사에서 걸린 필드에 표시할 문구를 반환합니다. 컨트롤이 제공한 문구와 `setCustomValidity`로 지정한 문구가 우선합니다. 빈 문자열을 반환하면 브라우저의 문구를 표시합니다.' },
  FormFieldSelector: { id: '상태를 구독할 폼 필드의 식별자를 지정합니다.' },
  GridCell: { value: '이 셀을 그리드 탐색에 연결할 식별자를 지정합니다.' },
  MenuButtonTrigger: { size: '버튼의 크기를 따로 지정합니다. 지정하지 않으면 메뉴의 크기를 따르고, 메뉴에도 없으면 `md`입니다.' },
  MenuItem: {
    value: '메뉴를 실행할 때 전달되는 명령 항목의 값을 지정합니다.',
    checked: '켜고 끄는 항목으로 만들고 현재 상태를 표시합니다. `@invoke`를 받아 값을 바꿉니다. 대상 중 일부에만 적용된 상태는 `indeterminate`로 지정합니다. <kbd>Space</kbd>로 바꾸면 메뉴가 열린 채로 있습니다. 하위 메뉴가 있는 항목과 탐색 메뉴에는 사용할 수 없습니다.',
    radio: '여러 항목 중 하나만 고르는 항목으로 표시합니다. 한 묶음의 앞뒤에는 구분선을 둡니다.',
  },
  MenuItemLink: {
    value: '이 링크를 메뉴의 항목으로 식별할 값을 지정합니다.',
    checked: '켜고 끄는 항목의 현재 상태입니다. 링크가 아닌 항목에 사용합니다.',
    radio: '여러 항목 중 하나만 고르는 항목으로 표시합니다. 링크가 아닌 항목에 사용합니다.',
  },
  MenuSubContent: { for: '이 하위 메뉴를 여는 상위 항목을 지정합니다.' },
  NavigationMenuTrigger: { value: '이 트리거에 연결할 탐색 메뉴의 식별자를 지정합니다.' },
  OverlayMotionSurface: {
    open: '팝업이 열려 있는지 전달합니다. 열려 있는 동안 위치와 크기 변경에 모션을 적용하며, 보이고 숨기는 것은 따로 연결합니다.',
    'track-anchor': '팝업이 기준 요소를 따라 옮겨질 때도 모션을 적용합니다.',
  },
  ReorderFeedback: { 'get-preview-state': '루트 슬롯에서 받은 함수를 연결합니다. 포인터를 따라가는 미리보기가 놓일 자리를 이 함수로 알아냅니다.' },
  SequenceReorder: {
    direction: '가로 목록의 읽기 방향을 지정합니다. 지정하지 않으면 앱의 읽기 방향을 따릅니다.',
    semantics: '목록과 항목의 접근성 역할을 정합니다. TabsList처럼 역할을 이미 가진 컴포넌트 안에서는 `none`과 `handle-only`를 함께 지정합니다. 그러면 역할과 <kbd>Tab</kbd> 순서를 바깥 컴포넌트에 맡기고, 키보드로 옮긴 뒤에도 포커스가 손잡이에 남습니다.',
    'activation-distance': '누른 채 목록 방향으로 몇 픽셀을 움직여야 이동을 시작할지 지정합니다. 그 전에 떼면 클릭으로 처리합니다. 터치나 펜으로 목록과 수직인 방향으로 먼저 움직이면 스크롤합니다.',
  },
  SharedPopover: {
    ...sharedTrigger,
    portal: '`false`이면 포털 대상 대신 컴포넌트가 있는 자리에 팝오버를 렌더링합니다.',
    '@open-change-request': '트리거나 팝오버가 열거나 닫기 전에 요청을 전달합니다. `cancel()`을 호출하면 거절합니다.',
    '#content': '활성 트리거의 값(`value`)과 닫는 함수(`close`)를 받아 팝오버의 내용을 렌더링합니다.',
    '#actions': '활성 트리거의 값(`value`)과 닫는 함수(`close`)를 받아 패널 끝에 동작 버튼을 배치합니다.',
  },
  SharedTooltip: {
    ...sharedTrigger,
    '@open-change-request': '트리거나 도움말이 열거나 닫기 전에 요청을 전달합니다. `cancel()`을 호출하면 거절합니다.',
    '#content': '활성 트리거의 값을 `value`로 받아 도움말의 내용을 렌더링합니다.',
  },
  Switch: { value: '스위치가 켜져 있을 때 폼에 제출할 값을 지정합니다.' },
  TabularColumnMenu: {
    column: '메뉴의 동작을 적용할 열을 지정합니다.',
    'column-state': '사용하지 않습니다. 메뉴는 표에 표시된 열 순서와 고정 영역을 컨트롤러에서 읽습니다.',
    controller: '열의 정렬, 필터, 이동, 고정, 숨기기를 전달할 Table, Grid 또는 TreeGrid 컨트롤러를 지정합니다.',
    label: '버튼의 접근성 이름에 사용할 열 이름을 지정합니다. 지정하지 않으면 열의 id를 사용합니다.',
    sortable: '오름차순과 내림차순 정렬을 메뉴에 표시합니다. `sort` 기능을 선언한 열에 사용합니다.',
    filtered: '열에 필터가 적용되어 있는지 전달합니다. 적용된 동안 필터 지우기를 메뉴에 표시합니다.',
    'filter-id': '필터 지우기로 제거할 필터의 식별자를 지정합니다. 지정하지 않으면 열의 필터를 모두 제거합니다.',
    groupable: '이 열로 행을 묶는 동작을 메뉴에 표시합니다. `group` 기능을 선언한 TreeGrid의 열에 사용합니다.',
    grouped: '이미 이 열로 행을 묶고 있는지 전달합니다. 그동안 메뉴는 묶기를 해제하는 동작을 표시합니다.',
  },
  TabularColumnVisibility: {
    controller: '열을 표시하거나 숨길 Table, Grid 또는 TreeGrid 컨트롤러를 지정합니다.',
    columns: '사용자가 표시하거나 숨길 수 있는 열과 이름을 목록에 보일 순서대로 전달합니다.',
    label: '버튼과 목록의 이름을 지정합니다. 지정하지 않으면 라이브러리의 문구를 사용합니다.',
  },
  TabularCopyButton: {
    controller: '복사할 셀 범위나 현재 셀을 가진 Grid 또는 TreeGrid 컨트롤러를 지정합니다.',
    exclude: '선택 열처럼 데이터가 없어 복사에서 뺄 열을 지정합니다.',
    status: outcomeStatus('@copied'),
    '@copied': '범위를 클립보드에 쓴 뒤 복사한 행 수와 열 수를 전달합니다.',
    '@error': '복사하지 못하면 오류와 이유를 전달합니다. 복사할 셀이 없으면 `no-cell`, 클립보드에 쓰지 못하면 `clipboard`입니다.',
  },
  TabularTextEditor: {
    ...cellEditor,
    required: '빈 값을 받지 않습니다.',
    'parse-value': '입력한 텍스트를 셀에 저장할 값으로 바꿉니다. 지정하지 않으면 텍스트를 그대로 저장합니다.',
  },
  TabularNumberEditor: { ...cellEditor, nullable, integer: '소수를 받지 않습니다.' },
  TabularDateEditor: {
    ...cellEditor,
    nullable,
    min: '입력할 수 있는 가장 이른 날짜를 `YYYY-MM-DD`로 지정합니다.',
    max: '입력할 수 있는 가장 늦은 날짜를 `YYYY-MM-DD`로 지정합니다.',
  },
  TabularSelectEditor: { ...cellEditor, options: '고를 수 있는 값을 전달합니다. 고른 선택지의 `value`를 타입 그대로 저장합니다.' },
  TabularCheckboxEditor: cellEditor,
  TabularEditTrigger: {
    error: '셀 슬롯에서 받은 `cellError`를 연결합니다. 저장에 실패한 동안 셀에 포인터나 포커스가 있거나 현재 셀이면 아래에 문구를 표시합니다.',
    'error-id': '셀 슬롯에서 받은 `errorID`를 연결합니다. 저장에 실패한 동안 셀의 `aria-describedby`가 이 id를 가리킵니다.',
  },
  TabularExpandAll: {
    controller: '모든 행을 펼치거나 접을 TreeGrid, 또는 상세 행이 있는 Table이나 Grid의 컨트롤러를 지정합니다.',
    target: 'TreeGrid의 그룹 행(`groups`)과 각 행의 상세 행(`details`) 중 무엇을 펼칠지 지정합니다.',
  },
  TabularExportMenu: {
    exporter: '한 번의 내보내기를 실행하는 함수를 지정합니다. `(adapter, options) => exportDataTable(table, adapter, options)`처럼 작성합니다.',
    'file-name': { description: '내려받는 파일의 이름입니다. 확장자는 적지 않습니다.', default: 'export' },
    scopes: { description: '메뉴에 넣을 범위를 순서대로 지정합니다. 보이는 행은 `view`, 선택한 행은 `selection`, 조건에 맞는 모든 행은 `all-matching`입니다.', default: '["view", "selection", "all-matching"]' },
    'selection-empty': '선택한 행이 없는지 전달합니다. 없는 동안 선택한 행 내보내기를 비활성화합니다.',
    status: outcomeStatus('@done'),
    '@done': '내보내기가 끝나고 파일을 브라우저에 넘긴 뒤 범위와 행 수를 전달합니다.',
    '@error': '내보내지 못하면 범위와 오류를 전달합니다.',
  },
  TabularFilterControl: {
    ...columnFilter,
    label: '컨트롤의 접근성 이름을 지정합니다. 보통 열 이름을 사용합니다.',
    kind: { description: '표시할 필터 컨트롤의 종류를 텍스트, 단일 선택, 다중 선택, 숫자 범위, 날짜 범위, 켜고 끄기 중에서 지정합니다.', default: 'text' },
    granularity: { description: '`date` 달력에서 고르는 단위입니다. 연도를 숫자로 저장한 `number` 열은 `year`로 지정하면 연도 범위로 필터합니다. 컨트롤을 만들 때 한 번만 읽습니다.', default: 'day' },
    debounce: { description: '입력이 멈춘 뒤 필터를 적용하기까지 기다리는 시간을 밀리초로 지정합니다. <kbd>Enter</kbd>를 누르거나 입력에서 벗어나면 바로 적용합니다.', default: '250' },
  },
  TabularFilterPopover: {
    ...columnFilter,
    label: '버튼과 패널의 이름을 지정합니다. 보통 열 이름을 넣어 어느 열의 필터인지 알립니다.',
    'column-label': '패널 안 컨트롤의 접근성 이름에 사용할 열 이름을 지정합니다. 지정하지 않으면 `label`을 사용합니다.',
    kind: { description: '패널에 표시할 필터 컨트롤의 종류를 지정합니다. `#default` 슬롯을 작성하면 사용하지 않습니다.', default: 'text' },
    granularity: { description: '`date` 달력에서 고르는 단위입니다. 연도를 숫자로 저장한 `number` 열은 `year`로 지정하면 연도 범위로 필터합니다.', default: 'day' },
    '#default': '패널의 컨트롤을 직접 구성합니다. 필터를 쓰는 `setValue`, 지우는 `clear`, 열에 필터가 적용되어 있는지 알려 주는 `active`를 받습니다.',
  },
  TabularFilterSummary: {
    controller: filterController,
    labels: columnNames,
    format: '적용한 필터의 값을 표시할 문구를 반환합니다. 저장한 값 대신 선택지의 이름을 보여 줄 때 사용합니다. `null`을 반환하면 라이브러리의 문구를 표시합니다.',
  },
  TabularGroupPath: {
    groups: '행을 묶은 기준을 바깥쪽부터 전달합니다. 루트에서 받은 `query.groups`를 연결합니다.',
    controller: '묶는 기준의 변경을 전달할 TreeGrid 컨트롤러를 지정합니다.',
    labels: columnNames,
  },
  Toast: { value: '이 요소가 표시하는 알림의 식별자를 지정합니다.' },
  ToolbarItem: { value: '도구 모음의 탐색이나 실행에서 이 항목을 식별할 값을 지정합니다.' },
  TreeGridCell: { value: '트리 그리드에서 이 셀을 탐색할 때 사용할 식별자를 지정합니다.' },
  TreeGridRow: { value: '트리 그리드에서 이 행을 식별할 값을 지정합니다.' },
  TreeReorderIndent: { level: '항목의 계층 깊이입니다. ReorderGroup의 `items`나 미리보기 슬롯에서 받은 값을 연결합니다. 1이면 들여쓰지 않습니다.' },
  VirtualizerItem: { size: '계산된 너비와 높이 중 요소에 적용할 값을 `none`, `width`, `height`, `both` 중에서 선택합니다.' },
}

/** Describes a member that means something of its own in one component, or in the components of one guide. */
export function apiComponentNote(component: string, guide: string, name: string): string | ApiNote | undefined {
  return componentNotes[component]?.[name] ?? guideNotes[guide]?.[name]
}
