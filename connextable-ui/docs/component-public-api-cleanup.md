# 공개 컴포넌트 정리 작업표

공개 컴포넌트는 서비스에서 배치, 콘텐츠, 상호작용을 바꿔야 하는 지점을 제공한다. Connextable UI는 기본 구조와 스타일, 접근성, 상호작용 연결을 책임진다. 서비스는 데이터, 레이블, 저장, 업무 동작을 제공한다. 기존 공개 이름을 제거하는 변경도 허용한다.

Sectile 최신 릴리스와 이전 작업은 `bfebd18`까지 별도 커밋으로 검증했다. 이 문서는 그다음 공개 API 정리에 착수하기 전에 작성했다. 각 단위는 구현과 사용하는 예제, 공개 선언과 구성 참조를 함께 변경한다.

## 공개 API 후속 정리

### 설정을 직접 받는 컴포넌트 API

- [x] 날짜, 시간, 달력은 경계와 선택 제한을 직접 받는다. 내부 날짜와 시간 정책은 Sectile에 연결할 때 구성한다.
- [x] 입력, 검색, 메뉴, 탐색, 이동 컴포넌트는 제한과 콜백을 직접 받는다.
- [x] 파일 선택과 수량 입력의 설정을 직접 받는다. 목록 데이터와 단위 등록부는 해당 데이터 구조를 사용한다.
- [x] 가상 목록과 그리드의 크기, 열 설정 및 Select의 팝업 위치를 직접 지정한다.
- [x] 달력의 선택 제한, 파일 용량 제한, 가상 그리드의 열 변경 후 이동을 문서 예제에서 확인했다.

### 전역 검토와 스타일 레시피

- [x] 루트 공개 이름 391개와 카탈로그의 컴포넌트 인터페이스 300개를 검사해 prop 이름과 타입의 policy 계열 이름을 정리했다.
- [x] 1단계에서 Button, Badge와 기본 필드의 크기, 톤, 표면, 상태를 레시피로 옮겼다. ToggleButton 등 기본 부품을 조합하는 호출부에서 아이콘 전용, 로딩과 라벨을 확인했다.
- [x] 2단계에서 Checkbox, Switch, RadioGroup과 파일 및 태그 입력의 프레임, 선택 모양과 지우기 버튼 배치를 옮겼다.
- [x] 3단계에서 메뉴와 선택 팝업, 달력, 날짜와 시간 Picker가 필드 표면, 달력 그리드, 시간 열의 레시피를 재사용하게 했다.
- [x] 4단계에서 Dialog, Drawer, Sheet, Dashboard, Disclosure, 차트, 재정렬, 스크롤, 페이지 탐색의 배치와 표시 변형을 적용했다.
- [x] 5단계에서 공개 컴포넌트의 스타일 분기를 다시 찾고, 타입 검사, 전체 빌드, 테스트 62개, 프로덕션 문서 105페이지와 상세 예제 437개를 확인했다.
- [x] npm의 최신 배포 값과 현재 Sectile 직접 의존성 7개의 버전이 일치한다.
- [x] 읽기 전용 단일 달력과 범위 달력은 선택한 날짜와 셀 배경을 유지하고, 이전과 다음 달 및 연월 탐색을 제공한다.
- [x] 읽기 전용 날짜, 월, 연도, 시간 Picker의 기본 배치는 확정된 값만 표시한다. 날짜, 월, 시간 Picker에서 읽기 전용 전환으로 열린 팝업이 닫히는 동작을 브라우저에서 확인했다.

`defineRecipe`는 UI가 관리하는 크기, 표면, 배치와 시각 상태를 슬롯의 클래스 및 속성으로 조합한다. 토큰과 스타일 선언은 CSS에서 관리한다. 제스처 좌표, 행 식별자, 포커스와 선택의 접근성 상태는 해당 동작이 관리한다.

### 날짜 달력과 날짜 범위 달력

- [x] 인라인 달력과 Picker의 시간 열이 같은 높이 규칙을 사용한다.
- [x] 주간 달력에서 상단의 공통 연도와 월 선택기를 쓴 뒤에도 7일 보기와 날짜 선택값을 유지한다.
- [x] `UICalendar`와 `UIRangeCalendar`가 탐색, 그리드와 폼 입력을 직접 조립한다. 날짜 제출 예제는 루트의 `name`을 사용한다.
- [x] 연도와 월 탐색은 기본 예제에서 설명한다. 중복 예제 두 개와 두 달력의 공개 부품 30개를 제거했다.

### 패키지 전체 공개면 점검

기준은 `c58d055`의 루트 선언 516개와 `./nuxt`, `./vite`, `./styles.css` 진입점이다. 문서, 실행되는 예제, 테스트, 자동 임포트, 팩터리 반환값을 대조한다. 기본 구조를 재작성하는 예제는 루트 API로 옮긴다. 서비스가 별도 배치나 제어에 쓰는 부품과 외부 데이터 계약에 필요한 타입은 공개한다.

- [x] 체크박스 그룹, 리스트박스, 토글 그룹, 체크박스 트리의 항목과 그룹 표시를 내부화한다. 리스트박스는 `indicator-icon`으로 선택 표시를 바꾼다.
- [x] 계층 목록과 계층 선택의 열, 항목, 트리거, 경로와 표시 아이콘을 루트에서 조립한다.
- [x] 콤보박스가 기본 입력과 검색 결과를 조립한다. 사용자 입력은 `#editor` 슬롯에 전달하고, 결과 안내는 `empty-label`로 지정한다.
- [x] 탭과 단계 이동의 목록, 전환, 패널, 진행 표시를 루트에 맡긴다. 서비스는 `items`, `#panel`, 단계 이동의 `#next-label`로 콘텐츠를 지정한다.
- [x] 시각 선택의 입력, 팝업, 열과 항목을 내부화한다. 서비스는 정밀도, 허용 시간과 `inline`, `portal`을 선택한다.
- [x] 월과 연도 및 두 범위의 입력, 팝업, 그리드와 탐색을 루트에 맡긴다. 직접 입력은 `editable`로 열고, 팝업은 `portal`로 배치한다.
- [x] Select의 트리거와 목록 부품을 내부화한다. `variant`, `content-width`, `portal`, `#value`, `#option-leading`으로 서비스에서 필요한 표현을 지정한다.
- [x] 아코디언의 제목과 패널 부품을 루트에서 생성한다. 문서 계층의 제목 수준과 실제 패널 콘텐츠는 `heading-level`과 `#panel`로 지정할 수 있다.
- [x] 클립보드 쓰기와 지우기 공통 타입을 내부로 옮긴다. 외부 입력 요소는 `UIFormControl`을 쓰고, 등록 대상이 여러 개인 복합 위젯에는 `useFormControl`을 제공한다. 열림 상태를 직접 받아 장식만 그리던 NavigationMenu Indicator를 공개 목록과 스타일에서 제거한다.
- [x] 입력, 팝업, 탐색, 상태 표시, 날짜와 시간의 기본 배치와 커스텀 배치를 확인했다.
- [x] 헤드리스 동작, 폼, 스크롤, 가상화, 재정렬, 표, 차트의 함수와 타입을 확인했다.
- [x] 루트 공개 이름 95개를 제거했다. 선언은 421개, 런타임 이름은 364개이며 자동 임포트 347개가 공개 런타임과 일치한다. 표와 차트 팩터리의 반환 부품 47개도 확인했다.
- [x] 타입 검사와 전체 빌드, 테스트 60개, 프로덕션 문서 105페이지의 예제와 참조를 검사했다. npm 패키지 설치 후 TypeScript 5.9, 6, 7 및 7 Vue 브리지에서 소비자 타입 검사를 통과했다.

| 공개를 유지한 범위 | 서비스를 위한 사용처 |
| --- | --- |
| Dashboard, Disclosure, 메뉴, Dialog, Drawer, Sheet, Popover, Tooltip, Toast | 화면이 탐색, 트리거, 패널, 초기 포커스, 닫기 동작을 각자의 위치에 조합한다. |
| 날짜 Picker, 범위 입력, 색상 선택 | 팝업의 트리거와 콘텐츠, 각 입력의 외부 연결, 색상 채널과 입력 포맷을 맞춤 구성할 수 있다. |
| 표, 그리드, 트리 그리드, 차트 | 서비스가 제공한 컨트롤러, 열과 셀, 편집, 선택, 축과 레이어에 연결한다. 팩터리 반환값도 확인했다. |
| 재정렬, 스크롤, 가상화, Carousel, Pagination, Timer | 서비스가 항목, 배치, 미리보기, 이동 버튼과 동작을 조합한다. |
| 폼, 파일 업로드, 헤드리스 동작, 포맷과 옵션 타입 | 서비스가 자체 위젯을 등록하고 전송 어댑터와 렌더링 없는 동작을 연결한다. 공개 속성이나 슬롯에 데이터를 넘기는 타입을 유지한다. |
| Nuxt, Vite, 스타일시트 | 프레임워크 통합, 자동 임포트 이름 및 테마 스타일을 앱에서 사용한다. |

### 앞서 정리한 입력

- [x] 수량 환산 정책은 `UIQuantityField`의 `unit`, `unit-system`으로 선택한다. 공개 생성기 별칭을 제거하고 변환과 단위 슬롯을 루트 API로 검증한다.
- [x] `UITagsInput`은 입력창과 태그 삭제 및 정렬을 구성한다. `#tag-icon` 슬롯으로 칩의 아이콘을 받는다.
- [x] `UIEditable`은 바로 편집과 키보드 조작을 구성한다. `invalid-message`, `show-actions`, `#clear`로 검증 메시지, 저장 및 취소 표시, 지우기 버튼을 설정한다.
- [x] Meter와 MeterGroup의 값, 눈금, 범례 부품과 Timer의 시간 단위를 루트에 맡긴다. 형식, 범례, 표시 및 동작 슬롯으로 조합한다.
- [x] Rating 항목과 Carousel 슬라이드 래퍼를 내부화한다. 평가는 `items`와 `icon`으로, 슬라이드 본문은 `#slide`로 구성한다.

## 기본 화면의 내부 부품

| 상태 | 계열과 공개 이름 | 새 사용법과 확인할 동작 |
| --- | --- | --- |
| ☑ | `UIFormLabel`, `UIFormDescription`, `UIFormMessage` | `UIFormField`의 속성과 이름 있는 슬롯. 필드 이름, 설명, 오류의 접근성 연결을 유지한다. |
| ☑ | `UIFileInput{Dropzone,Input,Trigger,Clear}` | `UIFileInput`의 기본 선택, 드롭, 지우기와 파일 표시 슬롯. 같은 파일 다시 선택 및 폼 제출을 확인한다. |
| ☑ | `UITransfer{List,Item,Move}` | `UITransfer`와 `#item`. 두 목록 사이 이동, 비활성 항목과 읽기 전용을 확인한다. |
| ☑ | `UITreeSelect{Field,Disclosure,Input,Content,Item,Group}`, `UITreeView{Item,Disclosure,Group}` | `UITreeSelectField`는 `da8835b`에서 내부화했다. 트리 루트에서 항목 내용과 빈 상태를 받을 수 있게 한다. 검색, 펼침, 선택과 포커스를 유지한다. |
| ☑ | `UISlider{Track,Thumb,Range}`, `UIMultiThumbSlider{Track,Thumb,Range}` | 슬라이더 루트의 값과 손잡이 설정. 손잡이 포커스, 키보드 조작과 값 표시를 확인한다. |
| ☑ | `UISpinButton{Input,Increment,Decrement}`, `UIPinInputInput` | 루트의 레이아웃, 단위, 자리 수 설정. 증감과 인증 코드 입력 흐름을 유지한다. |
| ☑ | `UIQuantityField{Input,UnitSelect,Value}`, `UIRating{Indicator,Clear}`, `UIEditableEditTrigger` | 수량과 단위, 별점 초기화, 클릭으로 바로 편집을 루트에 맡긴다. 명시적 저장과 취소 슬롯은 유지한다. |
| ☑ | `UIColorPicker{Area,AreaSurface,AreaThumb,HueSlider,ChannelInput,CoordinateSlider,Control,Label}` | 기본 색상 영역과 색조는 루트가 그린다. 고급 서식 예제는 필요한 입력과 제목을 직접 배치한다. |
| ☑ | `UIPagination{Item,Next,Previous}` | 일반 페이지 이동은 기본 조합으로 제공한다. `First`와 `Last`를 독립 배치하는 예제를 유지한다. |
| ☑ | `UIDateTimePicker`의 루트 외 20개, `UIDateTimeRangePicker`의 루트 외 24개 | `input-layout`, `precision`, `format`, `portal`, `readonly`, `v-model:open`으로 기본 화면을 구성한다. 단일 및 범위 편집과 사용자 지정 서식을 확인한다. 달력의 별도 조합 API는 계속 제공한다. |

## 사용처를 옮겨야 하는 부품과 중복 이름

| 상태 | 대상 | 새 사용법과 확인할 동작 |
| --- | --- | --- |
| ☑ | `UITabularColumnAction` | 팩터리에서 제공하는 `SortTrigger`가 기본 버튼과 상태별 아이콘을 그린다. 필터 버튼은 `UITabularFilterPopover` 안에서 그린다. |
| ☑ | `UIIconButton` | `UIButton`으로 통합한다. 아이콘을 전달하고 본문을 비워 두면 아이콘 전용 버튼으로 표시한다. |
| ☑ | `UIComboboxResults`, `UIListboxItemText` | 검색 결과는 `UIComboboxContent`의 슬롯으로 받는다. Listbox 항목 텍스트는 항목의 기본 슬롯에 넣고 타입어헤드와 선택 표시를 보존한다. |
| ☑ | `UINavigationMenu{List,Item,Viewport}`, `UICarousel{Viewport,Track}` | 탐색 목록의 `ul`과 `li` 구조 또는 루트 기본 조합을 사용한다. Carousel은 기본 구조 안에서 슬라이드 콘텐츠와 컨트롤을 바꿀 수 있게 한다. |
| ☑ | `UITimer{Area,Control,Separator}`, `UIMeterTrack`, `UIMeterGroupList` | 루트가 기본 배치를 제공한다. 시각 형식, 동작 버튼, 범례의 조합 예제에서 필요한 상태는 슬롯에서 받는다. |
| ☑ | 메뉴의 동일 구현 4개 묶음과 `UIStepper{List,Content,Indicator}` | `UIMenuSubContent`, `UIMenuSeparator`, `UIMenuItem`으로 합치고 링크 구현은 공용 메뉴 링크로 제공한다. Stepper는 같은 Tabs 부품을 사용한다. 메뉴와 단계의 키보드 조작과 상태를 유지한다. |
| ☑ | `UIChartProvider`와 `createUIChartComponents`의 중복 부품 | 독립 차트는 `UIChart`와 공용 차트 부품을 조합한다. 컨트롤러를 받는 팩터리는 `Provider`와 `Root`만 반환한다. 외부 컨트롤, 차트 레이어, 렌더러와 범례를 공용 부품으로 사용한다. |

## 완료 확인

- [x] 감사 기준의 공개 이름 116개가 제거됐다. 공용 `UIMenuItemLink`를 추가해 공개 Vue 컴포넌트가 508개에서 393개로 줄었다. Chart 팩터리의 반환 부품은 `Provider`와 `Root` 두 개다.
- [x] `devtools run typecheck:workspace`, 패키지 테스트 47개와 `devtools run build:workspace`를 통과했다.
- [x] 프로덕션 문서 105페이지, 상세 예제 439개, 구성 참조 앵커 431개와 예제 링크 850개를 검사했다.
- [x] 작업표 기록과 기본 컨트롤, 트리, 차트, 날짜와 시간, 버튼, 목록과 표, 상태, 탐색 변경을 로컬 커밋으로 기록했다.

서버 렌더링에서 아이콘 전용 로딩 표시, 검색 결과 슬롯, 차트 구성, 타이머와 미터 슬롯, 단계 패널, 캐러셀 슬롯과 정렬 버튼을 확인했다. 원격 그룹 선택은 접힌 행 포함, 그룹 밖 선택 보존, 오래된 응답 무시, 실패를 컨트롤러에서 확인했다. 브라우저 포인터와 키보드 조작은 이번 검증에 포함하지 않았다.
