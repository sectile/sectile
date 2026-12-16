<template>
  <div class="internal-guide">
    <section aria-labelledby="open-after-load">
      <h2 id="open-after-load" data-internal-heading tabindex="-1">데이터를 준비한 뒤 오버레이 열기</h2>
      <p>
        <UIAnchor to="/api/use-overlay"><code>useOverlay({ load })</code></UIAnchor>가 반환한 컨트롤러를 오버레이의 <code>controller</code>에 연결하면,
        창을 먼저 열고 데이터를 불러오는 대신 <code>load</code>가 성공한 뒤에 준비한 데이터로 창을 엽니다.
        본문 슬롯은 <code>data</code>로 준비한 값을 받습니다.
      </p>
      <dl class="internal-guide-facts">
        <div><dt><code>bind(readInput)</code></dt><dd>버튼의 <code>action</code>에 연결할 실행 정보를 만듭니다. 누르면 <code>readInput()</code>의 값으로 <code>load</code>를 실행하고, 준비하는 동안 그 버튼에 로딩을 표시합니다.</dd></div>
        <div><dt><code>requestOpen(input)</code></dt><dd>스크립트에서 같은 준비 절차를 시작합니다. 결과로 <code>accepted</code>(열림), <code>failed</code>, <code>canceled</code>, <code>busy</code>(다른 데이터로 열려 있거나 닫는 중), <code>unavailable</code>(연결한 오버레이를 표시할 수 없음) 중 하나를 받습니다.</dd></div>
        <div><dt><code>key</code></dt><dd>같은 키의 요청은 진행 중인 준비 하나로 합칩니다. 다른 키로 요청하면 이전 준비를 취소합니다.</dd></div>
        <div><dt><code>triggerInput</code></dt><dd><code>trigger-label</code>이나 <code>#trigger</code> 슬롯의 기본 트리거로 열 때 <code>load</code>에 전달할 값을 읽습니다.</dd></div>
        <div><dt><code>pending</code>, <code>error</code></dt><dd>준비 중인지와 마지막 실패 원인을 읽습니다.</dd></div>
      </dl>
      <ul class="internal-guide-list">
        <li>연결한 버튼이 화면에 보이지 않으면 화면 아래쪽 끝에 진행 안내와 취소 버튼을 표시합니다. <code>messages</code>로 안내 문구를 바꿀 수 있습니다.</li>
        <li>준비에 실패하면 창을 열지 않고 실패 안내와 다시 시도 버튼을 표시합니다.</li>
        <li>준비 중에 취소하거나 오버레이가 사라지면 <code>load</code>가 받은 <code>signal</code>이 중단됩니다.</li>
      </ul>
      <p>
        <UIAnchor to="/components/dialog#dialog-prepare">대화상자 예제</UIAnchor>와
        <UIAnchor to="/components/popover#popover-prepare">팝오버 예제</UIAnchor>에서 준비 실패와 다시 시도를 확인할 수 있습니다.
      </p>
    </section>

    <section aria-labelledby="panel-overlays">
      <h2 id="panel-overlays" data-internal-heading tabindex="-1">controller를 받는 오버레이</h2>
      <p>다음 오버레이는 같은 <code>controller</code> 속성과 같은 준비 절차를 사용합니다.</p>
      <ul class="internal-guide-list">
        <li><UIAnchor to="/components/dialog">Dialog</UIAnchor></li>
        <li><UIAnchor to="/components/alert-dialog">AlertDialog</UIAnchor></li>
        <li><UIAnchor to="/components/drawer">Drawer</UIAnchor></li>
        <li><UIAnchor to="/components/sheet">Sheet</UIAnchor></li>
        <li><UIAnchor to="/components/popover">Popover</UIAnchor>: 트리거나 <code>anchor</code>로 지정한 기준 요소가 화면에 보일 때만 엽니다.</li>
      </ul>
      <p>
        <code>controller</code>를 연결하면 열림 상태는 컨트롤러가 관리하므로 <code>v-model:open</code>과 <code>default-open</code>을 함께 쓸 수 없습니다.
        <code>@update:open</code>으로 열림 변화를 받을 수는 있습니다. Drawer와 Sheet는 오버레이로 표시할 때만 연결할 수 있습니다.
      </p>
    </section>

    <section aria-labelledby="async-work">
      <h2 id="async-work" data-internal-heading tabindex="-1">AsyncAction과 같은 작업 함수</h2>
      <p>
        <code>load</code>는 <UIAnchor to="/components/async-action">AsyncAction</UIAnchor>의 <code>work</code>와 같은 <code>AsyncWork</code> 함수입니다.
        입력과 <code>{ signal }</code>을 받고 값이나 Promise를 반환하므로, 같은 요청 함수를 화면의 작업 버튼과 오버레이 준비에 함께 사용할 수 있습니다.
        <code>signal</code>을 요청에 전달하면 취소할 때 진행 중인 요청도 중단됩니다.
      </p>
    </section>
  </div>
</template>
