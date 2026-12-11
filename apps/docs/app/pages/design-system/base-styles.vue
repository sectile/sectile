<script setup lang="ts">
import baseStyles from '@sectile/opus/base.css?example-source&raw'
</script>

<template>
  <div class="internal-guide">
    <section aria-labelledby="base-style-rules">
      <h2 id="base-style-rules" data-internal-heading tabindex="-1">기본 스타일 확인하기</h2>
      <p><code>@sectile/opus/styles.css</code>의 <code>opus.base</code> 기본값은 레이어 밖의 앱 스타일로 덮어씁니다.</p>
      <InternalCodeBlock class="internal-guide__code" style="--internal-code-max-block-size: none"
        filename="base.css" :prepared="baseStyles" />
    </section>
  </div>
</template>
