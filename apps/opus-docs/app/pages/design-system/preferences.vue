<script setup lang="ts">
import scopeSources from "../../../examples/preferences/PreferenceScopesExample.vue?example-files&raw";
import NuxtPreferenceExample from "../../../examples/preferences/NuxtPreferenceExample.vue";
import DashboardPreferenceExample from "../../../examples/preferences/App.vue";
import dashboardSources from "../../../examples/preferences/App.vue?example-files&raw";
import { usePreferenceCookie } from "../../../examples/preferences/usePreferenceCookie";

const dashboardStorage = usePreferenceCookie("connextable-ui-example-projects");
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="state-ownership">
      <h2 id="state-ownership" data-playground-heading tabindex="-1">저장할 상태 고르기</h2>
      <dl class="docs-guide-facts">
        <div><dt>컴포넌트 상태</dt><dd>메뉴가 열려 있는 동안처럼 현재 조작에만 필요한 값은 <code>ref()</code>에 둡니다.</dd></div>
        <div><dt>URL 상태</dt><dd>받은 링크로 같은 목록을 열어야 한다면 검색어와 페이지 번호를 URL에 둡니다. 예를 들어 <code>?query=poster&amp;page=2</code>를 공유하면 같은 검색 결과의 2페이지가 열립니다.</dd></div>
        <div><dt>환경설정</dt><dd>다음 방문에도 개인의 화면 구성을 유지해야 한다면 <code>usePreference()</code>로 저장합니다. 편집기의 격자 표시나 Dashboard의 사이드바 접힘이 해당합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="preference-scopes">
      <h2 id="preference-scopes" data-playground-heading tabindex="-1">앱과 화면에 저장 범위 만들기</h2>
      <p>앱 루트에서 <UIAnchor to="/api/provide-preferences"><code>providePreferences()</code></UIAnchor>로 이름 공간과 저장소를 정합니다. 브라우저에서 렌더링하는 Plain Vue와 Vue + Vite 앱은 예제처럼 <code>storage: "local"</code>을 기본으로 써서 새로고침 후에도 설정을 복원할 수 있습니다.</p>
      <p>편집기마다 하위 이름 공간을 만들면 같은 <code>show-grid</code> 키를 써도 두 값은 따로 저장됩니다. 이 문서의 실습에는 <UIAnchor to="/integrations/nuxt#nuxt-preferences">Nuxt 쿠키 저장소</UIAnchor>를 전달해 서버의 첫 화면부터 저장값을 표시합니다.</p>
      <PlaygroundExample id="preferences" title="같은 설정을 화면별로 저장하기"
        description="인쇄 편집기의 격자를 끄면 인쇄 쪽만 바뀝니다. 새로고침해도 두 편집기가 각자 마지막으로 선택한 상태로 시작합니다."
        :sources="scopeSources" wide>
        <NuxtPreferenceExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="preferences-dashboard">
      <h2 id="preferences-dashboard" data-playground-heading tabindex="-1">컴포넌트 모델에 환경설정 연결하기</h2>
      <p>하위 컴포넌트에서 <UIAnchor to="/api/use-preference"><code>usePreference()</code></UIAnchor>로 설정을 읽고 <code>v-model:sidebar-collapsed</code>에 연결합니다. 범위를 만든 컴포넌트에서는 <code>providePreferences()</code>가 반환한 범위에서 직접 읽습니다.</p>
      <PlaygroundExample id="dashboard-preference-source" title="Dashboard 사이드바 접힘 저장하기"
        description="넓은 화면에서 사이드바를 접고 새로고침해 보세요. 접힌 상태로 시작합니다. 사이드바 초기화를 누르면 저장값을 지우고 기본 펼침으로 돌아갑니다."
        :sources="dashboardSources" wide>
        <DashboardPreferenceExample :storage="dashboardStorage" />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="preference-storage">
      <h2 id="preference-storage" data-playground-heading tabindex="-1">저장소와 복원 시점 정하기</h2>
      <p>화면 범위는 부모의 저장소를 상속합니다. 특정 항목에 다른 저장소가 필요하면 그 항목의 <code>storage</code>로 덮어씁니다.</p>
      <dl class="docs-guide-facts">
        <div><dt>메모리</dt><dd>설정 범위가 유지되는 동안 값을 보관합니다. 예를 들어 항목에 <code>storage: false</code>를 지정하면 그 항목은 새로고침할 때 기본값으로 돌아갑니다.</dd></div>
        <div><dt><code>"local"</code> 또는 <code>"session"</code></dt><dd>예를 들어 클라이언트 전용 편집기는 <code>"local"</code>로 패널 너비를 다음 방문까지 기억할 수 있습니다. <code>"session"</code>은 같은 탭의 세션 동안 유지합니다. 두 저장소 모두 마운트 후 복원하므로 서버가 먼저 그린 기본값과 다를 수 있습니다.</dd></div>
        <div><dt>사용자 정의 저장소</dt><dd>SSR 첫 화면에도 저장값이 필요하면 <UIAnchor to="/api/preference-storage"><code>PreferenceStorage</code></UIAnchor>를 연결합니다. 서버는 요청의 쿠키나 서버의 설정값을 읽고, 브라우저는 첫 렌더링에 같은 값을 읽을 수 있어야 합니다.</dd></div>
      </dl>
      <ul class="docs-guide-list">
        <li>저장값이 유효하지 않거나 <code>version</code>이 다르면 기본값을 사용합니다.</li>
        <li>객체를 저장할 때는 변경한 새 객체를 설정값에 할당합니다.</li>
      </ul>
    </section>
  </div>
</template>
