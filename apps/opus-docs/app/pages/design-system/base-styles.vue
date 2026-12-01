<script setup lang="ts">
import vueBaseStyles from "../../../examples/installation/base-styles/main.ts?example-source&raw";
import nuxtBaseStyles from "../../../examples/installation/base-styles/nuxt.config.ts?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="style-entrypoints">
      <h2 id="style-entrypoints" data-playground-heading tabindex="-1">스타일시트 고르기</h2>
      <dl class="docs-guide-facts">
        <div>
          <dt>Connextable UI 컴포넌트</dt>
          <dd><code>@connextable/ui/styles.css</code></dd>
          <dd>컴포넌트 스타일과 디자인 토큰을 불러옵니다. Nuxt 모듈과 Vite 플러그인은 기본 설정에서 자동으로 연결합니다.</dd>
        </div>
        <div>
          <dt>앱 전체의 브라우저 기본값</dt>
          <dd><code>@connextable/ui/base.css</code></dd>
          <dd>아래 브라우저 기본값을 맞추고 싶을 때 추가합니다. 이미 앱에서 같은 규칙을 적용한다면 기존 스타일시트를 사용하면 됩니다.</dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="base-style-rules">
      <h2 id="base-style-rules" data-playground-heading tabindex="-1">기본 스타일이 바꾸는 것</h2>
      <ul class="docs-guide-list">
        <li>요소와 <code>::before</code>, <code>::after</code>는 너비와 높이에 패딩과 테두리를 포함하는 <code>border-box</code>를 사용합니다.</li>
        <li><code>body</code>, 기본 폼 컨트롤, 파일 선택 버튼의 바깥 여백을 없앱니다.</li>
        <li>기본 폼 컨트롤과 파일 선택 버튼은 부모의 글꼴, 글자 간격, 텍스트 색을 따릅니다.</li>
        <li>비활성화된 기본 폼 컨트롤에 <code>not-allowed</code> 커서를 표시합니다.</li>
      </ul>
      <p>규칙은 <code>ui.base</code> 레이어에 들어갑니다. 앱의 레이어 밖 스타일로 필요한 기본값을 덮어쓸 수 있습니다.</p>
    </section>

    <section aria-labelledby="base-style-setup">
      <h2 id="base-style-setup" data-playground-heading tabindex="-1">앱에 기본 스타일 적용하기</h2>
      <div class="docs-guide-choices">
        <div>
          <h3>Vue 앱</h3>
          <p>앱 진입점의 CSS 임포트에 한 줄 추가합니다.</p>
          <PlaygroundCodeBlock class="docs-guide__code" filename="src/main.ts" :prepared="vueBaseStyles" />
        </div>
        <div>
          <h3>Nuxt</h3>
          <p>기존 <code>css</code> 배열에 경로를 추가합니다.</p>
          <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtBaseStyles" />
        </div>
      </div>
    </section>
  </div>
</template>
