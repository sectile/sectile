import { describeCatalogPart } from './catalog-parts.ts'
import { fieldEdgeNotes, guideApiRows, guideTopic, type ApiNote, type ApiNotes, type ReferenceRow } from './catalog-reference.ts'
import { dashboardParts } from './dashboard-parts.ts'
import { disclosureParts } from './disclosure-parts.ts'

export const standaloneExampleTitles: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  'interval-action-button': {
    'usage': '기본 사용법',
    'settings-and-behavior': '설정과 동작',
    'examples': '실전 예제',
    'composition-and-extension': '조합과 확장',
    'interval-action-refresh': '주기 실행과 즉시 실행',
    'interval-action-appearance': '진행선 모양과 시작 위치 바꾸기',
    'interval-action-countdown': '원형 버튼에 남은 시간 표시하기',
    'interval-action-schedule': '자동 실행 주기와 수동 실행 대기 비교하기',
    'interval-action-resend': '실행 이후 다시 누를 수 있는 간격 두기',
    'interval-action-retry': '연결 실패 후 자동으로 재시도하기',
    'interval-action-shared': '두 버튼에서 실행과 로딩 상태 공유하기',
  },
  'button': {'button-async':'비동기 요청과 재시도','button-example':'버튼으로 참석 인원 추가하기','button-submit':'입력 폼 밖에서 제출하고 초기화하기','button-full-width':'너비 채우기','button-link':'이동과 다운로드에 버튼 사용하기','button-pending':'요청 중 중복 실행 방지','button-prefetch':'내부 링크 프리패치 제어하기','button-label':'라벨','button-variant':'강조 수준 바꾸기','button-size':'크기','button-leading-icon':'앞과 뒤에 아이콘 배치','button-loading':'로딩','button-disabled':'비활성','usage':'기본 사용법','settings-and-behavior':'설정과 동작','examples':'실전 예제'},
  'icon-button': { 'icon-button-shapes': '정사각형과 원형 선택하기', 'icon-button-loading': '로딩 표시 바꾸기' },
  'checkbox': {'checkbox-example':'체크 상태 바꾸기','usage':'기본 사용법','settings-and-behavior':'설정과 동작','practical-examples':'실전 예제','composition-and-extension':'조합과 확장','checkbox-indeterminate':'혼합 상태','checkbox-icon':'체크박스 라벨 아이콘','checkbox-form':'선택값 제출','checkbox-select-all':'전체 선택','checkbox-indicator':'체크 표시 바꾸기'},
  'dashboard': {'usage':'기본 사용법','examples':'실전 예제','composition-and-extension':'조합과 확장','dashboard-layout':'사이드바 링크를 본문에 연결하기','dashboard-panel-slots':'헤더와 툴바에 조작 배치하기','dashboard-parts-title':'구성도'},
  'description-list': {
    usage: '기본 사용법',
    'description-list-basic': '항목과 값 표시하기',
    'settings-and-behavior': '설정과 동작',
    'description-list-spacing': '항목 간격과 값 정렬 바꾸기',
    'description-list-columns': '여러 열에 배치하고 항목 너비 채우기',
    'composition-and-extension': '조합과 확장',
    'description-list-example': '항목별 슬롯으로 값과 입력 배치하기',
  },
  'disclosure': {'usage':'기본 사용법','settings-and-behavior':'설정과 동작','composition-and-extension':'조합과 확장','disclosure-example':'펼치기와 접기','disclosure-disabled':'비활성 트리거','DisclosureTrigger':'트리거 모양과 아이콘 지정하기','DisclosureContent':'본문의 렌더링 시점 설정하기'},
  'form': {'form-submit':'타입이 지정된 값 제출하기','usage':'기본 사용법','settings-and-behavior':'설정과 동작','examples':'실전 예제','composition-and-extension':'조합과 확장','FormField':'라벨과 도움말을 입력에 연결하기','form-layout':'가로 폼 레이아웃','form-field-row':'설정 한 줄에 이름과 컨트롤 배치하기','required-field':'필수 필드','FormFieldGroup':'여러 입력을 객체 값으로 묶기','field-group-models':'개별 입력의 v-model','field-group-select':'복합 입력을 폼에 연결하기','FormActions':'제출과 초기화 버튼 배치하기','FormSubmit':'제출 중 로딩을 표시하고 재제출 막기','FormReset':'폼 값을 초기 상태로 되돌리기','form-revalidate':'검증 시점','composite-fields':'복합 입력을 검증하고 제출하기','form-schema':'스키마 검증','dynamic-fields':'동적 필드','FormSummary':'폼 전체 오류 표시하기','form-server-error':'제출 실패를 알리고 다시 시도하기','FormControl':'사용자 정의 입력을 폼에 연결하기','form-composition-diagnostics':'연결되지 않은 필드 찾기','FormFieldSelector':'개별 필드 상태 구독하기','FormSelector':'폼 전체 상태 구독하기'},
  'text-field': {'text-field-example':'텍스트 입력','text-field-multiline':'여러 줄 입력','text-field-growing':'내용에 맞춰 늘어나는 입력칸','usage':'기본 사용법','settings-and-behavior':'설정과 동작','text-field-leading':'입력 앞뒤에 고정 텍스트 붙이기','text-field-button':'입력칸 안에 버튼 넣기','text-field-states':'오류 상태','text-field-long':'긴 입력에서 아이콘과 지우기 버튼 배치'},
  'progress': {'progress-example':'진행값으로 막대 채우기','usage':'기본 사용법','settings-and-behavior':'설정과 동작','composition-and-extension':'조합과 확장','progress-indeterminate':'진행률을 알 수 없는 상태','progress-max':'전체 항목 수 지정하기','progress-value':'진행값을 텍스트로 표시하기'},
  'radio-group': {'radio-example':'한 항목 선택','usage':'기본 사용법','settings-and-behavior':'설정과 동작','radio-disabled':'비활성 옵션','radio-description':'옵션 설명','radio-icons':'라디오 옵션 아이콘','radio-segmented':'한 줄로 이어 붙이기','radio-card':'선택지를 카드로 표시하기','radio-form':'선택값 제출'},
  ruler: { 'ruler-scale': '한 축의 범위와 눈금 간격 바꾸기' },
  'canvas-viewport': { 'canvas-viewport-static': '작업물의 가로와 세로 길이 표시하기', 'canvas-viewport-navigation': '작업물과 눈금을 함께 이동하고 확대하기' },
  'angle-scale': { 'angle-scale-example': '원호에 각도 눈금 표시하기' },
  'path-scale': { 'path-scale-example': '곡선을 따라 누적 거리 표시하기' },
  'coordinate-axes': { 'coordinate-axes-example': '3차원 좌표축의 투영 바꾸기' },
  'select': {'select-example':'항목 선택과 해제','usage':'기본 사용법','settings-and-behavior':'설정과 동작','composition-and-extension':'조합과 확장','select-disabled-option':'비활성 옵션','select-typeahead':'입력한 글자로 항목 탐색','select-icons':'선택지와 선택값의 아이콘','select-content-scroll':'긴 옵션 목록','select-form':'선택값 제출','select-trigger-variant':'선택 버튼 스타일','select-content-width':'목록 너비','select-portal':'포털에 선택 목록 배치','select-item-marker':'옵션 앞에 상태 표시하기','select-option-description':'옵션 보조 설명','select-value':'선택값 직접 표시'},
  'spinner': {'usage':'기본 사용법','examples':'실전 예제','spinner-example':'진행 표시 모양 바꾸기','spinner-status':'상태 메시지와 함께 표시','spinner-async':'목록을 새로 고칠 때 로딩 표시하기'},
  'status-bar': {'usage':'기본 사용법','settings-and-behavior':'설정과 동작','composition-and-extension':'조합과 확장','StatusBarText':'값과 상태 표시하기','StatusBarButton':'명령 버튼과 팝오버 트리거','StatusBarToggle':'토글 상태 연결하기','StatusBarProgress':'진행 상태 표시하기','status-bar-zoom':'값과 조작 버튼 묶기'},
  'switch': {'switch-example':'불리언 상태 전환','usage':'기본 사용법','settings-and-behavior':'설정과 동작','composition-and-extension':'조합과 확장','switch-card':'넓은 카드형 스위치','switch-default':'초기값','switch-icon':'스위치 라벨 아이콘','switch-form':'켜짐 값 제출','switch-thumb':'손잡이에 상태 표시하기'},
  'toggle-button': {'ToggleButton':'토글 상태 연결','usage':'기본 사용법','settings-and-behavior':'설정과 동작','button-toggle-icon':'토글 상태에 따라 아이콘 바꾸기'},
  'workspace': {'usage':'기본 사용법','examples':'실전 예제'}
}

const form = 'FormField'

function note(description: string, usage: string, initial?: string): ApiNote {
  return { description, example: usage, default: initial }
}

const buttonLink = 'button-link'
const buttonPrefetch = 'button-prefetch'
const buttonForm = 'button-submit'
const checkbox = 'usage'
const dashboard = 'dashboard-example'
const workspace = 'workspace-example'
const workspaceProperty = 'workspace-property'
const descriptionListBasic = 'description-list-basic'
const descriptionListSpacing = 'description-list-spacing'
const descriptionListColumns = 'description-list-columns'
const descriptionListItemSlots = 'description-list-example'
const ruler = 'ruler-scale'
const canvasStatic = 'canvas-viewport-static'
const canvasNavigation = 'canvas-viewport-navigation'
const angle = 'angle-scale-example'
const path = 'path-scale-example'
const axes = 'coordinate-axes-example'
const disclosure = 'disclosure-example'
const textField = 'usage'
const iconButtonShapes = 'icon-button-shapes'
const iconButtonLoading = 'icon-button-loading'
const toggleButton = 'ToggleButton'
const progress = 'usage'
const radio = 'usage'
const select = 'select-example'
const switchExample = 'usage'

function scaleNotes(example: string, unit?: string): ApiNotes {
  return {
    step: note('눈금 사이의 간격입니다. 생략하면 표시 공간에 맞춰 정합니다.', example),
    'major-every': note('몇 번째 눈금마다 긴 선과 라벨을 표시할지 정합니다.', example, '5'),
    label: note('눈금 그래픽의 접근성 이름입니다.', example),
    'format-label': note('큰 눈금의 값을 받아 표시할 문자열을 반환합니다.', example),
    unit: note('눈금의 단위를 한 곳에 표시합니다.', example, unit),
  }
}

export const standaloneApi: Readonly<Record<string, ApiNotes>> = {
  button: {
    variant: note('`solid`는 주요 동작, `soft`는 보조 강조, `outline`은 경계선, `ghost`는 투명 배경을 표시합니다.', 'button-variant', 'solid'),
    size: note('버튼 높이, 글자 크기, 안쪽 여백을 함께 바꿉니다.', 'button-size', 'md'),
    block: note('텍스트 버튼과 링크 버튼이 부모 너비를 채웁니다.', 'button-full-width', 'false'),
    disabled: note('버튼 실행과 <kbd>Tab</kbd> 진입을 막습니다.', 'button-disabled', 'false'),
    loading: note('버튼 너비를 유지하면서 가운데 진행 표시를 띄우고 실행을 막습니다.', 'button-loading', 'false'),
    type: note('`submit`은 폼을 제출하고 `reset`은 초기화합니다.', buttonForm, 'button'),
    form: guideTopic(note('네이티브 버튼의 form 속성으로 폼 밖의 버튼을 폼 요소의 id와 연결합니다.', buttonForm)),
    label: note('화면의 텍스트와 다른 접근성 이름을 지정해야 할 때 사용합니다.', 'button-label'),
    icon: note('라벨 앞에 표시할 Vue 아이콘 컴포넌트를 전달합니다.', 'button-leading-icon'),
    'trailing-icon': note('라벨 뒤에 표시할 Vue 아이콘 컴포넌트를 전달합니다. 앞쪽 아이콘과 함께 사용할 수 있습니다.', 'button-leading-icon'),
    to: note('Nuxt 내부 경로 문자열이나 라우트 객체를 전달합니다. href보다 우선합니다.', buttonLink),
    href: note('일반 URL이나 파일 경로로 이동합니다. Nuxt 모듈 없이도 문자열 링크로 동작합니다.', buttonLink),
    target: note('링크를 열 위치를 지정합니다. `_blank`는 새 탭이나 창에서 엽니다.', buttonLink),
    rel: note('`noopener` 등의 링크 관계를 지정합니다.', buttonLink),
    external: note('Nuxt에서 링크를 브라우저의 일반 탐색으로 엽니다.', buttonLink),
    download: note('대상을 다운로드하도록 지정합니다. 파일명을 문자열로 전달할 수 있습니다.', buttonLink),
    prefetch: note('개별 내부 링크의 사전 로드를 제어합니다. 설정을 생략하면 앱의 Nuxt 설정을 따릅니다.', buttonPrefetch),
    'no-prefetch': note('해당 내부 링크의 사전 로드를 끕니다.', buttonPrefetch),
    'prefetch-on': note('`visibility`, `interaction` 또는 트리거별 사용 여부를 지정합니다.', buttonPrefetch),
    '#default': note('텍스트 라벨을 넣습니다.', 'button-example'),
    '#leading': '라벨 앞에 아이콘이나 사용자 정의 콘텐츠를 배치합니다.',
    '#trailing': '라벨 뒤에 아이콘이나 사용자 정의 콘텐츠를 배치합니다.',
    '#loading': '로딩 중 가운데 표시할 진행 표시를 직접 지정합니다.',
    '#decoration': '버튼의 이름과 콘텐츠 레이아웃에 영향을 주지 않는 장식 요소를 배치합니다. 장식은 보조 기술에서 숨깁니다.',
    '@click': note('실행 가능한 버튼을 누르면 MouseEvent를 받습니다.', 'button-example'),
  },
  'icon-button': {
    shape: note('`square`는 모서리가 둥근 정사각형이고 `circle`은 원형입니다. 같은 크기에서 두 모양의 너비와 높이는 같습니다.', iconButtonShapes, 'square'),
    icon: note('버튼에 표시할 Vue 아이콘 컴포넌트를 지정합니다.', iconButtonShapes),
    label: note('보조 기술이 읽을 동작 이름을 지정합니다. 아이콘의 모양 대신 실행할 동작을 적습니다.', iconButtonShapes),
    size: note('버튼의 너비와 높이, 아이콘 크기를 바꿉니다.', 'button#button-size', 'md'),
    variant: note('버튼의 강조 수준을 바꿉니다.', 'button#button-variant', 'solid'),
    type: note('`submit`은 폼을 제출하고 `reset`은 초기화합니다.', `button#${buttonForm}`, 'button'),
    disabled: note('버튼 실행과 <kbd>Tab</kbd> 진입을 막습니다.', 'button#button-disabled', 'false'),
    loading: note('아이콘을 스피너로 바꾸고 중복 실행을 막습니다.', iconButtonLoading, 'false'),
    '#loading': note('로딩 중 가운데 표시할 진행 표시를 지정합니다.', iconButtonLoading),
    '#decoration': '버튼의 이름과 콘텐츠 레이아웃에 영향을 주지 않는 장식 요소를 배치합니다.',
    '@click': note('실행 가능한 버튼을 누르면 MouseEvent를 받습니다.', iconButtonShapes),
  },
  'interval-action-button': {
    interval: note('자동 실행까지 대기할 시간을 초 단위로 지정합니다. 화면을 열거나 실행이 끝나면 처음부터 셉니다. `0`이면 자동 실행을 끕니다.', 'interval-action-refresh', '0'),
    cooldown: note('실행이 끝난 뒤 직접 누를 수 있을 때까지 기다리는 시간입니다. 초 단위로 지정합니다. 자동 실행 주기는 쿨다운 중에도 계속 흐릅니다.', 'interval-action-resend', '0'),
    paused: note('자동 실행을 중지합니다. 재개하면 주기를 처음부터 셉니다. 쿨다운이 끝난 버튼은 중지 중에도 누를 수 있습니다.', 'interval-action-schedule', 'false'),
    disabled: note('버튼 조작과 자동 실행을 비활성화합니다. 다시 활성화하면 자동 실행까지의 시간을 처음부터 셉니다.', 'interval-action-schedule', 'false'),
    'start-angle': note('버튼 중심에서 바라본 시작 위치입니다. `0`은 12시, `90`은 3시입니다. 진행선은 해당 위치부터 테두리 길이에 비례해 채워집니다.', 'interval-action-appearance', '0'),
    'progress-variant': note('`track`은 남은 구간도 옅게 표시하고 `line`은 경과한 구간만 표시합니다.', 'interval-action-appearance', 'track'),
    'countdown-only': note('원형 버튼 가운데에 진행선과 같은 타이머의 남은 시간을 표시합니다. 시간이 길면 분:초, 시간, 일 단위로 줄이고 글자 크기를 조절합니다. 예약된 시간이 없으면 대시를 표시합니다. 버튼의 동작 이름은 `label`로 지정합니다.', 'interval-action-countdown', 'false'),
    variant: note('기존 Button의 `solid`, `soft`, `outline`, `ghost`를 사용합니다.', 'interval-action-appearance', 'solid'),
    run: note('실행할 함수입니다. 직접 누르면 `manual`, 타이머가 끝나면 `interval`을 전달합니다. Promise가 끝날 때까지 스피너가 표시되고 다음 실행을 기다립니다.', 'interval-action-refresh'),
    loading: note('부모에서 처리 중인 상태를 지정합니다. 처리 중에는 스피너를 표시하고 실행을 보류합니다. `run`에서 반환한 Promise의 로딩은 컴포넌트가 처리합니다.', 'interval-action-retry', 'false'),
    action: note('기존 `ActionBinding`을 연결합니다. `action`을 지정하면 두 실행 경로 모두 이 액션을 호출하며 `pending`과 `canInvoke`를 따릅니다.', 'interval-action-shared'),
    type: '기본 `button`에서 타이머를 사용합니다. `submit`, `reset`, `href`, `to`는 Button의 직접 조작으로 폼이나 탐색을 처리합니다.',
    '#default': note('라벨을 표시합니다. `nextIn`은 다음 자동 실행까지 남은 초이며 예약된 실행이 없으면 `null`입니다. `cooldownIn`은 수동 실행까지 남은 초이며 대기가 없으면 `0`입니다.', 'interval-action-schedule'),
    '#leading': '라벨 앞에 아이콘이나 콘텐츠를 배치합니다.',
    '#trailing': '라벨 뒤에 아이콘이나 콘텐츠를 배치합니다.',
    '#loading': '로딩 중 가운데 표시할 진행 표시를 지정합니다.',
    '@click': '사용자가 버튼을 눌렀을 때 MouseEvent를 전달합니다. preventDefault()를 호출하면 수동 액션을 취소합니다.',
    '@error': note('실행 함수가 예외를 던지거나 Promise가 실패하면 오류와 실행 계기를 전달합니다. 자동 실행이 켜져 있으면 설정된 주기 후에 다시 시도합니다.', 'interval-action-retry'),
  },
  'toggle-button': {
    'v-model': note('켜짐과 꺼짐을 불리언으로 연결합니다. 현재 값은 aria-pressed에도 반영됩니다.', toggleButton),
    label: note('버튼의 접근성 이름을 지정합니다. 같은 동작을 켜고 끌 때 이름을 유지합니다.', toggleButton),
    icon: note('라벨 앞에 아이콘을 표시합니다. 본문 없이 아이콘 하나만 전달하면 원형 버튼이 됩니다.', 'button-toggle-icon'),
    'trailing-icon': '라벨 뒤에 아이콘을 표시합니다. 토글 상태에 따라 다른 아이콘을 전달할 수 있습니다.',
    readonly: note('현재 값을 표시하고 전환 동작을 막습니다.', toggleButton),
    disabled: note('토글과 키보드 포커스를 비활성화합니다.', toggleButton),
  },
  checkbox: {
    'v-model': note('선택은 `true`, 해제는 `false`, 일부 선택은 `indeterminate`로 표현합니다.', 'checkbox-select-all'),
    label: note('체크박스의 표시 문구와 접근성 이름을 지정합니다.', checkbox),
    description: note('라벨 아래에 선택 조건이나 보충 설명을 표시합니다.', 'checkbox-example'),
    icon: note('체크 표시와 라벨 사이에 아이콘을 표시합니다.', 'checkbox-icon'),
    readonly: note('포커스를 유지하며 클릭과 <kbd>Space</kbd>를 통한 값 변경을 막습니다.', 'checkbox-example', 'false'),
    disabled: note('체크 동작과 <kbd>Tab</kbd> 진입을 막습니다.', 'checkbox-example', 'false'),
    '#indicator': note('선택되거나 일부 선택됐을 때 기본 체크 표시를 교체합니다.', 'checkbox-indicator'),
    name: note('폼을 제출할 때 체크박스 값에 사용할 필드 이름입니다.', 'checkbox-form'),
    value: note('체크한 상태로 폼을 제출할 때 전달할 값입니다.', 'checkbox-form'),
  },
  dashboard: {
    variant: note('`inset`은 화면에 둥근 프레임을 고정하고 `flush`는 가장자리까지 채웁니다. `inset`의 상단 위치는 `--opus-dashboard-frame-top`으로 지정합니다.', dashboard),
    '#sidebar': note('화면 탐색을 담당하는 DashboardSidebar를 배치합니다.', dashboard),
    'collapsible-sidebar': note('바깥 사이드바에 접기 버튼을 표시합니다. 접으면 아이콘, 대표 미디어 또는 짧은 이름을 보여줍니다.', 'dashboard-navigation', 'false'),
    'v-model:sidebar-collapsed': note('바깥 사이드바의 접힘 상태를 연결합니다. 좁은 화면에서는 메뉴 버튼으로 탐색을 엽니다.', 'dashboard-navigation', 'false'),
    '#default': note('DashboardPanel을 배치해 주요 화면을 구성합니다.', dashboard),
    '#aside': note('목록과 나란히 선택된 항목의 상세 정보를 표시합니다.', 'dashboard-aside'),
    'Panel scroll-label': { ...note('스크롤 본문에 접근성 이름을 지정합니다. 높이는 Dashboard를 따르며 --opus-dashboard-panel-height로 바꿀 수 있습니다.', dashboard), owner: 'DashboardPanel', label: 'scroll-label' },
    'Panel #sidebar': { ...note('헤더 아래, 본문의 시작 쪽에 페이지 전용 탐색을 둡니다. 패널 너비가 좁아지면 메뉴가 본문 위로 이동합니다.', 'dashboard-navigation'), owner: 'DashboardPanel', label: '#sidebar' },
    'Panel #header': { ...note('패널 상단에 제목이나 탐색 요소를 배치합니다.', 'dashboard-panel-slots'), owner: 'DashboardPanel', label: '#header' },
    'Panel #toolbar': { ...note('패널 본문을 조작하는 필터나 버튼을 배치합니다.', 'dashboard-panel-slots'), owner: 'DashboardPanel', label: '#toolbar' },
    'Panel #footer': { ...note('패널 하단에 동작이나 보조 콘텐츠를 배치합니다.', 'dashboard-panel-slots'), owner: 'DashboardPanel', label: '#footer' },
    'Panel floating-footer': { ...note('하단 동작을 내용 너비에 맞는 반투명 표면에 배치합니다.', 'dashboard-panel-slots'), owner: 'DashboardPanel', label: 'floating-footer' },
    'NavItem label': { ...note('탐색 항목의 이름을 지정합니다. 사이드바가 접혀도 접근성 이름으로 사용합니다.', 'dashboard-navigation'), owner: 'DashboardNavItem', label: 'label' },
    'NavItem description': { ...note('탐색 항목의 이름 아래에 보조 설명을 표시합니다.', 'dashboard-navigation'), owner: 'DashboardNavItem', label: 'description' },
    'NavItem short-label': { ...note('대표 미디어가 없을 때 사용할 짧은 이름입니다. 생략하면 이름의 첫 두 글자를 사용합니다.', 'dashboard-navigation'), owner: 'DashboardNavItem', label: 'short-label' },
    'NavItem #media': { ...note('아이콘 자리에 프로필 이미지나 대표 표시를 배치합니다.', 'dashboard-navigation'), owner: 'DashboardNavItem', label: '#media' },
  },
  workspace: {
    label: note('키보드로 포커스할 수 있는 작업 영역의 이름입니다.', workspaceProperty),
    'tools-label': note('도구 레일을 접근성 그룹으로 묶고 이름을 지정합니다.', workspace),
    'inspector-label': note('속성 패널의 접근성 이름입니다.', workspaceProperty),
    'floating-controls': '도구와 하단 상태를 가장자리에서 띄운 반투명 표면으로 표시합니다.',
    '#header': note('프로젝트 이름, 모드, 패널 열기 같은 작업 전체의 동작을 넣습니다.', workspace),
    '#tools': note('작업에 쓰는 도구를 배치합니다. 좁은 화면에서는 가로로 배치합니다.', workspace),
    '#default': note('독립적으로 스크롤하는 작업 영역입니다. 캔버스의 데이터와 조작은 사용하는 화면에서 연결합니다.', workspaceProperty),
    '#inspector': note('선택한 객체의 속성이나 입력을 표시합니다. 좁은 화면에서는 작업 영역 아래에 배치합니다.', workspaceProperty),
    '#status': note('StatusBar를 넣어 현재 값과 보기 조작을 하단에 배치합니다.', workspace),
    'Header title': { ...note('현재 작업의 제목을 표시합니다.', workspaceProperty), owner: 'WorkspaceHeader', label: 'title' },
    'Header #leading': { ...note('제목 옆에 현재 상태나 보조 정보를 배치합니다.', workspaceProperty), owner: 'WorkspaceHeader', label: '#leading' },
    'Header #trailing': { ...note('실행 취소나 내보내기처럼 문서 전체에 적용되는 명령을 배치합니다.', workspaceProperty), owner: 'WorkspaceHeader', label: '#trailing' },
    'ToolRail label': { ...note('도구 레일의 접근성 이름입니다.', workspaceProperty), owner: 'WorkspaceToolRail', label: 'label' },
    'ToolRail items': { ...note('ToolbarItem의 `value` 목록을 순서대로 전달합니다. 레일의 배치 방향에 맞춰 <kbd>방향키</kbd>로 항목을 이동합니다.', workspaceProperty), owner: 'WorkspaceToolRail', label: 'items' },
    'ToolRail actions': { ...note('ToolbarItem의 value를 키로 명령을 연결합니다.', workspaceProperty), owner: 'WorkspaceToolRail', label: 'actions' },
    'Stage label': { ...note('별도로 포커스할 수 있는 스크롤 영역 이름을 지정합니다.', workspaceProperty), owner: 'WorkspaceStage', label: 'label' },
    'Stage #toolbar': { ...note('본문을 스크롤하는 동안 상단에 조작부를 유지합니다.', workspaceProperty), owner: 'WorkspaceStage', label: '#toolbar' },
    'Stage #default': { ...note('캔버스나 탭으로 구성한 작업 화면을 배치합니다.', workspaceProperty), owner: 'WorkspaceStage', label: '#default' },
    'Inspector title': { ...note('속성 패널의 제목과 본문 스크롤 영역의 이름으로 사용합니다.', workspaceProperty), owner: 'WorkspaceInspector', label: 'title' },
    'Inspector #header': { ...note('제목 아래에 선택한 대상 이름 같은 보조 정보를 표시합니다.', workspaceProperty), owner: 'WorkspaceInspector', label: '#header' },
    'Inspector #default': { ...note('패널의 속성 본문을 독립적으로 스크롤합니다.', workspaceProperty), owner: 'WorkspaceInspector', label: '#default' },
    'InspectorSection title': { ...note('관련 속성을 제목과 함께 묶습니다. 같은 속성 묶음을 좁은 화면의 Sheet에서도 사용할 수 있습니다.', workspaceProperty), owner: 'WorkspaceInspectorSection', label: 'title' },
    '--opus-workspace-height': guideTopic(note('Workspace 전체의 높이입니다. 기본값은 화면 높이를 채웁니다. 페이지 안에 넣을 때는 Workspace나 상위 요소에 지정하고, `auto`로 지정하면 내용 높이를 따릅니다.', workspaceProperty, '100dvh')),
    '--opus-workspace-mobile-stage-height': guideTopic(note('Workspace 너비가 39rem 이하여서 도구, 작업 영역, 속성 패널을 위아래로 쌓을 때 작업 영역의 높이입니다.', workspaceProperty, '16rem')),
  },
  'status-bar': {
    '#leading': note('현재 문서 정보나 진행 상태 등 먼저 읽는 항목을 배치합니다.', 'StatusBarText'),
    '#trailing': note('배율 조절처럼 보기와 관련된 조작이나 보조 항목을 배치합니다.', 'status-bar-zoom'),
    text: { ...note('화면에 보여주는 값입니다. label로 보조 기술에 값의 문맥을 전달할 수 있습니다.', 'StatusBarText'), owner: 'StatusBarText' },
    action: { ...note('명령을 연결하면 실행 가능 여부와 처리 상태가 버튼에 반영됩니다.', 'StatusBarButton'), owner: 'StatusBarButton' },
    '@click': { ...note('버튼을 누르면 MouseEvent를 받습니다.', 'StatusBarButton'), owner: 'StatusBarButton' },
    'v-model': { ...note('불리언 값으로 눌림 상태를 연결합니다.', 'StatusBarToggle'), owner: 'StatusBarToggle' },
    value: { ...note('현재 진행량입니다. `null`이면 미확정 상태로 표시합니다.', 'StatusBarProgress'), owner: 'StatusBarProgress' },
    max: { ...note('전체 항목 수처럼 완료 기준이 되는 값을 지정합니다.', 'StatusBarProgress'), owner: 'StatusBarProgress' },
  },
  'description-list': {
    items: note('`id`, `label`, `value`로 항목을 지정합니다. `as const`로 ID를 리터럴로 선언하면 항목별 슬롯에서 해당 항목의 타입을 사용할 수 있습니다.', descriptionListBasic),
    'items[].input': guideTopic(note('값에 입력을 배치할 때 `true`로 설정하고 값 슬롯의 `id`를 입력에 전달합니다. 항목의 라벨을 누르면 연결된 입력으로 이동합니다.', descriptionListItemSlots)),
    'items[].fullWidth': guideTopic(note('여러 열을 사용하는 목록에서 해당 항목이 모든 열을 차지합니다.', descriptionListColumns)),
    density: note('목록의 밀도입니다. 지정하지 않으면 테마의 밀도를 따릅니다. `compact`는 행의 위아래 여백을 줄이고 기본 텍스트 행을 줄 높이에 맞춥니다. 입력이 있는 행은 입력 크기에 맞춰 늘어납니다.', descriptionListSpacing),
    'empty-value': note('값이 `null` 또는 `undefined`이면 이 문구를 표시합니다.', descriptionListBasic, '—'),
    layout: note('`inline`은 라벨과 값을 나란히 배치하고 목록 너비가 10rem 미만이면 위아래로 배치합니다. `stacked`는 라벨을 항상 위에 표시합니다.', descriptionListColumns, 'inline'),
    'label-width': note('`inline` 배치의 라벨 열 폭입니다. `content`는 가장 긴 라벨을 기준으로 목록 너비의 최대 45%까지 공유 폭을 맞춥니다. `7rem`, `35%`, `min(39%, 7.25rem)`처럼 폭을 지정하면 값에 최소 4rem을 남깁니다.', descriptionListSpacing, '32%'),
    align: note('`inline` 배치에서 라벨과 값의 세로 위치를 시작선, 가운데 또는 글자의 기준선에 맞춥니다.', descriptionListSpacing, 'center'),
    'value-align': note('값의 텍스트를 쓰기 방향의 시작 또는 끝에 맞춥니다. 생략하면 상위 요소의 텍스트 정렬을 따릅니다.', descriptionListSpacing),
    dividers: note('한 열에서는 항목 사이에, 다열을 설정하면 각 항목 아래에 구분선을 표시합니다.', descriptionListSpacing, 'false'),
    columns: note('`stacked`에서 표시할 최대 열 수입니다. 목록 너비에 맞춰 한 열까지 줄어듭니다.', descriptionListColumns, '1'),
    '#label-{id}': guideTopic(note('ID가 일치하는 항목의 라벨을 바꿉니다. 입력 행의 라벨에는 텍스트와 인라인 콘텐츠를 넣습니다.', descriptionListItemSlots)),
    '#value-{id}': guideTopic(note('ID가 일치하는 항목의 값에 배지, 링크 또는 입력을 넣습니다. `input: true`인 항목에 입력을 넣을 때 슬롯의 `id`를 전달합니다.', descriptionListItemSlots)),
    '#label': note('항목별 라벨 슬롯이 없는 행에 공통으로 적용할 라벨입니다.', descriptionListItemSlots),
    '#value': note('항목별 값 슬롯이 없는 행에 공통으로 적용합니다. `item`과 입력에 연결할 `id`를 받습니다.', descriptionListItemSlots),
    '--opus-description-item-gap': guideTopic(note('항목이 놓인 행 사이 간격입니다.', descriptionListSpacing, '0px')),
    '--opus-description-label-gap': guideTopic(note('각 항목 안에서 라벨과 값 사이의 간격입니다.', descriptionListSpacing)),
    '--opus-description-row-padding': guideTopic(note('항목의 위아래 안쪽 여백입니다. 기본값은 `comfortable`에서 `--opus-space-xs`, `compact`에서 `--opus-space-2xs`입니다.', descriptionListSpacing)),
    '--opus-description-row-height': guideTopic(note('항목의 최소 높이입니다. `inline`에서는 기본 텍스트 높이에도 적용됩니다.', descriptionListSpacing)),
    '--opus-description-label-width': guideTopic(note('인라인 라벨 열의 CSS Grid 트랙 크기입니다. `minmax(4rem, 7rem)` 같은 트랙 표현식을 사용할 수 있습니다. label-width 속성을 지정하면 그 값이 우선합니다.', descriptionListSpacing)),
    '--opus-description-divider-width': guideTopic(note('구분선 두께입니다. 기본 구분선을 표시하거나 `0px`로 숨길 수 있습니다.', descriptionListSpacing)),
    '--opus-description-column-gap': guideTopic(note('다열 배치의 열 사이 간격입니다.', descriptionListColumns)),
    '--opus-description-column-min-width': guideTopic(note('다열 배치에서 각 열의 최소 너비 기준입니다. 목록이 이 값보다 좁으면 한 열이 목록 너비에 맞춰 줄어듭니다.', descriptionListColumns, '10rem')),
  },
  ruler: {
    ...scaleNotes(ruler),
    start: note('눈금이 시작하는 좌표입니다. 음수로 시작해 0을 눈금 가운데에 둘 수 있습니다.', ruler, '0'),
    end: note('눈금이 끝나는 좌표입니다. 시작 좌표보다 작은 값을 지정하면 방향이 반대인 눈금이 됩니다.', ruler),
    reverse: note('시작 좌표를 오른쪽 끝이나 아래쪽 끝에 두고 반대 방향으로 셉니다. 길이가 간격으로 나누어떨어지지 않아도 0과 라벨이 간격에 맞습니다.', ruler, 'false'),
    orientation: note('가로 또는 세로 방향으로 눈금을 배치합니다.', ruler, 'horizontal'),
  },
  'canvas-viewport': {
    width: note('작업물 좌표 단위로 지정하는 가로 길이입니다.', canvasStatic),
    height: note('작업물 좌표 단위로 지정하는 세로 길이입니다.', canvasStatic),
    rulers: note('가로와 세로 눈금자를 표시합니다. `unit`은 모서리에 표시하고 `x`와 `y`는 각 방향의 시작 좌표와 간격을 지정합니다. 방향마다 `reverse: true`를 지정하면 작업물의 오른쪽 끝이나 아래쪽 끝에서부터 세고, 격자도 그 끝에 맞춥니다. `visible: false`는 격자에 적용되는 간격을 유지하면서 눈금자를 감춥니다.', canvasNavigation),
    label: note('작업 영역의 접근성 이름입니다.', canvasNavigation),
    fill: note('부모가 제공한 가로와 세로 공간을 채웁니다.', 'workspace#workspace-example', 'false'),
    interactive: note('포인터와 키보드 탐색을 켭니다. 끈 상태에서도 지정한 뷰로 작업물을 표시합니다.', canvasStatic, 'true'),
    controls: note('탐색을 켠 상태에서 확대, 축소, 맞춤 버튼을 표시합니다. 앱 툴바에서 배율을 조작할 때는 끌 수 있습니다.', canvasNavigation, 'true'),
    grid: note('작업물에 눈금과 같은 간격의 격자를 표시합니다. 눈금자 표시 여부와 독립적입니다.', canvasNavigation, 'false'),
    'pixels-per-unit': note('100% 배율에서 작업물 한 단위에 해당하는 CSS 픽셀 수입니다. 생략하면 영역에 맞춘 크기가 100%입니다.', canvasNavigation),
    'zoom-limits': note('확대와 축소가 가능한 최소 및 최대 백분율입니다.', canvasNavigation, '{ min: 25, max: 400 }'),
    'admit-pointer': note('작업물 안의 포인터 입력을 뷰포트 제스처로 받을지 결정합니다.', 'workspace#workspace-example'),
    'v-model:view': note('뷰포트 중심 기준 CSS 픽셀 이동량 `x`, `y`와 배율 `zoom`을 연결합니다. `null`을 전달하면 작업 영역을 측정한 뒤 맞춥니다.', canvasNavigation, 'null'),
    '@update:view': note('이동, 확대 또는 맞춤으로 작업물의 뷰를 변경하면 새 값을 전달합니다.', canvasNavigation),
    fit: { ...note('작업물을 가운데에 배치하고 배율 한계 안에서 작업 영역에 맞춥니다.', canvasNavigation), group: '메서드' },
    zoomBy: { ...note('현재 배율에 전달한 퍼센트포인트를 더합니다. 음수는 축소합니다.', canvasNavigation), group: '메서드' },
    '#default': note('작업물 안에 표시할 콘텐츠입니다.', canvasStatic),
  },
  'angle-scale': {
    ...scaleNotes(angle, '°'),
    start: note('첫 눈금의 각도입니다.', angle, '0'),
    end: note('마지막 눈금의 각도입니다. 시작 각도부터 최대 한 바퀴를 지정합니다.', angle, 'start + 180'),
    rotation: note('오른쪽을 기준으로 0° 방향을 반시계 방향으로 회전시킵니다.', angle, '0'),
  },
  'path-scale': {
    ...scaleNotes(path),
    d: note('거리를 표시할 SVG 경로 데이터입니다.', path),
    'view-box': note('원본 좌표계의 최소 X, 최소 Y, 너비, 높이입니다. 생략하면 경로의 경계를 측정합니다.', path),
    length: note('경로 끝의 판독값입니다. 생략하면 SVG 좌표 단위로 경로 길이를 표시합니다.', path),
  },
  'coordinate-axes': {
    ...scaleNotes(axes),
    size: note('모델 단위로 지정하는 X, Y, Z축의 길이입니다.', axes, '{ x: 100, y: 100, z: 100 }'),
    azimuth: note('XY 평면에서 양의 Y 방향을 기준으로 양의 X 방향으로 잰 시점의 각도입니다.', axes, '35'),
    elevation: note('XY 평면 위 시점의 각도입니다. −90°에서 90° 사이로 제한됩니다.', axes, '25'),
    projection: note('직교 투영과 원근 투영 중 하나를 선택합니다.', axes, 'orthographic'),
  },
  disclosure: {
    'v-model': { description: '`true`일 때 내용을 표시합니다. 열림 상태를 다른 동작과 공유할 수 있습니다.' },
    disabled: note('트리거로 내용을 펼치거나 접는 동작을 막습니다.', 'disclosure-disabled', 'false'),
    'unmount-on-exit': note('접힘 전환이 끝나면 본문을 제거합니다. 다시 펼치면 본문이 새로 마운트됩니다.', 'DisclosureContent', 'false'),
    'Trigger icon': { ...note('트리거의 라벨 앞에 아이콘을 표시합니다.', 'DisclosureTrigger'), owner: 'DisclosureTrigger', label: 'icon' },
    'Content divided': { ...note('본문 윗부분에 경계선을 표시합니다.', 'disclosure-example', 'false'), owner: 'DisclosureContent', label: 'divided' },
    'Content lazy-mount': { ...note('첫 렌더링을 본문이 처음 펼쳐질 때까지 미룹니다.', 'DisclosureContent', 'false'), owner: 'DisclosureContent', label: 'lazy-mount' },
    'Content unmount-on-exit': { owner: 'DisclosureContent', label: 'unmount-on-exit', description: '이 본문에 적용할 마운트 옵션입니다. 생략하면 Disclosure의 값을 따릅니다.' },
    '#default': note('DisclosureTrigger와 DisclosureContent를 연결합니다.', disclosure),
  },
  form: {
    layout: note('`horizontal`은 한 줄 라벨과 입력을 두 열에 배치합니다. 폼 너비가 좁아지면 라벨이 입력 위로 이동합니다. 내용에 맞춰 너비를 정하는 팝오버에서는 라벨 열이 보이는 너비로 열립니다. `--opus-form-label-width`로 라벨 열 너비를 조절할 수 있습니다.', 'form-layout', 'vertical'),
    '@submit': { description: '폼에서 발생한 DOM `SubmitEvent`를 전달합니다. `defineFormHandlers`의 `events.submit`으로 연결할 수 있습니다.' },
    '@diagnostics-change': note('필드나 컨트롤의 연결 상태가 달라지면 구성 진단 목록을 전달합니다. 각 진단의 `code`, `fieldID`, `message`로 문제를 찾을 수 있습니다.', 'form-composition-diagnostics'),
    submit: note('검증이 통과하면 제출 이벤트를 받습니다. `values`에서 검증한 값을 읽고, 처리 결과를 반환하거나 `reinitialize`로 제출 후 상태를 정할 수 있습니다.', 'form-submit'),
    '@reset': note('폼을 초기화할 때 호출합니다. 외부에서 관리하는 결과나 입력 상태를 함께 되돌릴 수 있습니다.', 'FormReset'),
    '@state-change': note('검증과 제출을 포함한 폼 상태가 바뀌면 새 상태를 받습니다.', 'form-server-error'),
    defineFormHandlers: { group: '팩토리와 유틸리티', description: 'Form에 연결할 스키마와 핸들러를 반환합니다. submit은 스키마에서 추론한 제출값을 받고, events에는 Form의 Vue 이벤트를 등록합니다.', example: 'form-submit' },
    schema: note('필드 값을 검증하고 지원하는 스키마 변환을 제출 데이터에 적용합니다.', 'form-schema'),
    'Field name': { ...note('제출 객체에서 사용할 필드 키입니다. 같은 필드 안에 라벨과 입력을 배치합니다.', form), owner: 'FormField', label: 'name' },
    'Field layout': { ...note('`row`는 이름과 설명을 앞에, 컨트롤을 뒤에 놓습니다. 생략하면 폼의 layout을 따릅니다. 바로 적용되는 설정 화면에서는 폼으로 감싸지 않고 씁니다.', 'form-field-row'), owner: 'FormField', label: 'layout' },
    'Field required': { ...note('라벨에 필수 표시를 추가합니다. PIN은 모든 자리, 다중 선택은 한 개 이상의 값이 필요합니다.', 'composite-fields'), owner: 'FormField', label: 'required' },
    'Field messages': { owner: 'FormField', label: 'messages', description: '빈 값, 길이, 형식처럼 브라우저가 검사하는 조건의 문구를 이 필드에서만 바꿉니다. 오류 종류와 조건을 받아 문구를 반환하는 함수를 전달하세요. 빈 문자열을 반환하면 브라우저의 문구를 표시합니다. 문구를 직접 제공하는 Opus 입력에서는 입력의 문구가 우선합니다.' },
    'Field form': { owner: 'FormField', label: 'form', description: '입력을 연결할 폼의 id입니다.' },
    'Field #label': { owner: 'FormField', label: '#label', description: '입력과 연결된 라벨의 내용을 직접 구성합니다.' },
    'Field #description': { owner: 'FormField', label: '#description', description: '입력 방법이나 조건 등 입력에 연결할 보충 설명을 구성합니다.' },
    'Field #message': { owner: 'FormField', label: '#message', description: '필드의 검증 메시지 영역에 표시할 내용을 구성합니다.' },
    'Field readonly': { owner: 'FormField', label: 'readonly', description: '지정하면 하위 입력이 읽기 전용 상태를 상속합니다. FormFieldGroup에도 적용할 수 있습니다.' },
    'Field disabled': { owner: 'FormField', label: 'disabled', description: '하위 입력을 비활성화합니다. FormFieldGroup에도 적용할 수 있습니다.' },
    'Field Group v-model': { ...note('서로 관련된 입력의 값을 하나의 객체로 관리합니다. 기본 슬롯의 field(key)로 이름과 모델 바인딩을 함께 연결할 수 있습니다.', 'FormFieldGroup'), owner: 'FormFieldGroup', label: 'v-model' },
    'Control get-value': { ...note('사용자 정의 입력의 현재 값을 읽어 폼에 전달하는 함수를 지정합니다.', 'FormControl'), owner: 'FormControl', label: 'get-value' },
    'Control reset': { ...note('폼을 초기화할 때 사용자 정의 입력의 값을 되돌리는 함수를 지정합니다.', 'FormControl'), owner: 'FormControl', label: 'reset' },
    'Control #default': { ...note('부모 필드에서 상속한 입력 상태를 받습니다. 연결할 입력 요소를 배치합니다.', 'FormControl'), owner: 'FormControl', label: '#default' },
    useFormControl: { group: '컴포저블', description: '복합 위젯의 제어 요소, 포커스 대상, 제출 요소를 FormField에 등록합니다. 결과의 controlProps와 flags를 해당 요소에 연결합니다.' },
    '#default': note('필드, 오류 요약, 제출과 초기화 버튼을 한 폼으로 조합합니다.', 'FormActions'),
  },
  'text-field': {
    label: note('입력창의 접근성 이름을 지정합니다. FormField로 감싸면 필드 라벨을 연결할 수 있습니다.', textField),
    variant: note('`outline`은 테두리를 표시하고 `soft`는 배경으로 입력 영역을 구분합니다.', 'text-field-example', 'outline'),
    size: note('글자 크기와 입력 영역의 최소 높이를 조절합니다.', 'text-field-example', 'md'),
    'v-model': note('입력 중 텍스트와 바깥 모델을 연결합니다.', textField),
    '폼 제출': guideTopic(note('FormField의 name으로 제출값에서 입력을 읽습니다.', 'form#form-submit')),
    placeholder: note('빈 입력창에 입력할 내용이나 형식의 예를 표시합니다.', 'text-field-leading'),
    icon: note(fieldEdgeNotes['icon']!, 'text-field-long'),
    multiline: note('여러 줄 입력으로 표시합니다.', 'text-field-multiline', 'false'),
    rows: note('여러 줄 입력의 초기 표시 줄 수입니다.', 'text-field-multiline'),
    'max-rows': note('내용이 늘어날 때 입력칸이 커질 수 있는 최대 줄 수입니다. 더 길어지면 안에서 스크롤합니다.', 'text-field-growing'),
    clearable: note('편집할 수 있는 값이 있을 때 지우기 버튼을 표시합니다.', 'text-field-long', 'false'),
    readonly: note('값을 읽거나 복사할 수 있고 입력은 잠깁니다.', 'text-field-example', 'false'),
    disabled: note('입력과 키보드 포커스를 비활성화합니다.', 'text-field-example', 'false'),
    '#leading': note(fieldEdgeNotes['#leading']!, 'text-field-leading'),
    '#trailing': note(fieldEdgeNotes['#trailing']!, 'text-field-button'),
    element: guideTopic(note('`TextFieldExpose`의 `element`로 실제 `input` 또는 `textarea` 요소를 읽습니다. 다이얼로그의 `initial-focus`처럼 입력 요소가 필요한 곳에 전달합니다.', 'dialog#dialog-initial-focus')),
  },
  progress: {
    value: note('현재 진행량을 숫자로 전달합니다. `null`이면 완료 비율이 정해지지 않은 상태를 표시합니다.', 'progress-indeterminate'),
    max: note('value가 도달할 완료 값을 지정합니다.', 'progress-max'),
    label: note('어떤 작업의 진행 상태인지 보조 기술에 알립니다.', progress),
    '#value': note('현재 진행값을 받아 단위와 문맥을 함께 표시합니다.', 'progress-value'),
  },
  'radio-group': {
    options: note('각 선택지의 value와 label을 전달합니다. description, icon과 disabled는 선택 사항입니다.', 'radio-example'),
    'options[].icon': guideTopic(note('각 선택지의 라벨 앞에 표시할 Vue 아이콘 컴포넌트입니다.', 'radio-icons')),
    'v-model': note('선택된 항목의 value입니다. 선택이 없으면 `null`입니다.', radio),
    variant: note('`plain`은 항목을 나열하고, `segmented`는 짧은 이름을 한 줄로 이어 붙이며, `card`는 항목마다 테두리를 그립니다.', 'radio-segmented', 'plain'),
    orientation: note('항목의 배치 방향을 지정합니다. 방향키는 배치와 상관없이 네 방향 모두 항목을 옮깁니다.', 'radio-example'),
    readonly: note('선택값을 유지하며 읽고 탐색할 수 있습니다.', 'radio-example', 'false'),
    disabled: note('그룹의 모든 선택지를 비활성화합니다.', 'radio-example', 'false'),
    name: note('폼으로 보낼 선택값의 필드 이름입니다.', 'radio-form'),
  },
  select: {
    options: note('value와 label로 선택지를 구성합니다. disabled로 지정한 항목은 선택할 수 없습니다.', select),
    'options[].icon': guideTopic(note('목록 항목과 선택값의 이름 앞에 표시할 Vue 아이콘 컴포넌트입니다.', 'select-icons')),
    'v-model': note('현재 `value`를 받습니다. 지우면 `null`로 돌아갑니다.', select),
    placeholder: note('아직 항목을 선택하지 않았을 때 표시할 문구입니다.', select, '선택'),
    'v-model:open': { description: '선택 목록의 열림 상태를 연결합니다.' },
    clearable: note('값이 있는 편집 가능한 Select에 지우기 버튼을 표시합니다.', select, 'false'),
    readonly: note('현재 선택을 확인할 수 있고 팝업은 닫힌 상태를 유지합니다.', select, 'false'),
    disabled: note('트리거를 비활성화합니다. 선택지가 빈 배열인 경우에도 비활성화됩니다.', select, 'false'),
    variant: note('선택 버튼의 배경과 테두리 스타일입니다.', 'select-trigger-variant'),
    'content-width': note('목록의 너비를 내용 또는 선택 버튼에 맞춥니다.', 'select-content-width'),
    portal: note('`false`이면 포털 대상 대신 컴포넌트가 있는 자리에 선택 목록을 렌더링합니다.', 'select-portal', 'true'),
    '#value': note('value와 option을 받아 현재 선택을 표시할 콘텐츠를 지정합니다.', 'select-value'),
    '#option-leading': note('option, selected, disabled를 받아 목록 항목 이름 앞에 표시할 장식을 지정합니다. option에는 직접 추가한 값도 그대로 들어 있습니다.', 'select-item-marker'),
  },
  spinner: {
    variant: note('`spoke`, `wave`, `arc` 중 표시 형태를 고릅니다.', 'spinner-example', 'spoke'),
    label: note('작업 설명을 지정하면 상태로 노출됩니다. 텍스트 옆 장식으로 사용하는 경우 생략할 수 있습니다.', 'spinner-status'),
  },
  switch: {
    'v-model': note('켜짐과 꺼짐을 `true`와 `false`로 연결합니다.', switchExample),
    'default-value': note('v-model을 생략한 스위치의 최초 켜짐 상태입니다.', 'switch-default', 'false'),
    readonly: note('현재 상태를 읽을 수 있고 클릭과 <kbd>Space</kbd>로 전환되지 않습니다.', 'switch-example', 'false'),
    disabled: note('조작과 <kbd>Tab</kbd> 포커스를 비활성화합니다.', 'switch-example', 'false'),
    size: note('트랙과 손잡이 크기를 함께 변경합니다. 트랙의 높이는 같은 크기의 버튼과 같고, `card`에서는 카드 안에 맞춰 낮아집니다.', 'switch-example', 'md'),
    variant: note('모든 스타일에서 네모난 트랙과 손잡이를 사용합니다. `outline`은 테두리와 손잡이 색으로 상태를 구분하고, `card`는 라벨과 설명까지 하나의 카드로 묶습니다.', 'switch-card', 'plain'),
    icon: note('스위치 라벨 앞에 아이콘을 표시합니다.', 'switch-icon'),
    '#thumb': note('checked를 읽어 손잡이 안의 표시를 바꿉니다.', 'switch-thumb'),
  },
}

const partDescriptions: Readonly<Record<string, string>> = {
  ...dashboardParts, ...disclosureParts,
  StatusBarText: '짧은 읽기 전용 값, 아이콘, 상태 색상을 표시합니다.',
  StatusBarButton: '명령을 실행하거나 팝오버 같은 오버레이를 엽니다.',
  StatusBarToggle: '불리언 상태를 표시하고 전환합니다.',
  StatusBarProgress: '짧은 라벨과 함께 확정 또는 미확정 진행률을 표시합니다.',
  WorkspaceHeader: '작업 제목, 상태, 문서에 적용되는 명령을 배치합니다.',
  WorkspaceToolRail: '작업 도구를 화면 폭에 맞는 방향으로 배치합니다.',
  WorkspaceStage: '고정된 상단 조작부와 스크롤할 수 있는 작업 영역을 제공합니다.',
  WorkspaceInspector: '제목 아래에서 속성 본문을 독립적으로 스크롤합니다.',
  WorkspaceInspectorSection: '관련 속성을 하나의 제목 아래 묶습니다.',
  FormField: '입력을 필드 이름, 라벨, 도움말, 검증 상태에 연결합니다.',
  FormFieldGroup: '관련 입력을 하나의 필드셋으로 묶고 모델 객체의 각 키를 개별 입력에 연결합니다.',
  FormActions: '제출과 초기화 같은 폼 동작을 한 줄로 묶어 필드 아래 시작 쪽에 배치합니다. 가로 폼에서는 컨트롤 열에 맞춥니다.',
  FormSubmit: '폼을 제출합니다. 제출을 처리하는 동안 진행 표시를 제공하고 중복 제출을 막습니다.',
  FormReset: '입력값과 검증 상태를 폼의 초기 상태로 되돌립니다.',
  FormSummary: '폼 전체의 검증 오류나 서버에서 받은 제출 실패를 요약합니다.',
  FormSelector: '폼 전체에서 선택한 상태를 구독합니다. 수정된 필드가 있는지 표시할 때 사용할 수 있습니다.',
  FormFieldSelector: '지정한 이름의 필드에서 필요한 상태만 구독합니다. 필드 방문 상태 등을 표시할 때 사용할 수 있습니다.',
  FormControl: '별도 래퍼 없이 input 또는 textarea에 필드 이름, 라벨 연결, 입력 상태를 적용합니다.',
}

export function standaloneReference(slug: string, names: readonly string[]) {
  const notes = standaloneApi[slug]
  if (!notes) return
  const parts = names.map((name): ReferenceRow => {
    const description = partDescriptions[name] ?? describeCatalogPart(name)
    if (!description) throw new Error(`Missing reference description for ${slug} / ${name}`)
    return {
      name,
      description,
      example: slug === 'dashboard' ? dashboard : slug === 'workspace' ? workspaceProperty : name,
    }
  })
  return { parts, api: guideApiRows(slug, notes) }
}
