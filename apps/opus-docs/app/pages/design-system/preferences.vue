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
        <div><dt>컴포넌트 상태</dt><dd>현재 조작에만 쓰는 값은 <code>ref()</code>에 둡니다.</dd></div>
        <div><dt>URL 상태</dt><dd>링크로 공유할 검색어, 필터, 페이지 번호를 URL에 둡니다.</dd></div>
        <div><dt>환경설정</dt><dd>다음 방문에도 유지할 개인 설정은 <code>usePreference()</code>로 저장합니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="preference-scopes">
      <h2 id="preference-scopes" data-playground-heading tabindex="-1">앱과 화면에 저장 범위 만들기</h2>
      <p><code>providePreferences()</code>로 이름 공간과 저장소를 지정합니다. <UIAnchor to="/api/provide-preferences">저장 범위 API</UIAnchor></p>
      <PlaygroundExample id="preferences" title="같은 설정을 화면별로 저장하기"
        description="같은 `show-grid` 키도 하위 이름 공간마다 따로 저장됩니다."
        :sources="scopeSources" wide>
        <NuxtPreferenceExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="preferences-dashboard">
      <h2 id="preferences-dashboard" data-playground-heading tabindex="-1">컴포넌트 모델에 환경설정 연결하기</h2>
      <p>하위 컴포넌트는 <code>usePreference()</code>로, 범위를 만든 컴포넌트는 반환된 범위에서 값을 읽습니다. <UIAnchor to="/api/use-preference">환경설정 API</UIAnchor></p>
      <PlaygroundExample id="dashboard-preference-source" title="Dashboard 사이드바 접힘 저장하기"
        description="사이드바의 접힘 상태를 저장하고, 초기화하면 기본값으로 돌아갑니다."
        :sources="dashboardSources" wide>
        <DashboardPreferenceExample :storage="dashboardStorage" />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="preference-storage">
      <h2 id="preference-storage" data-playground-heading tabindex="-1">저장소와 복원 시점 정하기</h2>
      <p>항목은 부모 범위의 저장소를 상속합니다. 항목별로 <code>storage</code>를 지정할 수 있습니다.</p>
      <dl class="docs-guide-facts">
        <div><dt><code>false</code></dt><dd>메모리에만 보관하며 새로고침하면 기본값으로 돌아갑니다.</dd></div>
        <div><dt><code>"local"</code></dt><dd>다음 방문에도 유지하며 마운트 후 복원합니다.</dd></div>
        <div><dt><code>"session"</code></dt><dd>같은 탭의 세션 동안 유지하며 마운트 후 복원합니다.</dd></div>
        <div><dt><UIAnchor to="/api/preference-storage">사용자 정의 저장소</UIAnchor></dt><dd>SSR 첫 화면부터 적용하려면 서버와 브라우저에 같은 초기값을 제공합니다. <UIAnchor to="/integrations/nuxt#nuxt-preferences">Nuxt 쿠키 예제</UIAnchor></dd></div>
      </dl>
      <ul class="docs-guide-list">
        <li>저장값이 유효하지 않거나 <code>version</code>이 다르면 기본값을 사용합니다.</li>
        <li>객체를 저장할 때는 변경한 새 객체를 설정값에 할당합니다.</li>
      </ul>
    </section>
  </div>
</template>
