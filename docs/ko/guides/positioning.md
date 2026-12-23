# Floating 위치

Sectile은 실행 요소에 연결된 팝업 위치를 실행 중에 계산합니다. 컴포넌트 CSS는 모양과 크기만 담당합니다. `position`, `top`, `right`, `bottom`, `left`, transform 기반 좌표는 필요하지 않습니다.

팝업에 계산된 `data-side`와 `data-align`이 표시되므로 충돌에 따른 반전도 바로 확인할 수 있습니다.

## 공통 계약

- `side`와 `align`으로 선호하는 위치를 요청합니다.
- `sideOffset`으로 실행 요소와 팝업 사이 간격을 정합니다.
- `collisionBoundary`와 `collisionPadding`으로 충돌 처리에 사용할 영역과 여백을 정합니다.
- `avoidCollisions`는 `flip`과 `shift`의 기본값을 함께 정합니다. 각 옵션을 명시하면 해당 동작에만 우선 적용합니다.
- `arrowPadding`으로 화살표와 콘텐츠 가장자리 사이 여백을 정합니다. 팝업의 모서리 반경보다 작아지지 않으므로 화살표는 곧은 변에 놓입니다. 화살표가 기준 요소를 더 가리킬 수 없으면 `data-off-anchor="true"`가 붙으므로, 이 상태의 스타일로 숨길 수 있습니다.
- `strategy`로 `absolute` 또는 `fixed` 방식을 고릅니다.
- `tracking`은 기본 이벤트 추적 또는 필요한 경우 연속 animation-frame 추적을 사용합니다.
- `whenAnchorHidden`은 기준 요소가 보이지 않을 때 Popover, Menu Button, Context Menu, Select, Cascade Select, Combobox, Tree Select, 날짜와 시간 선택기, Tooltip을 어떻게 할지 정합니다. `keep`은 그대로 두고, `hide`는 기준 요소가 다시 보일 때까지 숨기며, `close`는 닫기를 요청합니다. Tooltip의 기본값은 `close`, 나머지는 `hide`입니다. 모달 팝오버, 키보드나 입력 포커스가 안에 표시된 팝업, 안에서 모달을 연 팝업은 숨기지 않습니다. Combobox와 Tree Select에서는 포커스가 팝업 밖의 입력에 있으므로 입력이 보이지 않으면 팝업도 숨깁니다. 네이티브 CSS 기준 배치는 `keep`에서만 사용합니다. `hide`로 숨은 동안 콘텐츠에 `data-anchor-concealed`가 붙으므로, 이 상태에서 `visibility`와 `opacity`를 함께 전환하면 서서히 사라지게 할 수 있습니다.
- `anchorTo="caret"`은 Combobox 목록을 입력 커서 위치에 배치합니다. 커서가 스크롤되어 입력 밖으로 나가면 목록은 입력 가장자리에 머뭅니다.
- `position=false`는 위치 엔진을 끄고 일반 애플리케이션 배치에 맡깁니다.

Popover, Tooltip, Select, Combobox, Cascade Select, Tree Select, Menu Button, 날짜와 시간 선택기 Root가 같은 계약을 사용합니다. 선택기는 `align`을 지정하지 않으면 필드의 시작 가장자리에 맞춰 열립니다. Menu 하위 메뉴는 부모 항목을 기준 요소로 같은 엔진을 사용합니다.

팝업을 [시트로 표시](overlays.md#시트로-표시하기)하는 동안에는 이 옵션들이 적용되지 않습니다.

## 열린 팝업의 기준 요소 바꾸기

`PopoverRoot` 또는 `TooltipRoot`의 `anchor`에 현재 기준 요소를 연결합니다. 팝업이 열린 상태에서 기준 요소를 바꾸면 새 위치가 적용될 때까지 기존 위치를 유지합니다.

`@anchor-positioned`에서 같은 Content 요소의 새 위치와 크기를 읽을 수 있습니다. 열린 상태에서 전환이 완료될 때마다 새 기준 요소를 한 번 전달합니다. 전환이 끝나기 전에 기준 요소를 다시 바꾸거나 팝업을 닫으면 대기 중이던 알림은 취소됩니다.

## 원하는 위치에 컨텍스트 메뉴 열기

`ContextMenuRoot`가 열림 상태를 직접 관리한다면 Root의 템플릿 ref에서 `openAt({ anchorRect, restoreFocusTarget })`를 호출하세요. DOM 연결 객체에서도 같은 메서드를 사용할 수 있습니다. 닫힌 메뉴가 열리면 `true`를 반환합니다.

`anchorRect`에는 `getBoundingClientRect()`의 결과처럼 뷰포트 기준 CSS 픽셀로 표현한 사각형을 전달하세요. 너비와 높이가 모두 0이면 한 점을 기준으로 배치합니다. `anchorRect`를 생략하면 트리거를 기준으로 배치합니다.

Vue에서 열림 상태를 제어한다면 `:open`을 `true`로 바꾸는 업데이트에서 `:opening`도 함께 전달하세요. DOM 연결 객체에서는 `syncControlledValue(true, opening)`을 호출하세요. `opening`을 생략하면 우클릭이나 키보드 입력으로 대기 중인 열기 요청을 수락합니다. `null`을 전달하면 대기 중인 요청을 버리고 트리거를 기준으로 메뉴를 엽니다.

Escape를 누르거나 항목을 실행해 메뉴가 닫히면 `restoreFocusTarget`으로 포커스를 돌려줍니다. 해당 요소에 포커스를 둘 수 없으면 트리거로 돌려줍니다. 메뉴가 닫히면 그때 사용한 위치와 복귀 대상은 지워집니다.

## 방향을 고르는 순서

`flip`과 `shift`를 모두 사용하면, 요청한 방향으로 펼 공간이 있는 한 그 방향을 유지하고 다른 축에서 넘치는 부분은 안쪽으로 옮깁니다. 공간이 없으면 반대쪽에 같은 기준을 적용합니다. 둘 다 맞지 않으면 네 방향 중 가장 적게 넘치는 곳을 고릅니다. `shift`를 끄면 처음부터 두 축의 넘침을 모두 따집니다.

## 기준 요소 아래에 드롭다운 유지하기

`flip`을 `false`, `shift`를 `true`로 설정하면 요청한 방향을 유지하면서 다른 축으로 팝업을 옮길 수 있습니다. `side="bottom"`에서는 세로 간격을 유지하고, 가로 공간이 부족할 때 경계 안쪽으로 이동합니다.

```vue
<script setup lang="ts">
import { PopoverRoot, PopoverTrigger, PopoverContent } from '@sectile/vue/popover';
</script>

<template>
  <PopoverRoot label="계정 작업" side="bottom" align="start" :flip="false" :shift="true">
    <PopoverTrigger>계정</PopoverTrigger>
    <PopoverContent class="account-actions">
      <a href="/account">계정 설정</a>
    </PopoverContent>
  </PopoverRoot>
</template>
```

생략한 옵션은 `avoidCollisions` 값을 따릅니다. `avoidCollisions`의 기본값은 `true`입니다.

| 옵션 | 방향 변경 | 경계 안쪽 이동 |
| --- | --- | --- |
| 모두 생략 | 사용 | 사용 |
| `avoidCollisions: false` | 사용 안 함 | 사용 안 함 |
| `flip: false, shift: true` | 사용 안 함 | 사용 |
| `avoidCollisions: false, flip: true` | 사용 | 사용 안 함 |

## 정렬과 콘텐츠 크기

정렬은 물리적인 가로와 세로 축을 따릅니다. 위와 아래 배치에서 `start`는 왼쪽 가장자리, `end`는 오른쪽 가장자리를 맞춥니다. 왼쪽과 오른쪽 배치에서는 각각 위쪽과 아래쪽 가장자리를 맞춥니다. `center`는 중심을 맞춥니다. RTL에서도 이 기준은 같습니다.

위치를 지정받는 Content 부분에 가용 크기를 적용하면 그 안에 스크롤 영역을 구성할 수 있습니다.

```css
.account-actions {
  max-width: var(--sectile-position-available-width);
  max-height: var(--sectile-position-available-height);
  overflow: auto;
}
```

`shift`는 기준 요소와의 간격을 유지하며 위치를 옮깁니다. 콘텐츠 크기는 바꾸지 않습니다. 방향을 고정하면 사용할 수 있는 높이나 너비가 없을 수도 있습니다. 콘텐츠 크기와 스크롤, 공간이 부족할 때의 화면 구성은 애플리케이션에서 정합니다.
