import type { ApiNote, ApiNotes } from './catalog-reference.ts'
import type { PublicApiItem } from './public-api.ts'
import { apiFamilyNote } from './api-member-families.ts'
import { describeCatalogPart } from './catalog-parts.ts'

const positionNotes: ApiNotes = {
  position: { description: '기준 요소에 맞춰 팝업 위치를 계산할지 지정합니다.', default: 'true' },
  side: { description: '기준 요소를 중심으로 팝업이 우선 열릴 방향을 지정합니다.', default: 'bottom' },
  align: { description: '열리는 방향에 수직인 축에서 팝업의 시작, 가운데, 끝 정렬을 지정합니다.', default: 'start' },
  'side-offset': { description: '기준 요소와 팝업 사이의 거리를 픽셀로 지정합니다.', default: '8' },
  'collision-padding': { description: '팝업이 경계 안에 머물 때 가장자리에서 확보할 여백을 픽셀로 지정합니다.', default: '8' },
  'collision-boundary': '팝업의 위치를 조정할 때 경계로 삼을 영역을 지정합니다.',
  'avoid-collisions': { description: '경계를 벗어나는 팝업을 뒤집거나 밀어 넣을지 지정합니다.', default: 'true' },
  flip: '지정한 방향에 공간이 부족하면 반대쪽을 먼저, 그다음 나머지 두 방향을 검토합니다. 이 옵션은 avoid-collisions의 뒤집기 설정을 덮어씁니다.',
  shift: '팝업을 열린 방향에 수직인 축에서 이동해 경계 안에 맞춥니다. 이 옵션은 avoid-collisions의 이동 설정을 덮어씁니다.',
  'arrow-padding': { description: '팝업 화살표가 팝업 양 끝에 닿지 않도록 여백을 픽셀로 지정합니다. 팝업의 모서리 반경보다 작게 적용하지 않습니다.', default: '8' },
  'when-anchor-hidden': { description: '기준 요소가 보이지 않게 되었을 때의 동작을 정합니다. `keep`은 그대로 두고, `hide`는 다시 보일 때까지 숨기며, `close`는 닫기를 요청합니다.', default: 'hide' },
  strategy: { description: '팝업을 배치할 CSS 위치 지정 방식을 `absolute` 또는 `fixed`로 선택합니다.', default: 'absolute' },
  tracking: { description: '스크롤이나 크기 변경에 맞춰 팝업 위치를 다시 계산하는 방식을 지정합니다.', default: 'events' },
}

const sharedNotes: ApiNotes = {
  as: '기본 요소 대신 렌더링할 HTML 태그나 Vue 컴포넌트를 지정합니다.',
  'as-child': { description: '첫 자식 요소에 이 컴포넌트의 속성과 동작을 전달합니다.', default: 'false' },
  id: '컴포넌트 요소를 외부에서 참조할 때 사용할 id를 지정합니다.',
  disabled: { description: '사용자가 컨트롤을 조작하지 못하도록 비활성화합니다.', default: 'false' },
  readonly: { description: '현재 값을 읽을 수 있게 두고 사용자 조작에 의한 변경을 막습니다.', default: 'false' },
  required: { description: '값을 입력하거나 선택해야 한다는 제약을 적용합니다.', default: 'false' },
  invalid: '현재 값에 오류가 있음을 표시합니다.',
  loading: '요청을 처리 중인 상태를 표시합니다.',
  label: '컨트롤이나 항목을 식별할 이름을 지정합니다.',
  description: '사용자가 컨트롤이나 팝업의 목적을 이해할 수 있도록 추가 설명을 제공합니다.',
  icon: '텍스트와 함께 표시할 아이콘을 지정합니다.',
  'trailing-icon': '레이블 뒤에 표시할 아이콘을 지정합니다.',
  size: { description: '높이와 글자, 아이콘의 크기를 `xs`, `sm`, `md`, `lg`, `xl` 중에서 선택합니다. 기본 밀도의 높이는 차례로 24, 32, 36, 40, 48px이고 테마의 `density`에 따라 달라집니다.', default: 'md' },
  variant: '컴포넌트의 시각적 강조 방식을 선택합니다.',
  orientation: '항목이나 조작 영역의 가로 또는 세로 방향을 지정합니다.',
  layout: '버튼의 텍스트와 아이콘 배치 방식을 지정합니다.',
  block: '컨트롤이 부모의 가로 공간을 채웁니다.',
  tone: '동작이나 메시지에 사용할 의미 색상을 지정합니다.',
  'model-value': '현재 값을 외부 상태와 연결합니다.',
  'default-value': '값을 외부에서 제어하지 않을 때 사용할 초기값입니다.',
  open: '팝업이나 패널의 열림 상태를 외부에서 연결합니다.',
  'default-open': { description: '열림 상태를 외부에서 제어하지 않을 때 사용할 초기값입니다.', default: 'false' },
  'unmount-on-exit': { description: '본문이 닫히거나 선택에서 벗어나고 전환이 끝나면 DOM에서 제거합니다.', default: 'false' },
  sheet: { description: '좁은 화면에서 화면 아래쪽의 모달 시트로 표시합니다. 기준 너비는 AppProvider의 `screens`에서 정하며, 열려 있는 동안 화면이 바뀌면 모양도 바뀝니다.', default: 'false' },
  clearable: { description: '현재 값을 지우는 조작을 제공합니다.', default: 'false' },
  'clear-label': '지우기 버튼의 접근성 이름을 지정합니다.',
  'highlighted-value': '키보드 탐색이나 포인터로 강조한 항목의 값을 연결합니다.',
  'default-highlighted-value': '강조 항목을 외부에서 제어하지 않을 때 처음 강조할 값을 지정합니다.',
  'disabled-items': '사용자가 실행하거나 선택할 수 없는 항목의 값을 지정합니다.',
  eligible: '이동하거나 선택할 수 있는 후보를 제한하는 조건을 지정합니다.',
  selectable: '항목 식별자와 리프 여부를 받아 해당 항목을 선택할 수 있는지 판단합니다.',
  items: '선택 그룹에 포함할 항목의 식별자 목록을 지정합니다.',
  'is-item-disabled': '콜백이 `true`를 반환한 항목을 비활성화합니다.',
  'text-value': '텍스트 기반 항목 탐색과 필터링에 사용할 값을 지정합니다.',
  typeahead: '글자를 입력해 항목을 찾는 규칙을 바꿉니다. `timeoutMs`는 앞 글자에 이어진 입력으로 볼 시간이며, 지정하지 않으면 1000밀리초입니다. `matches`는 이름이 입력한 글자로 시작하는지 판단합니다. 지정하지 않으면 대소문자를 구분하지 않고, 악센트 없이 입력해도 악센트가 있는 이름을 찾으며, 한글은 자모와 초성으로도 찾습니다.',
  boundary: '키보드로 이동하다 가장자리에 도달했을 때 멈추거나 순환하는 방식을 지정합니다.',
  'max-scan': '탐색 시 적합한 항목을 찾기 위해 검사할 최대 후보 수를 지정합니다.',
  href: '링크가 이동할 URL을 지정합니다.',
  replace: '내부 이동 시 브라우저 방문 기록의 현재 항목을 교체합니다.',
  external: '목적지를 외부 링크로 처리합니다.',
  prefetch: '내부 목적지로 이동하기 전에 라우트 리소스를 미리 불러올지 지정합니다.',
  'prefetch-on': '내부 목적지의 라우트 리소스를 미리 불러올 조건을 지정합니다.',
  'no-prefetch': '내부 목적지의 라우트 리소스를 미리 불러오는 동작을 끕니다.',
  rel: '현재 문서와 링크 대상의 관계를 지정합니다.',
  download: '링크 대상으로 이동하는 대신 해당 리소스의 다운로드를 요청합니다.',
  'trigger-label': '팝업을 여는 트리거의 접근성 이름을 지정합니다.',
  'close-label': '팝업을 닫는 버튼의 접근성 이름을 지정합니다.',
  'panel-class': '팝업 패널에 적용할 CSS 클래스를 지정합니다.',
  anchor: '팝업의 배치 기준이 되는 요소를 연결합니다.',
  action: '컨트롤을 실행할 때 호출할 동작을 지정합니다.',
  actions: '명령을 식별자별로 매핑해 각 항목에서 실행할 동작을 지정합니다.',
  'force-present': '현재 표시 조건과 무관하게 해당 요소를 DOM에 유지합니다.',
  'model-modifiers': 'v-model에서 지정한 trim이나 number 등 값 변환 옵션을 전달합니다.',
  'input-value-modifiers': 'v-model:input-value에서 지정한 trim이나 number 등 값 변환 옵션을 전달합니다.',
  autocomplete: '브라우저의 자동 완성에 사용할 입력 목적을 지정합니다.',
  placeholder: '입력값이 없을 때 표시할 안내 문구를 지정합니다.',
  'aria-label': '컨트롤에 보조 기술이 읽을 접근성 이름을 지정합니다.',
  'aria-labelledby': '컨트롤의 접근성 이름으로 읽을 요소의 id를 연결합니다.',
  'aria-describedby': '컨트롤에 대한 추가 설명을 담은 요소의 id를 연결합니다.',
  'aria-invalid': '현재 입력을 유효하지 않은 상태로 보조 기술에 알립니다.',
  'aria-errormessage': '유효성 오류를 설명하는 메시지 요소의 id를 연결합니다.',
  min: '입력하거나 선택할 수 있는 가장 작은 값을 지정합니다.',
  max: '입력하거나 선택할 수 있는 가장 큰 값을 지정합니다.',
  step: '값을 한 단계 조작할 때 적용할 간격을 지정합니다.',
  evaluate: '입력한 수식 문자열을 평가하고 숫자 값 또는 오류 결과를 반환합니다.',
  'format-value': '현재 값을 화면이나 보조 기술에 표시할 문자열로 변환합니다.',
  '@update:model-value': '컴포넌트의 모델 값이 바뀌면 새 값을 전달합니다.',
  '@update:open': '열림 상태가 바뀌면 새 상태를 전달합니다.',
  '@update:highlighted-value': '강조된 항목의 값이 바뀌면 새 값을 전달합니다. 강조가 해제되면 `null`을 받습니다.',
  '@update:input-value': '입력 중인 문자열이 바뀌면 새 값을 전달합니다.',
  '@activate': '항목을 활성화할 때 해당 조작에 대한 정보를 전달합니다.',
  '@invoke': '항목을 실행하면 해당 항목의 값을 전달합니다.',
  '@error': '컴포넌트에서 처리 중 발생한 오류를 전달합니다.',
  '#actions': '콘텐츠에 연결할 동작 버튼을 배치합니다.',
  '#body': '컨트롤과 연결된 본문 콘텐츠를 렌더링합니다.',
  '#description': '동작이나 입력에 필요한 추가 설명을 렌더링합니다.',
  '#empty': '표시할 항목이 없을 때 렌더링할 콘텐츠입니다.',
  '#feedback': '동작의 진행 결과나 오류 안내를 표시합니다.',
  '#footer': '본문 뒤에 표시할 콘텐츠를 배치합니다.',
  '#footer-leading': '푸터의 시작 쪽에 보조 정보나 동작을 배치합니다.',
  '#header': '본문 앞에 표시할 콘텐츠를 배치합니다.',
  '#icon': '컴포넌트에서 사용할 아이콘을 렌더링합니다.',
  '#label': '기본 레이블을 대신할 이름이나 콘텐츠를 렌더링합니다.',
  '#leading': '가로 배치의 시작 쪽에 콘텐츠나 동작을 배치합니다.',
  '#trailing': '가로 배치의 끝 쪽에 콘텐츠나 동작을 배치합니다.',
  '#trigger': '팝업을 열거나 실행할 트리거를 직접 구성합니다.',
  focus: '노출된 컨트롤에 프로그래밍 방식으로 포커스를 옮깁니다.',
}

const overlayNotes: ApiNotes = {
  modal: '팝업이 열려 있는 동안 바깥 영역의 조작을 제한하는 모달 모드를 켭니다.',
  'described-by': '팝업을 설명하는 요소의 id를 지정합니다. 지정하지 않으면 팝업 안의 설명 부품을 연결합니다.',
  'initial-focus': '팝업이 열릴 때 먼저 포커스를 받을 요소를 지정합니다. 지정하지 않으면 팝업 안에서 `autofocus`가 붙은 요소가 먼저 포커스를 받습니다.',
  'auto-focus': { description: '팝업이 열릴 때 내부로 포커스를 자동으로 옮길지 지정합니다.', default: 'true' },
  'restore-focus': { description: '팝업이 닫힐 때 이전 포커스로 돌아갈지 지정합니다.', default: 'true' },
  'restore-focus-target': '팝업이 닫힐 때 포커스를 돌려줄 요소를 지정합니다. 지정하지 않거나 `null`이면 팝업을 연 트리거로 돌려줍니다.',
  'trap-focus': '팝업이 열려 있는 동안 <kbd>Tab</kbd> 이동을 내부에 가둡니다. 지정하지 않으면 모달일 때만 가둡니다.',
  'close-on-escape': { description: '<kbd>Escape</kbd>를 누르면 팝업을 닫습니다.', default: 'true' },
  'close-on-interact-outside': { description: '팝업 바깥을 조작하면 팝업을 닫습니다.', default: 'true' },
  'close-on-focus-leave': '모달이 아닌 팝업에서 포커스가 바깥 요소로 옮겨 가면 팝업을 닫습니다. 포인터로 누른 이동은 바깥 조작으로만 봅니다.',
  'interact-outside-exclusions': '팝업 바깥에 있어도 닫기 조건에서 제외할 요소를 지정합니다.',
  '@open-change-request': '열거나 닫기 전에 요청의 이유와 원인 이벤트를 전달합니다. `cancel()`을 호출하면 사용자가 일으킨 변경을 거절합니다.',
  '@after-close': '팝업을 닫는 절차가 완료되면 호출됩니다.',
  requestClose: '컴포넌트의 닫기 절차를 거쳐 팝업을 닫도록 요청합니다. 전달한 이유는 `@open-change-request`에서 받으며, 생략하면 `programmatic`입니다. `programmatic`으로 요청한 닫기는 취소할 수 없습니다.',
}

const formNotes: ApiNotes = {
  name: '폼에서 제출한 값을 읽을 키를 지정합니다.',
  form: '필드가 속할 폼의 id를 지정합니다. 필드와 폼이 DOM에서 떨어져 있을 때 사용할 수 있습니다.',
  required: { description: '폼을 제출할 때 값을 입력해야 한다는 제약을 지정합니다.', default: 'false' },
}

const calendarNotes: ApiNotes = {
  label: '날짜 또는 기간 선택 영역에 접근성 이름을 지정합니다.',
  picker: '입력에 날짜나 시간 선택 팝업을 연결합니다.',
  portal: '`false`이면 포털 대상 대신 컴포넌트가 있는 자리에 선택 팝업을 렌더링합니다.',
  'start-label': '시작 값 입력에 접근성 이름을 지정합니다.',
  'end-label': '종료 값 입력에 접근성 이름을 지정합니다.',
  'highlighted-value': '달력에서 키보드로 탐색 중인 날짜를 연결합니다.',
  'default-highlighted-value': '탐색 중인 날짜를 외부에서 제어하지 않을 때 초기로 강조할 날짜입니다.',
  'reference-date': '오늘 표시와 초기 탐색의 기준이 되는 날짜를 지정합니다.',
  'default-view': '날짜 달력의 초기 보기를 주, 월 또는 연도 단위로 지정합니다.',
  'week-starts-on': { description: '한 주의 첫 요일을 지정합니다. 1은 월요일, 7은 일요일입니다.', default: '1' },
  'max-scan': '선택 가능한 날짜를 찾을 때 검사할 후보의 최대 개수를 지정합니다.',
  clearable: { description: '확정된 값을 비울 수 있는 지우기 버튼을 표시합니다.', default: 'false' },
  id: '입력 요소의 id를 지정합니다. 외부 레이블에서 입력과 연결할 때 사용할 수 있습니다.',
  '@update:highlighted-value': '달력에서 탐색 중인 날짜가 바뀌면 그 날짜를 전달합니다.',
  '@update:time': '인라인 시간 선택에서 확정한 시각을 전달합니다.',
  '@update:start-time': '확정한 시작 시각을 전달합니다.',
  '@update:end-time': '확정한 종료 시각을 전달합니다.',
  '@open-change-request': '선택 팝업을 열거나 닫기 전에 요청의 이유와 원인 이벤트를 전달합니다. `cancel()`을 호출하면 거절합니다.',
  '@after-close': '선택 팝업을 닫는 절차가 끝나면 호출됩니다.',
  '#default': '선택값과 현재 탐색 상태를 받아 구성 부품을 직접 배치합니다.',
  'cell-description': '날짜를 받아 칸의 접근성 이름에 덧붙일 설명을 반환합니다. 월과 연 단위에서는 각 기간의 첫날을 받습니다.',
  '#day': '날짜 칸의 내용을 바꿉니다. 날짜(`value`), 기본 텍스트(`text`)와 선택, 비활성 등의 상태를 받습니다. 칸이 버튼이므로 안에는 표시용 내용만 넣습니다.',
  '#month': '월 칸의 내용을 바꿉니다. 월(`value`), 기본 텍스트(`text`)와 칸의 상태를 받습니다.',
  '#year': '연도 칸의 내용을 바꿉니다. 연도(`value`), 기본 텍스트(`text`)와 칸의 상태를 받습니다.',
  '#weekday': '요일 머리글의 내용을 바꿉니다. 요일 번호(`weekday`, 월요일이 1)와 기본 텍스트(`text`)를 받습니다.',
  '#footer': '달력 아래에 내용을 배치합니다. 현재 탐색 상태와 날짜로 이동하는 `navigate()`를 받습니다.',
}

const dateNotes = {
  native: '브라우저의 네이티브 날짜 입력을 사용합니다.',
  min: '선택하거나 확정할 수 있는 가장 이른 날짜를 지정합니다.',
  max: '선택하거나 확정할 수 있는 가장 늦은 날짜를 지정합니다.',
  unavailable: '콜백이 `true`를 반환한 날짜를 선택 불가로 표시합니다.',
}

const dateTimeNotes: ApiNotes = {
  min: '확정할 수 있는 가장 이른 날짜와 시각을 지정합니다.',
  max: '확정할 수 있는 가장 늦은 날짜와 시각을 지정합니다.',
  unavailable: '콜백이 `true`를 반환한 날짜와 시각 조합의 확정을 막습니다.',
  'min-date': dateNotes.min,
  'max-date': dateNotes.max,
  'date-unavailable': dateNotes.unavailable,
  'default-time': '시각을 아직 고르지 않은 상태에서 날짜를 선택할 때 적용할 초기 시각입니다.',
  'min-time': '선택하거나 확정할 수 있는 가장 이른 시각을 지정합니다.',
  'max-time': '선택하거나 확정할 수 있는 가장 늦은 시각을 지정합니다.',
  'min-start-time': '시작 값에 허용할 가장 이른 시각을 지정합니다.',
  'max-start-time': '시작 값에 허용할 가장 늦은 시각을 지정합니다.',
  'min-end-time': '종료 값에 허용할 가장 이른 시각을 지정합니다.',
  'max-end-time': '종료 값에 허용할 가장 늦은 시각을 지정합니다.',
}

const timeNotes: ApiNotes = {
  min: '확정할 수 있는 가장 이른 시각을 지정합니다.',
  max: '확정할 수 있는 가장 늦은 시각을 지정합니다.',
  inline: '시각 선택 목록을 팝업 대신 본문에 표시합니다.',
}

const dateGuides = new Set(['calendar', 'range-calendar', 'date-field', 'date-range-field'])
const dateTimeGuides = new Set(['date-time-field', 'date-time-range-field'])
const timeGuides = new Set(['time-field', 'time-range-field'])
const timeUnits: Readonly<Record<string, string>> = { hour: '시', minute: '분', second: '초', millisecond: '밀리초' }

/** Describes a member by what it shares with others: its place in a popup, a form, a family or every component. */
export function apiSharedNote(item: PublicApiItem, name: string, members: ReadonlySet<string>): string | ApiNote | undefined {
  const guide = item.guide ?? item.slug
  if (item.name.endsWith('Portal')) {
    if (name === 'disabled') return '포털 이동을 끄고 현재 위치에 콘텐츠를 렌더링합니다.'
    if (name === 'to') return '콘텐츠를 렌더링할 포털 대상을 지정합니다.'
    if (name === 'defer') return '같은 렌더링 주기에서 포털 대상이 준비된 뒤 콘텐츠를 옮깁니다.'
  }
  if (name === 'to' && (members.has('href') || members.has('prefetch'))) return '이동할 내부 라우트의 경로나 위치 객체를 지정합니다.'
  if (name === 'target' && (members.has('href') || members.has('prefetch'))) return '링크를 열 탐색 컨텍스트를 지정합니다.'
  if (members.has('side-offset') && members.has('avoid-collisions') && positionNotes[name]) return positionNotes[name]
  if ((members.has('open') || members.has('auto-focus') && members.has('restore-focus')) && overlayNotes[name]) return overlayNotes[name]
  if (members.has('form') && members.has('name') && formNotes[name]) return formNotes[name]
  const familyNote = apiFamilyNote(guide, name)
  if (familyNote) return familyNote
  if (guide === 'temporal-provider' && name === 'reference-instant') return 'Provider의 시간대로 기준 날짜를 계산할 시점을 Unix 밀리초로 지정합니다.'
  if (guide === 'range-calendar' && name === 'model-value') return '확정된 시작일과 종료일을 가진 날짜 범위를 연결합니다.'
  const bounds: ApiNotes | undefined = dateGuides.has(guide) ? dateNotes : dateTimeGuides.has(guide) ? dateTimeNotes : timeGuides.has(guide) ? timeNotes : undefined
  if (bounds) {
    const step = /^(?:(start|end)-)?(hour|minute|second|millisecond)-step$/.exec(name)
    if (step) return `${step[1] === 'start' ? '시작 시각의 ' : step[1] === 'end' ? '종료 시각의 ' : ''}${timeUnits[step[2]!]} 단위 선택 간격을 지정합니다.`
    const note = bounds[name] ?? (item.guidePart && name === '#default' ? undefined : calendarNotes[name])
    if (note) return note
  }
  if (name === '#default') {
    if (item.kind === 'provider') return '이 Provider에서 설정한 상태나 동작을 사용해야 하는 하위 컴포넌트를 배치합니다.'
    return (item.guidePart || item.factory ? describeCatalogPart(item.name) : undefined) ?? '컴포넌트의 기본 콘텐츠를 렌더링합니다.'
  }
  return sharedNotes[name]
}
