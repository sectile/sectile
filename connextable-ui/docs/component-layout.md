# 컴포넌트 공통 스타일

- 기본 표면에는 `--ui-color-surface` (`#F9FAFB`)를 사용한다. 미선택 항목의 호버와 누름에는 `--ui-color-surface-hover`, `--ui-color-surface-active`를 쓴다. 선택 배경과 반경은 호버와 누름 중에도 유지한다. 키보드 포커스는 윤곽으로 표시한다. 같은 배경과 반경은 표면을 그리는 요소에서 함께 지정한다.
- 컨트롤의 인라인 SVG 아이콘은 컴포넌트가 정한 크기를 사용한다. 아이콘을 바꿀 때는 SVG를 렌더링하는 컴포넌트를 전달한다. TagsInput 칩의 상태, 지우기, 이동 아이콘은 칩 글자 크기를 기준으로 맞춘다.
- Select, Combobox, TreeSelect, CascadeSelect, CascadeList, Listbox는 같은 행 스타일을 쓴다. 확정값은 오른쪽 체크로 표시한다. TreeSelect의 펼침 상태는 가지의 화살표 방향으로 표시한다. 행 배경은 미선택 항목의 호버, 누름, 키보드 강조에 사용한다.
- 프레임은 테두리와 안쪽 여백을 한 곳에서 정의한다. `--ui-inset-distance`는 테두리와 여백의 합이다. 정사각형 액션은 `--ui-inset-size`를 양 축에 쓰고, 모서리 반경은 `--ui-inset-radius`를 사용한다. 이 반경은 프레임 반경에서 `--ui-inset-distance`를 뺀 값이다. 중첩된 프레임과 선택 목록에도 같은 관계를 적용한다.
- 내용이 바뀌는 컨트롤은 부모가 제공하는 너비를 기준으로 배치한다. 편집 전후와 단계 이동 전후에 상자의 치수를 비교한다. 짧은 값, 긴 값, 좁은 화면에서도 확인한다.
- 같은 역할의 인터랙션은 효과, 시간, 이징을 공유한다. Disclosure, Accordion, TreeView, CheckboxTree, TreeSelect의 펼침과 접힘에는 같은 높이 전환 스타일과 모션 토큰을 쓴다. 애니메이션 도중 반대 방향으로 조작했을 때 현재 높이에서 이어지는지 확인한다. 닫히는 콘텐츠는 즉시 키보드와 접근성 탐색에서 빠지며, 모션 줄이기 설정에서는 상태를 즉시 반영한다.
- Dialog는 오른쪽 위에 기본 닫기 버튼을 두고 본문을 별도로 스크롤한다. Dialog와 AlertDialog 모두 `#actions`는 오른쪽 아래, `#footer-leading`은 왼쪽 아래에 둔다. AlertDialog의 취소와 확인은 `#actions`에서 함께 제공한다.
- 브라우저에서 프레임과 안쪽 요소의 경계 상자를 비교한다. Slider는 양 끝에서 손잡이의 세 인접 변, TagsInput은 이동과 제거 버튼 양쪽, 메뉴는 입력과 패널의 위치 및 패널과 첫 행의 모서리를 확인한다.

입력의 읽기 전용과 비활성 규칙과 펼침 초기 상태는 [입력 상태와 화면 전환](./input-states-and-motion.md)을 따른다.

## 커스텀 컴포넌트의 공용 스타일

`defineStyleRecipe`로 템플릿 슬롯을 `button`, `field`, `selection-panel`, `choice-row`, `overlay-surface`의 공개 역할과 슬롯에 연결한다. 역할이 제공하는 속성을 실제 DOM 요소에 `v-bind`하고 `@connextable/ui/styles.css`를 로드하면 기본 컴포넌트와 같은 규칙이 적용된다. `defineComponentContract`의 `style` 기능으로 선언한 슬롯에 필요한 레시피를 타입 검사한다. 고유 레이아웃에는 로컬 슬롯을 사용하고 `styleTokens`에서 역할에 맞는 값을 선택한다.

버튼 루트는 `disabled`, `readonly`, `pending`, `selected`를, 필드 루트는 `disabled`, `readonly`, `invalid`, `open`을, 선택 행 루트는 `disabled`, `readonly`, `selected`, `highlighted`를 받는다. 상태를 결정하는 컴포넌트가 같은 값으로 레시피, 네이티브 속성, ARIA 속성을 연결한다. 오버레이의 표시 여부와 포커스는 오버레이 동작이 관리한다.

라이브러리의 호버와 누름 스타일은 `:not(:--ui-feedback-suppressed)`로 선택, 비활성, 읽기 전용, 처리 중 상태를 공통으로 처리한다. 빌드는 이 선택자를 네이티브 속성과 Sectile의 상태를 포함하는 표준 CSS로 변환한다. 새 컨트롤에서는 선택과 호버, 선택과 키보드 포커스, 선택과 비활성이 겹치는 경우를 확인한다.

앱 전체에 박스 모델, 폼 글꼴 상속, 문서 여백과 네이티브 비활성 커서를 적용하려면 `@connextable/ui/base.css`를 추가한다. 컴포넌트 스타일은 자체 컨트롤의 네이티브 기본값을 정규화한다. 포인터 전용 호버는 `@media (hover: hover)` 안에서 선언하고 키보드 포커스는 별도로 지정한다.

앱의 스타일 검사에는 설치된 패키지의 `@connextable/ui/style-check`를 사용한다. Vue SFC와 CSS 경로를 검사 입력에 포함하고, 문제가 발견되면 보고된 파일과 행에서 역할의 변형이나 로컬 슬롯으로 옮긴다. 실제 상태나 포털에 따른 색과 크기는 해당 DOM에서 확인한다.

`defineTheme`와 `ThemeProvider`로 색과 밀도를 범위별로 설정한다. 포털도 가까운 테마 범위의 유효 설정을 사용한다. 열린 오버레이의 위치와 크기는 공용 모션이 처리하며, 직접 조합한 표면은 `OverlayMotionSurface`를 사용한다.

## 값 지우기

`clearable`을 켜면 확정값이 있는 편집 가능한 컨트롤에 X 버튼을 표시한다. `clear-label`로 접근성 이름을 지정할 수 있다. Combobox와 TreeSelect는 선택값과 검색어를 함께 지운다. 버튼을 누르면 컨트롤의 평소 모델 갱신 경로를 거쳐 다음 빈 값으로 돌아간다.

| 빈 값 | 컴포넌트 |
| --- | --- |
| `null` | Select, Combobox, CascadeSelect, CascadeList, NumberField, QuantityField, 날짜와 시간 필드와 피커, Calendar, RangeCalendar |
| `[]` | TreeSelect, 다중 Listbox, CheckboxGroup, CheckboxTree, ToggleGroup, TagsInput, FileInput |
| `""` | Input, Editable, PinInput, 단일 Listbox, RadioGroup, Rating |

피커의 X는 여는 버튼 옆에 배치한다. Listbox와 같은 조합형 그룹은 항목과 별도의 버튼을 배치한다. 기본 배치가 없는 사용자 정의 트리거에는 `UIFieldClear`를 조합할 수 있다. FileInput은 기본으로 제거 버튼을 표시하며 `:clearable="false"`로 숨길 수 있다. 화면에서 관리하는 필터 전체를 해제할 때는 `UIButton`에 해당 동작을 연결한다.

Checkbox와 Switch는 컨트롤 자체로 해제한다. Slider, SpinButton, ColorPicker의 모델은 항상 값을 가진다. Transfer의 할당 결과는 목록 간 이동 버튼으로 변경한다.
