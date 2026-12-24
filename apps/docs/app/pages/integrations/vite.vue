<script setup lang="ts">
import autoImportExample from '../../../examples/installation/src/App.vue?example-source&raw'
import appButtonExample from '../../../examples/installation/custom/src/App.vue?example-source&raw'
import runViteCommand from '../../../examples/installation/run-vite.sh?example-source&raw'
import viteConfig from '../../../examples/installation/vite.config.ts?example-source&raw'
import viteAppConfig from '../../../examples/installation/custom/vite.config.ts?example-source&raw'
import viteStyleConfig from '../../../examples/installation/styles/vite.config.ts?example-source&raw'
import viteTypeScriptConfig from '../../../examples/installation/tsconfig.app.json?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="vite">
      <h2 id="vite" data-internal-heading tabindex="-1">Vite 플러그인 등록하기</h2>
      <p>Vite 7.3.x 또는 8.x에서 사용합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="vite.config.ts" :prepared="viteConfig" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="autoImportExample" />
      <p>플러그인이 자동 임포트와 기본 스타일을 적용합니다.</p>
      <p><UIAnchor to="/integrations/vue#vue-router" underline="hover">Vue Router 링크 연결하기</UIAnchor></p>
      <p><UIAnchor to="/integrations/webview" underline="hover">브라우저와 WebView에서 실행하기</UIAnchor></p>
    </section>

    <section aria-labelledby="vite-typescript">
      <h2 id="vite-typescript" data-internal-heading tabindex="-1">TypeScript 선언 파일 연결하기</h2>
      <p>Vite를 한 번 실행하면 프로젝트 루트에 <code>sectile-opus.d.ts</code>가 생성됩니다.</p>
      <InternalCodeBlock class="internal-guide__code" :prepared="runViteCommand" />
      <p>생성된 선언 파일을 앱의 TypeScript <code>include</code>에 추가합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="tsconfig.app.json" :prepared="viteTypeScriptConfig" />
    </section>

    <section aria-labelledby="vite-prefix">
      <h2 id="vite-prefix" data-internal-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p>Vite 플러그인의 <code>prefix</code>를 바꾸면 템플릿 이름과 생성되는 타입 선언이 함께 바뀝니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="vite.config.ts" :prepared="viteAppConfig" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="appButtonExample" />
      <p>컴포저블과 유틸리티는 공개 이름으로 호출합니다.</p>
    </section>

    <section aria-labelledby="vite-styles">
      <h2 id="vite-styles" data-internal-heading tabindex="-1">쓰는 컴포넌트의 스타일만 불러오기</h2>
      <p>기본으로는 모든 컴포넌트의 스타일이 담긴 <code>styles.css</code>를 불러옵니다. <code>css.components</code>에 앱에서 쓰는 컴포넌트를 적으면 그 컴포넌트에 필요한 규칙만 남깁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="vite.config.ts" :prepared="viteStyleConfig" />
      <p>이름은 접두사 없이 씁니다. <code>Popover</code>처럼 묶음 이름을 적으면 <code>PopoverContent</code> 같은 하위 컴포넌트도 포함됩니다. 목록에 없는 컴포넌트를 쓰면 스타일이 빠지고, 없는 이름을 적으면 빌드가 멈춥니다.</p>
      <p><code>opus-</code>로 시작하는 클래스를 직접 쓰는 경우에는 그 클래스를 쓰는 컴포넌트도 목록에 넣어야 합니다.</p>
    </section>
  </div>
</template>
