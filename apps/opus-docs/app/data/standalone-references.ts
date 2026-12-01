import { describeCatalogPart } from "./catalog-parts";
import { stateApiNotes, type ApiNote, type ApiNotes, type ReferenceExample, type ReferenceRow } from "./catalog-reference";
import { dashboardParts } from "./dashboard-parts";
import { disclosureParts } from "./disclosure-parts";

function example(id: string, title: string): ReferenceExample {
  return { id, title };
}

const form = example("FormField", "라벨과 도움말을 입력에 연결");

function note(description: string, usage: ReferenceExample, type?: string, initial?: string): ApiNote {
  return { description, example: usage, type, default: initial };
}

const buttonLink = example("button-link", "링크 버튼");
const buttonPrefetch = example("button-prefetch", "내부 링크 프리패치");
const buttonForm = example("form", "폼 버튼");
const checkbox = example("usage", "체크박스 기본 사용법");
const dashboard = example("dashboard-example", "목록 선택과 상세 패널 연결");
const workspace = example("workspace-example", "작업 탭과 캔버스 탐색");
const workspaceProperty = example("workspace-property", "속성 패널에서 캔버스 요소 편집");
const descriptionList = example("description-list-example", "항목 값 표시와 인라인 편집");
const ruler = example("ruler-example", "가로와 세로 눈금의 좌표 범위");
const disclosure = example("disclosure-example", "펼치기와 접기");
const input = example("usage", "입력 기본 사용법");
const iconButton = example("button-icon-only", "아이콘 전용 버튼");
const toggleButton = example("ToggleButton", "토글 상태 연결");
const progress = example("usage", "진행값으로 막대 채우기");
const radio = example("usage", "라디오 그룹 기본 사용법");
const select = example("select-example", "항목 선택과 해제");
const switchExample = example("usage", "불리언 상태 전환");

export const standaloneApi: Readonly<Record<string, ApiNotes>> = {
  button: {
    variant: note("solid는 주요 동작, soft는 보조 강조, outline은 경계선, ghost는 투명 배경을 표시합니다.", example("button-variant", "버튼 스타일"), "'solid' | 'soft' | 'outline' | 'ghost'", "solid"),
    size: note("버튼 높이, 글자 크기, 안쪽 여백을 함께 바꿉니다.", example("button-size", "버튼 크기"), "'sm' | 'md' | 'lg'", "md"),
    block: note("텍스트 버튼과 링크 버튼이 부모 너비를 채웁니다. 아이콘 전용 버튼은 원형 크기를 유지합니다.", example("button-full-width", "전체 너비"), "boolean", "false"),
    disabled: note("버튼 실행과 Tab 진입을 막습니다.", example("button-disabled", "비활성 버튼"), "boolean", "false"),
    loading: note("버튼 너비를 유지하면서 가운데 진행 표시를 띄우고 실행을 막습니다.", example("button-loading", "로딩 상태"), "boolean", "false"),
    type: note("submit은 폼을 제출하고 reset은 초기화합니다.", buttonForm, "'button' | 'submit' | 'reset'", "button"),
    form: note("폼 밖의 버튼을 폼 요소의 id와 연결합니다.", buttonForm, "string"),
    label: note("아이콘 전용 버튼의 동작 이름을 지정합니다. 기본 슬롯에 텍스트를 넣으면 해당 텍스트를 이름으로 사용할 수 있습니다.", iconButton, "string"),
    "icon / trailing-icon": note("텍스트 앞과 뒤에 배치할 Vue 아이콘 컴포넌트를 전달합니다. 한쪽에만 아이콘을 전달하고 본문을 비우면 원형 버튼으로 표시합니다.", iconButton, "Component"),
    to: note("Nuxt 내부 경로 문자열이나 라우트 객체를 전달합니다. href보다 우선합니다.", buttonLink, "RouteLocationRaw"),
    href: note("일반 URL이나 파일 경로로 이동합니다. Nuxt 모듈 없이도 문자열 링크로 동작합니다.", buttonLink, "string"),
    "target / rel": note("_blank로 새 탭에서 열고 rel로 noopener 등의 링크 관계를 지정합니다.", buttonLink),
    "external / download": note("external은 NuxtLink에서 외부 이동을 강제합니다. download에는 파일명이나 boolean을 전달합니다.", buttonLink),
    "prefetch / no-prefetch": note("개별 링크의 프리패치를 제어합니다. 두 속성을 생략하면 Nuxt 설정을 따릅니다.", buttonPrefetch),
    "prefetch-on": note("visibility, interaction 또는 트리거별 사용 여부를 지정합니다.", buttonPrefetch),
    "#default": note("텍스트 라벨을 넣습니다.", example("button-example", "버튼 기본 사용법")),
    "#leading / #trailing": note("라벨 앞이나 뒤에 아이콘을 배치합니다. 한쪽 슬롯만 채우고 본문을 비우면 원형 버튼으로 표시합니다.", example("button-leading-icon", "아이콘 위치")),
    "#loading": "로딩 중 가운데 표시할 진행 표시를 직접 지정합니다.",
    "@click": note("실행 가능한 버튼을 누르면 MouseEvent를 받습니다.", example("button-example", "버튼 기본 사용법")),
  },
  "toggle-button": {
    "v-model": note("켜짐과 꺼짐을 불리언으로 연결합니다. 현재 값은 aria-pressed에도 반영됩니다.", toggleButton, "boolean"),
    label: note("버튼의 접근성 이름을 지정합니다. 같은 동작을 켜고 끌 때 이름을 유지합니다.", toggleButton, "string"),
    "icon / trailing-icon": note("토글의 텍스트 앞이나 뒤에 아이콘을 표시합니다. v-model 값에 따라 다른 아이콘을 전달할 수 있습니다. 한쪽에만 아이콘을 전달하고 본문을 비우면 원형 버튼으로 표시합니다.", example("button-toggle-icon", "토글 상태에 따라 아이콘 변경"), "Component"),
    readonly: note("현재 값을 표시하고 전환 동작을 막습니다.", toggleButton, "boolean"),
    disabled: note("토글과 키보드 포커스를 비활성화합니다.", toggleButton, "boolean"),
  },
  checkbox: {
    "v-model": note("선택은 true, 해제는 false, 일부 선택은 indeterminate로 표현합니다.", example("checkbox-select-all", "전체 선택"), "boolean | 'indeterminate'"),
    "label / description": note("label로 입력 이름을 지정하고 description으로 선택 조건을 보충합니다.", checkbox),
    icon: note("체크 표시와 라벨 사이에 아이콘을 표시합니다.", example("checkbox-icon", "체크박스 라벨 아이콘"), "Component"),
    readonly: note("포커스를 유지하며 클릭과 Space를 통한 값 변경을 막습니다.", example("checkbox-readonly", "읽기 전용"), "boolean", "false"),
    disabled: note("체크 동작과 Tab 진입을 막습니다.", example("checkbox-disabled", "비활성"), "boolean", "false"),
    "#indicator": note("선택되거나 일부 선택됐을 때 기본 체크 표시를 교체합니다.", example("checkbox-indicator", "체크 표시 바꾸기")),
    "name / value": note("폼 제출에 사용할 필드명과 선택값을 지정합니다.", example("checkbox-form", "폼 제출")),
  },
  dashboard: {
    variant: note("inset은 본문이 문서와 함께 스크롤될 때도 둥근 프레임을 화면에 고정합니다. 상단에 별도 탐색 영역이 있으면 --ui-dashboard-frame-top으로 프레임의 시작 위치를 맞춥니다. flush는 가장자리까지 채웁니다.", dashboard),
    "#sidebar": note("화면 탐색을 담당하는 DashboardSidebar를 배치합니다.", dashboard),
    "collapsible-sidebar": note("바깥 사이드바에 접기 버튼을 표시합니다. 접으면 아이콘, 대표 미디어 또는 짧은 이름을 보여줍니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바"), "boolean", "false"),
    "v-model:sidebar-collapsed": note("바깥 사이드바의 접힘 상태를 연결합니다. 좁은 화면에서는 메뉴 버튼으로 탐색을 엽니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바"), "boolean", "false"),
    "#default": note("DashboardPanel을 배치해 주요 화면을 구성합니다.", dashboard),
    "#aside": note("목록과 나란히 선택된 항목의 상세 정보를 표시합니다.", example("dashboard-aside", "목록과 상세 패널")),
    "Panel scroll-label": { ...note("본문에 접근성 이름을 지정하고 본문만 세로로 스크롤합니다. 패널 높이는 Dashboard에서 따르며 --ui-dashboard-panel-height로 지정할 수 있습니다.", dashboard), owner: "DashboardPanel", label: "scroll-label" },
    "Panel #sidebar": { ...note("헤더 아래, 본문의 시작 쪽에 페이지 전용 탐색을 둡니다. 패널 너비가 좁아지면 메뉴가 본문 위로 이동합니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바")), owner: "DashboardPanel", label: "#sidebar" },
    "Panel #header / #toolbar / #footer": { ...note("상단 제목, 본문 조작, 하단 동작을 패널 내부의 독립된 영역에 넣습니다.", example("dashboard-panel-slots", "패널의 헤더와 툴바")), owner: "DashboardPanel", label: "#header / #toolbar / #footer" },
    "Panel floating-footer": { ...note("하단 동작을 내용 너비에 맞는 반투명 표면에 배치합니다.", example("dashboard-panel-slots", "패널의 헤더와 툴바")), owner: "DashboardPanel", label: "floating-footer" },
    "NavItem label / description": { ...note("항목의 이름과 보조 설명을 지정합니다. 이름은 접힌 상태에서도 접근성 이름으로 사용합니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바")), owner: "DashboardNavItem", label: "label / description" },
    "NavItem short-label": { ...note("대표 미디어가 없을 때 사용할 짧은 이름입니다. 생략하면 이름의 첫 두 글자를 사용합니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바")), owner: "DashboardNavItem", label: "short-label" },
    "NavItem #media": { ...note("아이콘 자리에 프로필 이미지나 대표 표시를 배치합니다.", example("dashboard-navigation", "바깥 탐색과 패널 사이드바")), owner: "DashboardNavItem", label: "#media" },
  },
  workspace: {
    label: note("키보드로 포커스할 수 있는 작업 영역의 이름입니다.", workspaceProperty),
    "tools-label": note("도구 레일을 접근성 그룹으로 묶고 이름을 지정합니다.", workspace),
    "inspector-label": note("속성 패널의 접근성 이름입니다.", workspaceProperty),
    "floating-controls": "도구와 하단 상태를 가장자리에서 띄운 반투명 표면으로 표시합니다.",
    "#header": note("프로젝트 이름, 모드, 패널 열기 같은 작업 전체의 동작을 넣습니다.", workspace),
    "#tools": note("작업에 쓰는 도구를 배치합니다. 좁은 화면에서는 가로로 배치합니다.", workspace),
    "#default": note("독립적으로 스크롤하는 작업 영역입니다. 캔버스의 데이터와 조작은 사용하는 화면에서 연결합니다.", workspaceProperty),
    "#inspector": note("선택한 객체의 속성이나 입력을 표시합니다. 좁은 화면에서는 작업 영역 아래에 배치합니다.", workspaceProperty),
    "#status": note("StatusBar를 넣어 현재 값과 보기 조작을 하단에 배치합니다.", workspace),
    "Header title": { ...note("현재 작업의 제목을 표시합니다.", workspaceProperty), owner: "WorkspaceHeader", label: "title" },
    "Header #leading": { ...note("제목 옆에 현재 상태나 보조 정보를 배치합니다.", workspaceProperty), owner: "WorkspaceHeader", label: "#leading" },
    "Header #trailing": { ...note("실행 취소나 내보내기처럼 문서 전체에 적용되는 명령을 배치합니다.", workspaceProperty), owner: "WorkspaceHeader", label: "#trailing" },
    "ToolRail label": { ...note("도구 레일의 접근성 이름입니다.", workspaceProperty), owner: "WorkspaceToolRail", label: "label" },
    "ToolRail items": { ...note("ToolbarItem의 value 목록을 순서대로 전달합니다. 레일의 배치 방향에 맞춰 방향키로 항목을 이동합니다.", workspaceProperty), owner: "WorkspaceToolRail", label: "items" },
    "ToolRail actions": { ...note("ToolbarItem의 value를 키로 명령을 연결합니다.", workspaceProperty), owner: "WorkspaceToolRail", label: "actions" },
    "Stage label": { ...note("별도로 포커스할 수 있는 스크롤 영역 이름을 지정합니다.", workspaceProperty), owner: "WorkspaceStage", label: "label" },
    "Stage #toolbar": { ...note("본문을 스크롤하는 동안 상단에 조작부를 유지합니다.", workspaceProperty), owner: "WorkspaceStage", label: "#toolbar" },
    "Stage #default": { ...note("캔버스나 탭으로 구성한 작업 화면을 배치합니다.", workspaceProperty), owner: "WorkspaceStage", label: "#default" },
    "Inspector title": { ...note("속성 패널의 제목과 본문 스크롤 영역의 이름으로 사용합니다.", workspaceProperty), owner: "WorkspaceInspector", label: "title" },
    "Inspector #header": { ...note("제목 아래에 선택한 대상 이름 같은 보조 정보를 표시합니다.", workspaceProperty), owner: "WorkspaceInspector", label: "#header" },
    "Inspector #default": { ...note("패널의 속성 본문을 독립적으로 스크롤합니다.", workspaceProperty), owner: "WorkspaceInspector", label: "#default" },
    "InspectorSection title": { ...note("관련 속성을 제목과 함께 묶습니다. 같은 속성 묶음을 좁은 화면의 Sheet에서도 사용할 수 있습니다.", workspaceProperty), owner: "WorkspaceInspectorSection", label: "title" },
  },
  "status-bar": {
    "#leading": note("현재 문서 정보나 진행 상태 등 먼저 읽는 항목을 배치합니다.", example("StatusBarText", "값과 상태 표시")),
    "#trailing": note("배율 조절처럼 보기와 관련된 조작이나 보조 항목을 배치합니다.", example("status-bar-zoom", "값과 조작 버튼 묶기")),
    text: { ...note("화면에 보여주는 값입니다. label로 보조 기술에 값의 문맥을 전달할 수 있습니다.", example("StatusBarText", "값과 상태 표시")), owner: "StatusBarText" },
    action: { ...note("명령을 연결하면 실행 가능 여부와 처리 상태가 버튼에 반영됩니다.", example("StatusBarButton", "명령 버튼과 팝오버 트리거")), owner: "StatusBarButton" },
    "@click": { ...note("버튼을 누르면 MouseEvent를 받습니다.", example("StatusBarButton", "명령 버튼과 팝오버 트리거")), owner: "StatusBarButton" },
    "v-model": { ...note("불리언 값으로 눌림 상태를 연결합니다.", example("StatusBarToggle", "토글 상태 연결")), owner: "StatusBarToggle" },
    value: { ...note("현재 진행량입니다. null이면 미확정 상태로 표시합니다.", example("StatusBarProgress", "진행 상태 표시")), owner: "StatusBarProgress" },
    max: { ...note("전체 항목 수처럼 완료 기준이 되는 값을 지정합니다.", example("StatusBarProgress", "진행 상태 표시")), owner: "StatusBarProgress" },
  },
  "description-list": {
    items: note("id, label, value로 항목과 값을 연결합니다. controlId는 입력의 id와 일치시킵니다.", descriptionList),
    density: note("편집기 속성 창처럼 공간이 좁으면 compact로 행의 높이를 낮춥니다.", descriptionList),
    "empty-value": note("값이 null 또는 undefined일 때 기본 슬롯이 표시할 문구입니다.", descriptionList),
    "#value": note("item을 받아 상태 배지, 값 또는 입력을 배치합니다.", descriptionList),
  },
  ruler: {
    start: note("눈금이 시작하는 좌표입니다.", ruler),
    end: note("눈금의 마지막 좌표입니다. 용지 또는 작업 영역과 눈금자의 길이를 맞춥니다.", ruler),
    step: note("눈금 사이의 좌표 간격입니다.", ruler),
    "major-every": note("몇 번째 눈금마다 긴 선과 라벨을 표시할지 정합니다.", ruler),
    orientation: note("가로 또는 세로 방향으로 눈금을 배치합니다.", ruler),
    label: note("축과 단위를 설명하는 접근성 이름입니다.", ruler),
    "format-label": note("주 눈금 값의 표시 형식을 정합니다. 예를 들어 value에 mm를 붙여 표시할 수 있습니다. 좌표 범위와 간격은 start, end, step으로 지정합니다.", ruler),
  },
  disclosure: {
    "v-model": { type: "boolean", description: "true일 때 내용을 표시합니다. 열림 상태를 다른 동작과 공유할 수 있습니다." },
    disabled: note("트리거로 내용을 펼치거나 접는 동작을 막습니다.", example("disclosure-disabled", "비활성 트리거"), "boolean", "false"),
    "Trigger icon": { ...note("트리거의 라벨 앞에 아이콘을 표시합니다.", example("DisclosureTrigger", "트리거 모양과 아이콘 지정"), "Component"), owner: "DisclosureTrigger", label: "icon" },
    "Content divided": { ...note("본문 윗부분에 경계선을 표시합니다.", example("DisclosureContent", "본문의 첫 렌더링과 구분선"), "boolean", "false"), owner: "DisclosureContent", label: "divided" },
    "Content lazy-mount": { ...note("본문을 처음 펼칠 때 렌더링합니다. 이후에는 접혀도 본문과 내부 상태를 유지해 닫힘 전환과 다시 열기를 지원합니다.", example("DisclosureContent", "본문의 첫 렌더링과 구분선"), "boolean", "false"), owner: "DisclosureContent", label: "lazy-mount" },
    "#default": note("DisclosureTrigger와 DisclosureContent를 연결합니다.", disclosure),
  },
  form: {
    "@submit": note("FormSubmitEvent의 values에서 필드 이름으로 제출값을 읽습니다. 중첩 경로는 객체와 배열로 조립되며, schema가 있으면 검증하고 변환한 값이 전달됩니다.", example("form-submit", "기본 제출"), "FormSubmitEvent"),
    schema: note("필드 값을 검증하고 지원하는 스키마 변환을 제출 데이터에 적용합니다.", example("form-schema", "스키마 검사와 제출")),
    "Field name": { ...note("제출 객체에서 사용할 필드 키입니다. 같은 필드 안에 라벨과 입력을 배치합니다.", form, "string"), owner: "FormField", label: "name" },
    "Field required": { ...note("라벨에 필수 표시를 추가합니다. PIN은 모든 자리, 다중 선택은 한 개 이상의 값이 필요합니다.", example("composite-fields", "복합 입력 검증과 제출"), "boolean"), owner: "FormField", label: "required" },
    "Field form": { owner: "FormField", label: "form", type: "string", description: "입력을 연결할 폼의 id입니다." },
    "Field #label / #description / #message": { owner: "FormField", label: "#label / #description / #message", group: "슬롯", description: "필드가 접근성 연결을 관리하며 슬롯은 라벨, 설명, 검증 메시지의 내용을 받습니다." },
    "Field readonly": { owner: "FormField", label: "readonly", type: "boolean", description: "지정하면 하위 입력이 읽기 전용 상태를 상속합니다. FormFieldGroup에도 적용할 수 있습니다." },
    "Field disabled": { owner: "FormField", label: "disabled", type: "boolean", description: "하위 입력을 비활성화합니다. FormFieldGroup에도 적용할 수 있습니다." },
    "Field Group v-model": { ...note("서로 관련된 입력의 값을 하나의 객체로 관리합니다. 기본 슬롯의 field(key)로 이름과 모델 바인딩을 함께 연결할 수 있습니다.", example("FormFieldGroup", "여러 입력을 객체 값으로 묶기")), owner: "FormFieldGroup", label: "v-model" },
    "Control get-value / reset": { ...note("get-value로 현재 입력 모델을 읽고 reset에서 처음 값으로 되돌립니다. 기본 슬롯에는 부모 필드에서 상속한 입력 상태를 전달합니다.", example("FormControl", "사용자 정의 입력을 폼에 연결")), owner: "FormControl", label: "get-value / reset" },
    useFormControl: { group: "컴포저블", description: "복합 위젯의 제어 요소, 포커스 대상, 제출 요소를 FormField에 등록합니다. 결과의 controlProps와 flags를 해당 요소에 연결합니다." },
    "#default": note("필드, 오류 요약, 제출과 초기화 버튼을 한 폼으로 조합합니다.", example("form-actions", "제출과 초기화 버튼 배치")),
  },
  input: {
    label: note("입력창의 접근성 이름을 지정합니다. FormField로 감싸면 필드 라벨을 연결할 수 있습니다.", input, "string"),
    variant: note("outline은 테두리를 표시하고 soft는 배경으로 입력 영역을 구분합니다.", example("input-example", "텍스트 입력"), "'outline' | 'soft'", "outline"),
    size: note("글자 크기와 입력 영역의 최소 높이를 조절합니다.", example("input-example", "텍스트 입력"), "'sm' | 'md' | 'lg'", "md"),
    "v-model": note("입력 중 텍스트와 바깥 모델을 연결합니다.", input),
    placeholder: note("빈 입력창에 입력할 내용이나 형식의 예를 표시합니다.", example("input-leading", "입력 앞뒤에 고정 텍스트 표시"), "string"),
    icon: note("입력 앞에 아이콘을 표시합니다. 사용자 정의 내용은 leading 슬롯에 넣습니다.", example("input-long", "긴 입력에서 아이콘과 지우기 버튼 배치"), "Component"),
    multiline: note("여러 줄 입력으로 표시합니다.", example("input-multiline", "여러 줄 입력"), "boolean", "false"),
    rows: note("여러 줄 입력의 초기 표시 줄 수입니다.", example("input-multiline", "여러 줄 입력"), "number"),
    clearable: note("편집할 수 있는 값이 있을 때 지우기 버튼을 표시합니다.", example("input-long", "긴 입력에서 아이콘과 지우기 버튼 배치"), "boolean", "false"),
    readonly: note("값을 읽거나 복사할 수 있고 입력은 잠깁니다.", example("input-readonly", "읽기 전용"), "boolean", "false"),
    disabled: note("입력과 키보드 포커스를 비활성화합니다.", example("input-states", "입력 상태"), "boolean", "false"),
    "#leading": note("입력 앞에 아이콘 또는 접두사를 배치합니다.", example("input-leading", "입력 앞뒤에 고정 텍스트 표시")),
    "#trailing": note("입력 뒤에 접미사나 보조 콘텐츠를 배치합니다.", example("input-leading", "입력 앞뒤에 고정 텍스트 표시")),
  },
  progress: {
    value: note("현재 진행량을 숫자로 전달합니다. null이면 완료 비율이 정해지지 않은 상태를 표시합니다.", example("progress-indeterminate", "미확정 진행률"), "number | null"),
    max: note("value가 도달할 완료 값을 지정합니다.", example("progress-max", "완료 기준값"), "number"),
    label: note("어떤 작업의 진행 상태인지 보조 기술에 알립니다.", progress, "string"),
    "#value": note("현재 진행값을 받아 단위와 문맥을 함께 표시합니다.", example("progress-value", "값 표시")),
  },
  "radio-group": {
    options: note("각 선택지의 value와 label을 전달합니다. description, icon과 disabled는 선택 사항입니다.", example("radio-example", "한 항목 선택"), "readonly RadioGroupOption[]"),
    "options[].icon": note("각 선택지의 라벨 앞에 표시할 Vue 아이콘 컴포넌트입니다.", example("radio-icons", "라디오 옵션 아이콘"), "Component"),
    "v-model": note("선택된 항목의 value를 읽고 변경합니다.", radio, "string"),
    orientation: note("항목의 배치 방향과 그룹 내부의 방향키 탐색을 지정합니다.", example("radio-horizontal", "가로 배치")),
    readonly: note("선택값을 유지하며 읽고 탐색할 수 있습니다.", example("radio-readonly", "읽기 전용"), "boolean", "false"),
    disabled: note("그룹의 모든 선택지를 비활성화합니다.", example("radio-example", "한 항목 선택"), "boolean", "false"),
    name: note("폼으로 보낼 선택값의 필드 이름입니다.", example("radio-form", "폼에 연결"), "string"),
  },
  select: {
    options: note("value와 label로 선택지를 구성합니다. disabled로 지정한 항목은 선택할 수 없습니다.", select, "readonly SelectOption[]"),
    "options[].icon": note("목록 항목과 선택값의 이름 앞에 표시할 Vue 아이콘 컴포넌트입니다.", example("select-icons", "선택지와 선택값의 아이콘"), "Component"),
    "v-model": note("현재 value를 받습니다. 지우면 null로 돌아갑니다.", select, "string | null"),
    placeholder: note("아직 항목을 선택하지 않았을 때 표시할 문구입니다.", select, "string", "선택"),
    "v-model:open": { type: "boolean", description: "선택 목록의 열림 상태를 연결합니다." },
    clearable: note("값이 있는 편집 가능한 Select에 지우기 버튼을 표시합니다.", select, "boolean", "false"),
    readonly: note("현재 선택을 확인할 수 있고 팝업은 닫힌 상태를 유지합니다.", example("select-readonly", "읽기 전용 선택값"), "boolean", "false"),
    disabled: note("트리거를 비활성화합니다. 선택지가 빈 배열인 경우에도 비활성화됩니다.", select, "boolean", "false"),
    variant: note("선택 버튼의 배경과 테두리 스타일입니다.", example("select-trigger-variant", "선택 버튼 스타일")),
    "content-width": note("목록의 너비를 내용 또는 선택 버튼에 맞춥니다.", example("select-content-width", "목록 너비")),
    portal: note("true를 전달하면 기본 포털에 배치합니다. 선택자나 요소를 전달하면 그 대상으로 포털을 설정합니다.", example("select-portal", "포털에 선택 목록 배치")),
    "#value": note("value와 option을 받아 현재 선택을 표시할 콘텐츠를 지정합니다.", example("select-value", "선택값 직접 표시")),
    "#option-leading": note("option을 받아 목록 항목 이름 앞에 표시할 장식을 지정합니다.", example("select-item-marker", "옵션 앞 상태 표시")),
  },
  spinner: {
    variant: note("spoke, wave, arc 중 표시 형태를 고릅니다.", example("spinner-wave", "파형 스피너"), "'spoke' | 'wave' | 'arc'", "spoke"),
    label: note("작업 설명을 지정하면 상태로 노출됩니다. 텍스트 옆 장식으로 사용하는 경우 생략할 수 있습니다.", example("spinner-status", "접근성 상태 이름"), "string"),
  },
  switch: {
    "v-model": note("켜짐과 꺼짐을 true와 false로 연결합니다.", switchExample, "boolean"),
    "default-value": note("v-model을 생략한 스위치의 최초 켜짐 상태입니다.", example("switch-default", "초기 상태"), "boolean", "false"),
    readonly: note("현재 상태를 읽을 수 있고 클릭과 Space로 전환되지 않습니다.", example("switch-readonly", "읽기 전용"), "boolean", "false"),
    disabled: note("조작과 Tab 포커스를 비활성화합니다.", example("switch-disabled", "비활성"), "boolean", "false"),
    size: note("트랙과 손잡이 크기를 함께 변경합니다.", example("switch-size", "스위치 크기"), "'sm' | 'md' | 'lg'", "md"),
    variant: note("outline은 테두리와 손잡이 색으로 상태를 구분합니다. card는 라벨과 설명까지 하나의 카드로 묶습니다.", switchExample, "'plain' | 'outline' | 'card'", "plain"),
    icon: note("스위치 라벨 앞에 아이콘을 표시합니다.", example("switch-icon", "스위치 라벨 아이콘"), "Component"),
    "#thumb": note("checked를 읽어 손잡이 안의 표시를 바꿉니다.", example("switch-thumb", "손잡이에 상태 표시")),
  },
};

const partDescriptions: Readonly<Record<string, string>> = {
  ...dashboardParts, ...disclosureParts,
  StatusBarText: "짧은 읽기 전용 값, 아이콘, 상태 색상을 표시합니다.",
  StatusBarButton: "명령을 실행하거나 팝오버 같은 오버레이를 엽니다.",
  StatusBarToggle: "불리언 상태를 표시하고 전환합니다.",
  StatusBarProgress: "짧은 라벨과 함께 확정 또는 미확정 진행률을 표시합니다.",
  WorkspaceHeader: "작업 제목, 상태, 문서에 적용되는 명령을 배치합니다.",
  WorkspaceToolRail: "작업 도구를 화면 폭에 맞는 방향으로 배치합니다.",
  WorkspaceStage: "고정된 상단 조작부와 스크롤할 수 있는 작업 영역을 제공합니다.",
  WorkspaceInspector: "제목 아래에서 속성 본문을 독립적으로 스크롤합니다.",
  WorkspaceInspectorSection: "관련 속성을 하나의 제목 아래 묶습니다.",
  FormField: "입력을 필드 이름, 라벨, 도움말, 검증 상태에 연결합니다.",
  FormFieldGroup: "관련 입력을 하나의 필드셋으로 묶고 모델 객체의 각 키를 개별 입력에 연결합니다.",
  FormSubmit: "폼을 제출합니다. 제출을 처리하는 동안 진행 표시를 제공하고 중복 제출을 막습니다.",
  FormReset: "입력값과 검증 상태를 폼의 초기 상태로 되돌립니다.",
  FormSummary: "폼 전체의 검증 오류나 서버에서 받은 제출 실패를 요약합니다.",
  FormSelector: "폼 전체에서 선택한 상태를 구독합니다. 수정된 필드가 있는지 표시할 때 사용할 수 있습니다.",
  FormFieldSelector: "지정한 이름의 필드에서 필요한 상태만 구독합니다. 필드 방문 상태 등을 표시할 때 사용할 수 있습니다.",
  FormControl: "별도 래퍼 없이 input 또는 textarea에 필드 이름, 라벨 연결, 입력 상태를 적용합니다.",
};

export function standaloneReference(slug: string, names: readonly string[]) {
  const notes = standaloneApi[slug];
  if (!notes) return;
  const parts = names.map((name): ReferenceRow => {
    const description = partDescriptions[name] ?? describeCatalogPart(name);
    if (!description) throw new Error(`Missing reference description for ${slug} / ${name}`);
    return {
      name,
      description,
      example: slug === "dashboard" ? dashboard : slug === "workspace" ? workspaceProperty : example(name, name),
    };
  });
  const stateNotes = stateApiNotes(slug);
  const apiNotes = { ...notes };
  for (const [name, value] of Object.entries(stateNotes)) apiNotes[name] ??= value;
  const api = Object.entries(apiNotes)
    .map(([name, value]): ReferenceRow => {
      const stateNote = stateNotes[name];
      return { name, ...(typeof stateNote === "object" ? stateNote : {}), ...(typeof value === "string" ? { description: value } : value) };
    });
  return { parts, api };
}
