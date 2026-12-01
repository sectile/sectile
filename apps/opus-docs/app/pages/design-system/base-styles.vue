<script setup lang="ts">
import baseStyles from "../../../../../packages/ui/src/styles/base.css?example-source&raw";
</script>

<template>
  <div class="docs-guide">
    <section aria-labelledby="base-style-rules">
      <h2 id="base-style-rules" data-playground-heading tabindex="-1">기본 스타일 확인하기</h2>
      <p><code>@connextable/ui/styles.css</code>에 포함된 <code>ui.base</code> 레이어가 앱 전체에 적용됩니다. 기본값을 바꾸려면 CSS 레이어 밖에 앱 스타일을 작성합니다.</p>
      <PlaygroundCodeBlock class="docs-guide__code" style="--playground-code-max-block-size: none"
        filename="base.css" :prepared="baseStyles" />
    </section>
  </div>
</template>
