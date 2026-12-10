<script setup lang="ts">
import autoImportExample from "../../../examples/installation/src/App.vue?example-source&raw";
import appButtonExample from "../../../examples/installation/custom/src/App.vue?example-source&raw";
import nuxtConfig from "../../../examples/installation/nuxt.config.ts?example-source&raw";
import nuxtAppConfig from "../../../examples/installation/custom/nuxt.config.ts?example-source&raw";
import nuxtStyleConfig from "../../../examples/installation/styles/nuxt.config.ts?example-source&raw";
import preferenceCookie from "../../../examples/preferences/usePreferenceCookie.ts?example-source&raw";
import nuxtPreferenceExample from "../../../examples/preferences/NuxtPreferenceExample.vue?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-playground-heading tabindex="-1">Nuxt 모듈 등록하기</h2>
      <p>Nuxt 4.5 이상에서 사용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="autoImportExample" />
      <p>모듈이 자동 임포트와 기본 스타일을 적용합니다.</p>
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-playground-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>connextableUI.prefix</code>를 지정하면 템플릿 이름과 타입 선언이 함께 바뀝니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtAppConfig" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="app/app.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="nuxt-styles">
      <h2 id="nuxt-styles" data-playground-heading tabindex="-1">쓰는 컴포넌트의 스타일만 불러오기</h2>
      <p>기본으로는 모든 컴포넌트의 스타일이 담긴 <code>styles.css</code>를 불러옵니다. <code>connextableUI.css.components</code>에 앱에서 쓰는 컴포넌트를 적으면 그 컴포넌트에 필요한 규칙만 남깁니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="nuxt.config.ts" :prepared="nuxtStyleConfig" />
      <p>이름은 접두사 없이 씁니다. <code>Popover</code>처럼 묶음 이름을 적으면 <code>PopoverContent</code> 같은 하위 컴포넌트도 포함됩니다. 목록에 없는 컴포넌트를 쓰면 스타일이 빠지고, 없는 이름을 적으면 빌드가 멈춥니다.</p>
      <p><code>ui-</code>로 시작하는 클래스를 직접 쓰는 경우에는 그 클래스를 쓰는 컴포넌트도 목록에 넣어야 합니다.</p>
    </section>

    <section aria-labelledby="nuxt-preferences">
      <h2 id="nuxt-preferences" data-playground-heading tabindex="-1">첫 화면부터 환경설정 적용하기</h2>
      <p><code>useCookie()</code>로 서버와 브라우저의 첫 렌더링에 같은 저장값을 적용합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" filename="usePreferenceCookie.ts" :prepared="preferenceCookie" />
      <PlaygroundCodeBlock class="docs-guide__code" filename="NuxtPreferenceExample.vue" :prepared="nuxtPreferenceExample" />
      <p><UIAnchor to="/design-system/preferences#preferences">화면별 환경설정 예제</UIAnchor></p>
    </section>
  </div>
</template>
