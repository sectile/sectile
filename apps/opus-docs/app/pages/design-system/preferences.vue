<script setup lang="ts">
import PreferenceScopesExample from "~/components/examples/PreferenceScopesExample.vue";
import scopeSources from "~/components/examples/PreferenceScopesExample.vue?example-files&raw";
import dashboardSources from "../../../examples/preferences/App.vue?example-files&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="state-ownership">
      <h2 id="state-ownership" data-playground-heading tabindex="-1">상태의 위치 정하기</h2>
      <dl class="docs-guide-facts">
        <div><dt>컴포넌트 상태</dt><dd>화면을 조작하는 동안 필요한 메뉴 열림이나 드래그 진행 상태입니다.</dd></div>
        <div><dt>URL 상태</dt><dd>주소를 공유하거나 뒤로 가도 재현할 탭, 검색 조건, 페이지 번호입니다.</dd></div>
        <div><dt>환경설정</dt><dd>다음 방문에도 유지할 사이드바 접힘, 패널 너비, 눈금자 표시입니다.</dd></div>
      </dl>
    </section>

    <section aria-labelledby="preference-scopes">
      <h2 id="preference-scopes" data-playground-heading tabindex="-1">앱과 화면에 저장 범위 만들기</h2>
      <p>앱 루트에서 <UIAnchor to="/api/provide-preferences"><code>providePreferences()</code></UIAnchor>로 이름 공간과 기본 저장소를 정합니다. 화면마다 이름 공간을 추가하면 같은 키를 써도 값은 따로 저장됩니다.</p>
      <PlaygroundExample id="preferences" title="범위별로 설정 저장하기"
        description="한 편집기의 격자 표시를 바꾼 뒤 페이지를 새로고침하면 그 편집기의 선택이 복원됩니다."
        :sources="scopeSources" wide>
        <PreferenceScopesExample />
      </PlaygroundExample>
    </section>

    <section aria-labelledby="preferences-dashboard">
      <h2 id="preferences-dashboard" data-playground-heading tabindex="-1">Dashboard 사이드바 상태 저장하기</h2>
      <p>하위 컴포넌트에서는 <UIAnchor to="/api/use-preference"><code>usePreference()</code></UIAnchor>로 값을 읽습니다. 범위를 만든 컴포넌트에서는 <code>providePreferences()</code>가 돌려준 범위에서 호출합니다.</p>
      <PlaygroundExample id="dashboard-preference-source" title="기존 모델에 저장값 연결하기"
        description="설정값을 v-model:sidebar-collapsed에 연결합니다. 초기화하면 저장값을 지우고 기본 펼침으로 돌아갑니다."
        :sources="dashboardSources" />
    </section>

    <section aria-labelledby="preference-storage">
      <h2 id="preference-storage" data-playground-heading tabindex="-1">저장소와 복원 시점 정하기</h2>
      <p>항목의 <code>storage</code>가 범위 설정보다 우선합니다. 화면 범위의 설정을 생략하면 부모 범위의 저장소를 따릅니다.</p>
      <dl class="docs-guide-facts">
        <div><dt>메모리</dt><dd>저장소를 지정하지 않거나 <code>false</code>를 설정하면 범위가 유지되는 동안 값을 보관합니다.</dd></div>
        <div><dt>브라우저 저장소</dt><dd><code>"local"</code>과 <code>"session"</code>은 브라우저에서 컴포넌트가 마운트된 뒤 저장값을 복원합니다.</dd></div>
        <div><dt>사용자 정의 저장소</dt><dd><UIAnchor to="/api/preference-storage"><code>PreferenceStorage</code></UIAnchor>로 쿠키 같은 저장소를 연결할 수 있습니다. SSR의 첫 화면부터 값을 맞추려면 서버와 브라우저에서 같은 초기값을 읽습니다.</dd></div>
      </dl>
      <ul class="docs-guide-list">
        <li>저장값이 유효하지 않거나 <code>version</code>이 다르면 기본값을 사용합니다.</li>
        <li>객체를 저장할 때는 변경한 새 객체를 설정값에 할당합니다.</li>
      </ul>
    </section>
  </div>
</template>
