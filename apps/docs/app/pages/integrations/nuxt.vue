<script setup lang="ts">
import autoImportExample from '../../../examples/installation/src/App.vue?example-source&raw'
import appButtonExample from '../../../examples/installation/custom/src/App.vue?example-source&raw'
import nuxtConfig from '../../../examples/installation/nuxt.config.ts?example-source&raw'
import nuxtAppConfig from '../../../examples/installation/custom/nuxt.config.ts?example-source&raw'
import nuxtImageConfig from '../../../examples/installation/image/nuxt.config.ts?example-source&raw'
import nuxtStyleConfig from '../../../examples/installation/styles/nuxt.config.ts?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="nuxt">
      <h2 id="nuxt" data-internal-heading tabindex="-1">Nuxt 모듈 등록하기</h2>
      <p>Nuxt 4.5 이상에서 사용합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :prepared="nuxtConfig" />
      <InternalCodeBlock class="internal-guide__code" filename="app/app.vue" :prepared="autoImportExample" />
      <p>모듈이 자동 임포트와 기본 스타일을 적용합니다.</p>
    </section>

    <section aria-labelledby="nuxt-prefix">
      <h2 id="nuxt-prefix" data-internal-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p><code>sectile.prefix</code>를 지정하면 템플릿 이름과 타입 선언이 함께 바뀝니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :prepared="nuxtAppConfig" />
      <InternalCodeBlock class="internal-guide__code" filename="app/app.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="nuxt-styles">
      <h2 id="nuxt-styles" data-internal-heading tabindex="-1">쓰는 컴포넌트의 스타일만 불러오기</h2>
      <p>기본으로는 모든 컴포넌트의 스타일이 담긴 <code>styles.css</code>를 불러옵니다. <code>sectile.css.components</code>에 앱에서 쓰는 컴포넌트를 적으면 그 컴포넌트에 필요한 규칙만 남깁니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :prepared="nuxtStyleConfig" />
      <p>이름은 접두사 없이 씁니다. <code>Popover</code>처럼 묶음 이름을 적으면 <code>PopoverContent</code> 같은 하위 컴포넌트도 포함됩니다. 목록에 없는 컴포넌트를 쓰면 스타일이 빠지고, 없는 이름을 적으면 빌드가 멈춥니다.</p>
      <p><code>opus-</code>로 시작하는 클래스를 직접 쓰는 경우에는 그 클래스를 쓰는 컴포넌트도 목록에 넣어야 합니다.</p>
    </section>

    <section aria-labelledby="nuxt-image">
      <h2 id="nuxt-image" data-internal-heading tabindex="-1">Nuxt Image로 알맞은 크기의 이미지 받기</h2>
      <p>앱에 <code>@nuxt/image</code>를 등록하면 따로 설정하지 않아도 <code>UIImage</code>가 표시할 크기로 줄인 이미지를 받습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="nuxt.config.ts" :prepared="nuxtImageConfig" />
      <p><code>width</code>나 <code>sizes</code>를 지정한 이미지에 적용합니다. <code>srcset</code>을 직접 지정한 이미지와 Nuxt Image에서 허용하지 않은 도메인의 이미지는 원래 주소를 그대로 씁니다. <code>UIAvatar</code>와 <code>UILightbox</code>의 썸네일도 같은 방식으로 받습니다.</p>
      <p>연결하지 않으려면 <code>sectile.nuxtImage</code>를 <code>false</code>로 지정합니다.</p>
    </section>
  </div>
</template>
