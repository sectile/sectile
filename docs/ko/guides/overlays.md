# 오버레이

대화상자, 드로어, 팝오버, 메뉴, 선택 목록, 날짜와 시간 선택기, 툴팁은 열고 닫기, 포커스, 겹침 순서에서 같은 규칙을 따릅니다. 컴포넌트마다 다른 것은 역할과 키보드 조작뿐입니다.

## 놓이는 위치

열린 오버레이는 세 가지 중 하나로 배치됩니다. 본문과 배경의 `data-placement`에서 확인할 수 있습니다.

| `data-placement` | 위치 | 컴포넌트 |
| --- | --- | --- |
| `free` | 앱의 CSS가 정합니다 | Dialog, Alert Dialog, 라이트박스 |
| `edge` | 화면 가장자리 | Drawer, 시트로 표시한 오버레이 |
| `anchored` | 기준 요소 옆 | Popover, Tooltip, Select, Cascade Select, Combobox, Tree Select, 메뉴, 날짜와 시간 선택기 |

트리거는 오버레이를 열고, 닫힌 뒤 포커스를 돌려받습니다. 기준 요소는 오버레이가 놓일 자리를 정합니다. `anchor`를 지정하지 않으면 트리거가 기준 요소입니다. 기준 요소 옆에 놓는 방법은 [Floating 위치](positioning.md)에서 설명합니다.

트리거와 기준 요소로는 직접 렌더링한 어떤 요소든 쓸 수 있고, SVG 그림 안의 도형도 됩니다. 두 요소의 타입은 `AnchorElement`이며 `@sectile/dom/position`, `@sectile/vue/popover`, `@sectile/opus`에서 가져옵니다. 도형을 트리거로 쓰면 `tabindex="0"`과 `role="button"`, 이름을 직접 지정하세요. 도형에는 기본값이 없습니다. Select, Combobox, Cascade Select, Tree Select는 값을 보여 주는 HTML 컨트롤에서만 열립니다.

트리거에 지정한 `disabled`와 `aria-disabled`는 그대로 유지됩니다. 루트를 비활성화하면 트리거도 비활성화되고, 다시 활성화하면 처음 지정한 상태로 돌아갑니다. `aria-disabled="true"`인 트리거는 포커스를 받고 툴팁도 보여 줄 수 있지만 팝업을 열지는 않습니다.

`inline`을 켠 오버레이는 본문의 일부입니다. `data-placement`가 없고, 열거나 닫지 않으며, 다른 오버레이와 겹치지도 않습니다. Opus의 드로어와 시트에는 `inline`이 없습니다. 본문에 늘 놓이는 패널에는 `aside`를 사용하세요.

## 닫기를 막거나 미루기

사용자가 오버레이를 열거나 닫으려 하면 먼저 `openChangeRequest`가 발생합니다. 인자의 `cancel()`을 호출하면 거절합니다. 거절하지 않은 변경은 그대로 적용되고 Vue 컴포넌트에서는 `update:open`이 발생합니다. 닫는 모션이 끝나면 `afterClose`가 발생합니다.

```vue
<script setup lang="ts">
import type { DialogOpenChangeRequestHandler } from '@sectile/vue/dialog'
import { ref } from 'vue'

const open = ref(false)
const changed = ref(false)

const onRequest: DialogOpenChangeRequestHandler = async details => {
  if (details.open || !changed.value) return
  details.cancel()
  if (await askToDiscard()) open.value = false
}
</script>

<template>
  <DialogRoot v-model:open="open" @open-change-request="onRequest">
    <!-- ... -->
  </DialogRoot>
</template>
```

`cancel()`은 첫 `await`보다 먼저 호출하세요. 이벤트 처리가 끝난 뒤에는 효과가 없습니다. `open`을 직접 바꾸면 요청이 발생하지 않으므로, 확인을 마치고 닫을 때 같은 질문을 되풀이하지 않습니다.

Opus의 패널(`Dialog`, `AlertDialog`, `Drawer`, `Sheet`, `Popover`)에는 `open`과 `update:open`이 없습니다. 트리거나 `useOverlay` 컨트롤러로 엽니다. 컨트롤러의 `close()`도 요청을 발생시키지 않습니다.

```vue
<script setup lang="ts">
import { defineComponentHandlers, useOverlay } from '@sectile/opus'
import { ref } from 'vue'

const dialog = useOverlay()
const changed = ref(false)

const handlers = defineComponentHandlers('Dialog', {
  async openChangeRequest(details) {
    if (details.open || !changed.value) return
    details.cancel()
    if (await askToDiscard()) void dialog.close()
  },
})
</script>

<template>
  <UIDialog :controller="dialog" v-bind="handlers" title="메모 편집" trigger-label="편집">
    <!-- ... -->
  </UIDialog>
</template>
```

네이티브 프로세스나 여러 화면이 함께 바꾸는 스토어처럼 다른 곳에서 열림 상태를 정한다면 `useControlledOverlay`를 사용합니다. `open`이 참인 동안 패널은 열 수 있게 되는 즉시 열립니다. 트리거와 Escape를 비롯한 사용자의 조작은 `requestChange`로 전달되고, 패널은 `open`이 바뀔 때 열리거나 닫힙니다.

```vue
<script setup lang="ts">
import { useControlledOverlay } from '@sectile/opus'

const release = useControlledOverlay({
  open: () => store.releaseRequest !== null,
  requestChange: open => { if (!open) store.dismissRelease() },
})
</script>

<template>
  <UIAlertDialog :controller="release" title="버전 4를 배포할까요?">
    <!-- ... -->
  </UIAlertDialog>
</template>
```

| 필드 | 값 |
| --- | --- |
| `open` | 요청한 열림 상태 |
| `reason` | 닫는 이유. 열 때는 없습니다 |
| `inputMethod` | `keyboard`, `pointer`, `programmatic` |
| `event`, `trigger` | 요청을 일으킨 네이티브 이벤트와 트리거. 없을 수 있습니다 |
| `cancelable` | `programmatic`과 `ancestor-closed`에서는 `false` |

닫는 이유는 `escape`, `interact-outside`, `focus-leave`, `close-button`, `trigger`, `select`, `swipe`, `anchor-hidden`, `programmatic`, `ancestor-closed`입니다. 바깥을 누른 것만 알리는 이벤트는 따로 없으므로 `interact-outside`인지 확인하세요. DOM 연결에서는 `onOpenChangeRequest` 옵션을 사용합니다.

## 오버레이를 닫는 조작

| 컴포넌트 | `closeOnEscape` | `closeOnInteractOutside` | `closeOnFocusLeave` |
| --- | --- | --- | --- |
| Dialog, Drawer | 켬 | 켬 | 끔 |
| 라이트박스, 명령 팔레트 | 켬 | 켬 | 없음 |
| Alert Dialog | 켬 | 끔 | 없음 |
| Popover | 켬 | 켬 | 끔 |
| Tooltip | 켬 | 없음 | 없음 |
| Select, Cascade Select, Combobox, Tree Select | 켬 | 켬 | 켬 |
| Menu Button, Context Menu | 켬 | 켬 | 켬 |
| 날짜와 시간 선택기 | 켬 | 켬 | 켬 |

`closeOnFocusLeave`는 모달이 아닐 때만 동작합니다. 다른 창으로 전환한 것은 포커스가 나간 것으로 보지 않습니다.

Escape와 바깥 누르기는 맨 위 오버레이 하나만 닫습니다. 툴팁이 열려 있어도 바깥을 누르면 그 아래 오버레이가 반응합니다. 열려 있는 동안 비활성화된 오버레이는 원래 제공하던 방법으로 모두 닫을 수 있으며, 다시 열리지는 않습니다.

Menu, Menubar, Navigation Menu는 본문의 일부여서 늘 열려 있고 하위 메뉴만 닫힙니다. Escape는 가장 안쪽 하위 메뉴를 닫습니다. 항목 바깥을 누르거나 포커스를 옮기면 하위 메뉴가 모두 닫히고, 포커스는 사용자가 옮긴 자리에 남습니다. 이 메뉴는 오버레이와 겹치는 순서를 따지지 않습니다. 하위 메뉴를 닫는 바깥 누르기는 메뉴를 감싼 오버레이에도 전달됩니다.

## 시트로 표시하기

Popover, Dialog, Select, Cascade Select, Menu Button, Context Menu, 날짜와 시간 선택기는 화면 아래쪽 시트로 바꿀 수 있습니다. 열려 있는 동안 바꿔도 포커스, 입력한 내용, 스크롤 위치, 안에서 연 오버레이가 그대로 유지됩니다.

패키지마다 요청하는 방법이 다릅니다.

- **Opus**는 `sheet`를 켜 두면 화면이 좁을 때 스스로 시트로 바꿉니다. 기준 너비는 `UIAppProvider`에서 정합니다.
- **Vue**의 `sheet`는 지금 시트로 표시할지를 뜻합니다. 언제 켤지는 앱이 정합니다.
- **DOM**에서는 `syncPlacement`에 배치를 전달합니다.

```vue
<UIAppProvider :screens="{ narrow: '40rem' }">
  <UISelect sheet label="국가" :options="countries" />
</UIAppProvider>
```

기본 너비는 `36rem`이며, 화면이 정확히 그 너비일 때도 좁은 화면으로 봅니다. 안쪽 Provider에서 `narrow`를 지정하지 않으면 바깥 값을 따릅니다. 배경, 손잡이, 닫기 버튼은 Opus가 표시합니다.

```vue
<script setup lang="ts">
const narrow = ref(false)
onMounted(() => { narrow.value = matchMedia('(width <= 40rem)').matches })
</script>

<template>
  <PopoverRoot :sheet="narrow">
    <PopoverTrigger>필터</PopoverTrigger>
    <PopoverPortal>
      <PopoverOverlay class="backdrop" />
      <PopoverContent class="filters">
        <PopoverHandle />
        <!-- ... -->
        <PopoverClose>닫기</PopoverClose>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
```

- 시트는 모달입니다. 밀어서 닫으려면 Handle을 넣어야 합니다.
- `PopoverOverlay`와 `PopoverHandle`은 시트일 때만 렌더링됩니다.
- `sheet`를 바꿔도 요소는 DOM에서 옮겨지지 않습니다. 처음부터 포털에 넣으세요. 그러지 않으면 transform이나 잘림 영역이 있는 조상 안에 시트가 갇힙니다.
- 서버와 첫 클라이언트 렌더링에서는 원래 위치를 사용합니다. 처음부터 열린 오버레이는 마운트한 뒤 시트로 바뀝니다.
- `@media` 규칙은 `screens` 값을 읽을 수 없습니다. 컴포넌트 스타일에 이미 정해진 너비는 바뀌지 않습니다.

Combobox, Tree Select, Tooltip, 포인터를 올려 여는 팝오버, Alert Dialog, 라이트박스에는 `sheet`가 없습니다. 하위 메뉴는 시트 안에서도 부모 항목 옆에 열립니다.

## 기준 요소가 보이지 않을 때

`whenAnchorHidden`에는 `hide`, `close`, `keep` 중 하나를 지정합니다. 기본값 `hide`는 팝업을 숨겼다가 기준 요소가 돌아오면 다시 표시합니다. 툴팁과 내비게이션 메뉴의 팝오버는 `close`를 씁니다. 기준 요소가 없어도 팝업이 계속 필요하면 `keep`을 지정하세요.

`hide`와 `close`는 열린 팝업의 위치를 갱신할 때마다 기준 요소의 스타일과 크기, 잘림 영역이 있는 조상의 크기를 읽습니다. `keep`은 읽지 않습니다. 닫힌 팝업에는 비용이 없습니다.

## 포털과 서버 렌더링

Opus의 팝업은 기본적으로 포털에 렌더링됩니다. `portal`을 `false`로 지정하면 컴포넌트가 있는 자리에 렌더링합니다. 앱에서 쓸 포털 대상을 바꾸려면 `HostProvider`의 `portalTarget`을 지정하세요. 제자리에 렌더링한 팝업은 조상 요소에 잘리거나 가려질 수 있습니다. 포털에 있는 팝업은 트리거를 감싼 요소의 CSS를 상속하지 않습니다.

처음부터 열린 채 포털에 놓인 오버레이는 서버 렌더링의 teleport 결과에 들어갑니다. 다른 Vue teleport와 마찬가지로 그 결과를 페이지에 넣어 주세요.

`unmountOnExit`를 켜면 닫는 모션이 끝난 뒤 본문을 제거합니다. 시간 선택기를 제외하면 기본적으로 꺼져 있습니다. 본문이 문서에 있는 시점만 달라지며, 포인터를 올렸을 때의 대기 시간과 포커스, 겹침 순서는 그대로입니다.

## 겹침 순서

나중에 연 오버레이가 위에 그려집니다. 본문과 배경의 `--sectile-layer-order`에 `0`부터 시작하는 순서가 들어 있습니다.

```css
.backdrop { z-index: calc(100 + 2 * var(--sectile-layer-order, 0)); }
.surface { z-index: calc(101 + 2 * var(--sectile-layer-order, 0)); }
```

이렇게 하면 대화상자에서 연 시트의 배경이 그 대화상자를 덮습니다. Opus는 `--opus-layer-floating`을 기준으로 같은 식을 적용합니다.

## 공통 규칙과 예외

| 주제 | 규칙 | 예외 |
| --- | --- | --- |
| 열고 닫기 | 모든 오버레이에 `openChangeRequest`, `update:open`, `afterClose`, `requestClose()`가 있습니다. | Opus의 패널에는 `update:open`이 없고, 컨트롤러에서 상태를 읽습니다. 토스트는 오버레이가 아니라 목록입니다. 차트 툴팁은 데이터 커서를 따라갑니다. |
| Opus의 닫기 버튼 | 대화상자, 드로어, 라이트박스, 시트에는 표시합니다. 기준 요소 옆에 열리는 팝업에는 모달일 때만 표시합니다. `showClose`를 지정하면 그 값을 따릅니다. | `inline` 명령 팔레트는 닫을 수 없으므로 없습니다. Alert Dialog에는 버튼으로 답합니다. 명령 팔레트는 하단에, 폰에서는 검색 입력 옆에 표시합니다. Select, 메뉴, 선택기는 규칙을 따르며 옵션은 없습니다. |
| 닫기 버튼 숨기기 | `showClose`를 `false`로 지정했다면 시트에서도 쓸 수 있는 다른 닫기 방법을 제공하세요. | 없음 |
| 이름 | `title`은 화면에 보이는 제목이고, `label`은 보이지 않는 이름입니다. | 명령 팔레트에는 제목이 없고, `label`이 대화상자와 검색 입력의 이름입니다. |
| 포커스 | 클릭이나 키보드로 열면 안으로 옮기고, 닫으면 트리거로 돌려줍니다. 응용 프로그램이 열어도 안으로 옮기며, 메뉴만 트리거에 남겨 둡니다. | 툴팁은 포커스를 받지 않습니다. Combobox와 Tree Select는 입력에 유지합니다. 공유 팝오버와 내비게이션 메뉴의 팝오버는 눌러서 열면 트리거에 둡니다. |
| Tab | 모달이 아닌 팝업에서는 트리거 다음 요소로 이동합니다. 모달에서는 안에서만 이동합니다. | 내비게이션 메뉴의 팝오버는 이때 닫힙니다. |
| Opus의 포털 | 팝업에는 공통으로 `portal` 옵션이 있습니다. 대화상자와 드로어는 항상 포털을 사용합니다. | 내비게이션 메뉴, 표, 대시보드의 팝업은 주변 영역이 스크롤되고 잘리므로 항상 포털을 사용합니다. |
| 포인터 올리기 | Opus는 툴팁을 500ms, 팝오버를 140ms 뒤에 열고 둘 다 140ms 뒤에 닫습니다. Vue와 DOM은 값을 지정하지 않으면 기다리지 않습니다. | 없음 |
| 툴팁 | 포인터로 여는 툴팁은 한 번에 하나만 표시합니다. | 차트 툴팁 |
| 밀어서 닫기 | 충분히 멀리 밀거나 빠르게 튕기면 닫힙니다. 닫기를 거절하면 제자리로 돌아옵니다. | 거리는 토스트 50px, 드로어와 시트 80px입니다. 텍스트를 끌면 토스트는 밀리고, 드로어와 시트에서는 텍스트가 선택됩니다. |
| 정렬 | 팝오버와 툴팁은 트리거 가운데에, 목록과 메뉴, 선택기는 트리거의 시작 가장자리에 맞춥니다. | 컨텍스트 메뉴는 포인터 위치에 열립니다. |
