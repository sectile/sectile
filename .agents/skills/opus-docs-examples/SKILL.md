---
name: ui-docs-examples
description: Create, revise, or review interactive examples in Connextable UI documentation, including their previews, copyable Vue sources, descriptions, and links from the API reference.
---

# Connextable UI 문서 예제

작업 전에 대상 컴포넌트의 공개 API와 문서 전체의 관련 예제를 확인한다.

## 예제가 보여 줄 기능 정하기

- 예제마다 독자가 확인할 목표를 하나 정한다. 설명, 조작 요소, 예제 데이터는 그 목표를 이해하고 직접 확인하는 데 필요한 만큼만 둔다. 제목에는 대상 컴포넌트의 공개 기능을 쓴다.
- 업무 맥락도 목표를 확인하는 데 필요한 만큼만 둔다. 열고 닫는 동작을 보여 주려고 임시 저장, 권한 변경, 항목 복제 같은 업무 로직을 추가하지 않는다.
- 열고 닫기, 크기 조절, 슬롯 배치처럼 본문의 공간을 보여 주는 예제에는 문서 내부의 [WireframePlaceholder](../../../apps/docs/app/components/examples/WireframePlaceholder.vue)를 자동 등록된 이름으로 쓴다. 패널 본문에는 `block size="lg"`, 작은 팝오버에는 `block size="sm"`을 지정한다. 복사용 코드에는 콘텐츠를 넣을 위치를 주석으로 남긴다. 입력, 포커스, 선택이 기능을 보여 주는 예제에는 실제 조작 요소를 둔다. 본문 데이터 없이 스크롤을 보여 줄 때는 위치를 읽을 수 있는 구간명과 충분한 높이를 유지해 복사한 코드에서도 스크롤을 확인할 수 있게 한다.
- 같은 공개 기능을 같은 결과로 보여 주는 예제는 문서 전체에서 하나만 둔다. 제목, 소재, 레이블, 예제 값만 바뀌는 경우에는 기존 예제를 재사용한다. 여러 가이드나 API 설명에서 필요하면 그 예제로 연결한다.
- 새 예제를 만들거나 기존 예제를 확장하기 전에 기본 사용법, 설정과 동작, 실전 예제, 조합과 확장 및 API 링크에서 같은 기능을 다루는지 확인한다. 비교에 필요한 설정값은 한 예제에서 바꿔 볼 수 있게 한다.

## 문서의 어느 단계에 둘지 정하기

| 단계 | 배치 기준 | 일반적인 사례 |
| --- | --- | --- |
| 기본 사용법 | 공개 루트와 필수 props로 가장 먼저 해 볼 동작을 보여 준다. 값 입력이나 선택은 `v-model`로 연결한다. | 체크박스를 눌러 선택 상태를 바꾼다. |
| 설정과 동작 | 하나의 설정을 바꿔 생기는 차이를 보여 준다. | 입력의 크기, 읽기 전용 상태, 오류 표시를 확인한다. |
| 실전 예제 | 대상 컴포넌트의 기능으로 작업을 끝내는 흐름을 보여 준다. | 폼 검증을 통과한 값을 제출하거나 원격 검색 실패 후 재시도한다. |
| 조합과 확장 | 공개 컴포넌트나 슬롯을 함께 써야 하는 쓰임을 보여 준다. | 단축키로 다이얼로그를 열고 검색 입력에 포커스를 둔다. |

기존 컴포넌트 상세 문서의 순서를 따르고 필요한 단계만 사용한다. 인터랙션 스타일은 기존 상태 표시를 사용한다. 조작법은 관련 예제의 제목과 설명에, props와 이벤트의 동작은 주요 API에 두고 해당 예제로 연결한다. 예를 들어 제목을 “검색해서 항목 고르기”로 쓰고, 설명에서 검색어 입력 후 옵션을 선택하면 값이 바뀐다고 알려 준다.

## 예제 프레임의 각 부분에 무엇을 넣을지 정하기

[PlaygroundExample](../../../apps/docs/app/components/playground/PlaygroundExample.vue)의 공통 프레임을 사용한다.

| 위치 | 역할 | 일반적인 사례 |
| --- | --- | --- |
| `title`, `description` | 대상 컴포넌트의 기능과 조작 결과를 프레임 위에 안내한다. | “선택 상태 바꾸기”에서 체크박스를 누르면 결과가 갱신된다고 설명한다. |
| `#header` | 미리보기 설정을 바꿔 볼 때만 본문 위에 표시한다. 라벨이 있는 공통 컨트롤로 설정값을 연결한다. | `disabled` 스위치로 본문 체크박스를 비활성화한다. |
| 기본 슬롯 | 작업에 필요한 UI와 사용자가 조작하는 컨트롤을 배치한다. 시연하는 화면의 헤더나 툴바도 여기에 포함한다. | 체크박스를 누르거나, 폼에 입력한 뒤 저장 버튼을 누른다. |
| `#footer` | 문서에서 확인할 조작 결과를 `<output>`으로 보여 준다. | “알림 켜짐”이나 “저장한 이름 민지”를 표시한다. |

프레임은 체크박스 예제 파일을 실행하고 상단 제어와 하단 출력을 배치한다. 예제 Vue는 `disabled` prop과 `checked` 모델을 선언하고 자동 등록된 `<UICheckbox>`를 렌더링한다.

```vue
<template #header>
  <UISwitch v-model="disabled" label="disabled" size="sm" variant="outline" />
</template>
<CheckboxDemo v-model:checked="checked" :disabled="disabled" />
<template #footer>
  <output>{{ checked ? "알림 켜짐" : "알림 꺼짐" }}</output>
</template>
```

라벨을 입력과 따로 배치해야 한다면 [Input 예제](../../../apps/docs/app/components/examples/InputExample.vue)의 `PlaygroundExampleControl`을 사용한다. [폼 제출 예제](../../../apps/docs/app/components/examples/ButtonFormExample.vue)처럼 바꿔 볼 미리보기 설정이 없으면 본문과 결과 푸터만 사용한다.

## 예제 등록과 복사용 소스 선택하기

공통 카탈로그의 경로는 `apps/docs/app/components/catalog/`를 기준으로 찾는다. 기본 Combobox는 `combobox.vue`, 요청 재시도 상세 예제는 `examples/data-table-retry.vue`에 있다.

`apps/docs/app/data/catalog-guides.ts`에 제목, 설명, 예제 ID를 등록한다. 예를 들어 입력 상태 비교를 설정과 동작에 배치하려면 `sections`에 `{ section: "appearance", phase: "configuration" }`을 두고 상세 예제에도 `section: "appearance"`를 지정한다. 주요 API의 `example`에는 같은 가이드의 예제 ID 또는 다른 가이드의 `가이드-slug#예제-ID`를 쓴다. 예제를 수정할 때는 기존 ID를 유지하고 중복을 통합할 때는 참조를 남은 예제로 갱신한다.

| 대상 | 작성 방식 | 일반적인 사례 |
| --- | --- | --- |
| 실행과 복사 | 실행하는 Vue 파일을 예제 포매터에 전달하고 코드 보기와 복사에 같은 결과를 사용한다. 프레임을 쓰는 카탈로그 예제는 `sourceFile`로 `catalog/sources/`의 실행 파일을 지정한다. | FileList는 목록을 `items` prop으로 받아 렌더링한다. 포매터는 `:items="items"`를 `:items`로 표시한다. |
| 설정과 결과 | 프레임의 `#header`와 `#footer`에서 필요한 값만 연결한다. 읽기 전용 설정은 이름 있는 prop으로 전달하고, 바뀌는 값은 `v-model`이나 이벤트로 받는다. | PIN 입력에는 `length` prop을 전달하고 `v-model:code`로 입력값을 받는다. 푸터에는 입력한 자리 수를 표시한다. |
| 서비스 호출 | 예제에서 요청 함수나 어댑터를 prop으로 받고 프리뷰에서 재현용 함수를 전달한다. | 폼의 `saveTitle` prop에 저장 함수를 연결한다. |

요청 실패 예제는 `sourceFile: "data-table-retry"`로 [프리뷰](../../../apps/docs/app/components/catalog/examples/data-table-retry.vue)에서 렌더링하는 [Vue 소스](../../../apps/docs/app/components/catalog/sources/data-table-retry.vue)를 지정한다. 프리뷰에서 재현하는 오류나 모의 요청은 예제 설명에 표시한다.

고정된 선택지는 배열 상수로, 초기 상태는 `ref`나 `defineModel`의 기본값으로 작성한다. 예제 안에서만 쓰는 값은 예제에 둔다. [CheckboxGroup 예제](../../../apps/docs/app/components/catalog/sources/checkbox-group.vue)처럼 프레임에서도 같은 라벨이 필요하면 배열 상수를 그대로 가져온다. 차트나 표가 내부에서 만든 상태는 푸터가 표시하는 범위, 건수, 로딩 상태만 전달한다.

복사용 Vue는 필요한 import와 데이터를 `<script setup lang="ts">`에 포함하고 공개 props, 슬롯, 이벤트, 스타일 토큰을 사용한다. 컴포넌트는 자동 등록된 `<UIFileList>`와 `<UIButton>` 같은 이름을 쓰고 타입은 `import type`으로 가져온다. 문서 전용 import와 컴포넌트 내부 `data-part` 또는 `data-scope`에 의존하는 스타일은 프리뷰에 둔다.

## 변경에 맞는 검증 고르기

| 확인할 것 | 방법 |
| --- | --- |
| 설정과 실제 조작 | Browser Plugin에서 초기 화면과 좁은 화면, 대표 키보드나 포인터 조작을 확인한다. 체크박스라면 비활성화를 켜서 선택이 막히는지, 다시 끄고 선택하면 푸터가 갱신되는지 본다. |
| 코드 보기와 복사 | Browser Plugin에서 복사 코드의 동작을 확인하고 `devtools run test:docs-examples`를 실행한다. 복사한 체크박스는 문서용 스위치 없이 기본값으로 조작할 수 있어야 한다. |
| Vue 바인딩과 타입 | 바인딩이나 타입을 바꿨다면 `devtools run typecheck:workspace`를 실행한다. |
| 등록과 문서 링크 | 예제 등록, 단계, API 링크를 바꿨다면 `devtools run build:workspace` 후 `devtools run check:docs-references`를 실행한다. |

저장소 기준은 [예제 소스와 완료 조건](../../../docs/component-playground-rollout.md#복사-가능한-예제-소스)과 [카탈로그 구성과 API 연결](../../../docs/component-reference-rollout.md)에 있다.
