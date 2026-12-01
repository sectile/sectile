<script setup lang="ts">
import PreferenceScopesExample from "~/components/examples/PreferenceScopesExample.vue";
import scopeSources from "~/components/examples/PreferenceScopesExample.vue?example-files&raw";
import dashboardSources from "../../../examples/preferences/App.vue?example-files&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="preference-scopes">
      <h2 id="preference-scopes" data-playground-heading tabindex="-1">앱 범위와 화면 범위</h2>
      <p>앱은 기본 저장 방식을 정합니다. 각 화면은 자기 범위에서 설정을 읽고 쓰며, 같은 키를 쓰더라도 서로 다른 값을 저장할 수 있습니다.</p>
      <PlaygroundExample id="preferences" title="범위별로 설정 저장하기"
        description="한 편집기의 격자 표시를 바꿔 보세요. 다른 편집기의 설정은 독립적이며, 새로고침하면 각각의 선택이 복원됩니다."
        :sources="scopeSources" wide>
        <PreferenceScopesExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="state-ownership">
      <h2 id="state-ownership" data-playground-heading tabindex="-1">상태의 위치 정하기</h2>
      <dl class="preference-guide-states">
        <div><dt>컴포넌트 상태</dt><dd>메뉴의 현재 열림이나 드래그 진행처럼 화면을 조작하는 동안 필요한 값입니다.</dd></div>
        <div><dt>URL 상태</dt><dd>공유한 주소나 브라우저 뒤로 가기로 복원할 탭, 검색 조건, 페이지 번호입니다.</dd></div>
        <div><dt>환경설정</dt><dd>다음 방문에도 유지할 사이드바 접힘, 패널 너비, 눈금자 표시입니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="preferences-dashboard">
      <h2 id="preferences-dashboard" data-playground-heading tabindex="-1">Dashboard 사이드바에 연결</h2>
      <p>앱 루트에서 <code>providePreferences()</code>로 범위를 만들고, 하위 컴포넌트에서 <code>usePreference()</code>로 값을 읽습니다. 범위를 만드는 컴포넌트에서도 값을 쓸 때는 반환된 범위의 <code>usePreference()</code>를 호출합니다.</p>
      <PlaygroundExample id="dashboard-preference-source" title="기존 모델에 저장값 연결하기"
        description="접힘 값을 v-model:sidebar-collapsed에 연결하고, 초기화하면 저장값을 지우고 기본 펼침으로 돌아갑니다."
        :sources="dashboardSources" />
    </section>

    <section aria-labelledby="preference-storage">
      <h2 id="preference-storage" data-playground-heading tabindex="-1">저장 방식과 복원 시점</h2>
      <p>저장 방식은 항목의 <code>storage</code>, 가장 가까운 범위, 상위 범위 순으로 찾습니다. 지정된 저장소가 없거나 <code>false</code>를 지정하면 해당 범위가 유지되는 동안 메모리에 보관합니다.</p>
      <p><code>"local"</code>과 <code>"session"</code>은 브라우저가 마운트된 뒤 복원합니다. 첫 서버 렌더부터 값을 맞추려면 서버와 브라우저가 같은 초기값을 읽는 어댑터를 연결합니다. 문서 사이트의 좌측 탐색은 쿠키를 사용합니다.</p>
      <p>저장값이 검증을 통과하지 못하거나 <code>version</code>이 다르면 기본값으로 시작합니다. 객체 설정을 변경할 때는 새 값을 할당합니다.</p>
      <p><UIAnchor to="/api/provide-preferences">providePreferences</UIAnchor>, <UIAnchor to="/api/use-preference">usePreference</UIAnchor>, <UIAnchor to="/api/preference-storage">PreferenceStorage</UIAnchor>의 타입과 시그니처를 확인할 수 있습니다.</p>
    </section>
  </div>
</template>

<style scoped>
.preference-guide-states {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr));
  gap: var(--ui-space-sm);
  margin-block: var(--ui-space-md) 0;
}

.preference-guide-states > div {
  padding: var(--ui-space-sm) var(--ui-space-md);
  border-block-start: var(--ui-frame-border-width) solid var(--ui-color-divider);
}

.preference-guide-states dt { font-weight: 700; }

.preference-guide-states dd {
  margin: var(--ui-space-2xs) 0 0;
  color: var(--ui-color-text-muted);
  word-break: keep-all;
  overflow-wrap: anywhere;
}
</style>
