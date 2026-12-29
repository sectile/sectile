<script setup lang="ts">
import vueSetup from '../../../examples/installation/src/main.ts?example-source&raw'
import autoImportExample from '../../../examples/installation/src/App.vue?example-source&raw'
import vueAppSetup from '../../../examples/installation/custom/src/main.ts?example-source&raw'
import appButtonExample from '../../../examples/installation/custom/src/App.vue?example-source&raw'
import directImportExample from '../../../examples/installation/direct/src/App.vue?example-source&raw'
import imageSetup from '../../../examples/installation/image/src/main.ts?example-source&raw'
import routerSetup from '../../../examples/installation/router/src/main.ts?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="vue">
      <h2 id="vue" data-internal-heading tabindex="-1">모든 컴포넌트 등록하기</h2>
      <p>앱 번들에 라이브러리 전체가 들어갑니다. Vite를 쓰는 앱은 <UIAnchor to="/integrations/vite" underline="hover">자동 임포트</UIAnchor>로 쓰는 컴포넌트만 담을 수 있습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="vueSetup" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="autoImportExample" />
    </section>

    <section aria-labelledby="vue-prefix">
      <h2 id="vue-prefix" data-internal-heading tabindex="-1">컴포넌트 접두사 바꾸기</h2>
      <p>같은 접두사를 플러그인과 <code>VueComponentRegistration</code>에 전달합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="vueAppSetup" />
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="appButtonExample" />
    </section>

    <section aria-labelledby="vue-direct-import">
      <h2 id="vue-direct-import" data-internal-heading tabindex="-1">컴포넌트와 타입 직접 가져오기</h2>
      <p>앱 진입점에 <code>@sectile/opus/styles.css</code>를 연결합니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/App.vue" :prepared="directImportExample" />
    </section>

    <section aria-labelledby="vue-router">
      <h2 id="vue-router" data-internal-heading tabindex="-1">Vue Router 링크 연결하기</h2>
      <p><code>UIButton</code>, <code>UIAnchor</code>, <code>UIMenuItem</code>처럼 이동할 주소를 받는 컴포넌트가 페이지를 새로 불러오지 않고 앱 안에서 이동합니다. 컴포넌트를 가져오는 방법과 관계없이 등록하며, 번들에 컴포넌트를 더하지 않습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="routerSetup" />
      <p>다른 사이트의 주소, <code>external</code>을 지정한 주소, 새 창으로 여는 주소는 일반 링크로 엽니다.</p>
    </section>

    <section aria-labelledby="vue-image">
      <h2 id="vue-image" data-internal-heading tabindex="-1">이미지 크기를 바꾸는 서비스 연결하기</h2>
      <p>이미지의 크기를 바꿔 주는 서비스가 있으면 주소와 너비를 받아 그 너비의 주소를 돌려주는 함수를 <code>imageURL</code>로 전달합니다. <code>UIImage</code>가 표시할 크기로 줄인 이미지를 받습니다.</p>
      <InternalCodeBlock class="internal-guide__code" filename="src/main.ts" :prepared="imageSetup" />
      <p><code>width</code>나 <code>sizes</code>를 지정한 이미지에 적용합니다. <code>srcset</code>을 직접 지정한 이미지는 그대로 두며, 함수가 받은 주소를 그대로 돌려주면 원래 주소를 씁니다. <code>UIAvatar</code>와 <code>UILightbox</code>의 썸네일도 같은 방식으로 받습니다. <code>link</code>와 함께 전달할 수 있습니다.</p>
    </section>
  </div>
</template>
