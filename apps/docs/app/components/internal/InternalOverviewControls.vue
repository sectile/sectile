<script setup lang="ts">
import type { ControlSize } from '@sectile/opus'
import { onMounted, reactive, shallowRef, useTemplateRef } from 'vue'

const sizes = ['xs', 'sm', 'md', 'lg', 'xl'] as const satisfies readonly ControlSize[]

const samples = useTemplateRef<HTMLElement>('samples')
const metrics = shallowRef<Partial<Record<ControlSize, { height: string; radius: string }>>>({})
const controls = reactive({
  xs: { text: '', enabled: false },
  sm: { text: '', enabled: false },
  md: { text: '', enabled: false },
  lg: { text: '', enabled: false },
  xl: { text: '', enabled: false },
})

function reset(size: ControlSize) {
  controls[size].text = ''
  controls[size].enabled = false
}

onMounted(() => {
  const nextMetrics: typeof metrics.value = {}
  for (const size of sizes) {
    const control = samples.value?.querySelector(`[data-overview-size="${size}"] [data-opus-control-size="${size}"]`)
    if (!control) continue
    const style = getComputedStyle(control)
    nextMetrics[size] = {
      height: style.getPropertyValue('--opus-control-size-height').trim(),
      radius: style.getPropertyValue('--opus-control-size-radius').trim(),
    }
  }
  metrics.value = nextMetrics
})
</script>

<template>
  <section aria-labelledby="design-controls">
    <h2 id="design-controls" data-internal-heading tabindex="-1">컨트롤 크기</h2>
    <p>한 줄에 놓는 버튼과 입력창에는 같은 <code>size</code>를 지정하세요. 같은 테마에서 <code>xs</code>, <code>sm</code>, <code>md</code>, <code>lg</code>, <code>xl</code> 각각의 최소 높이가 일치합니다. 표 행과 툴바처럼 촘촘한 곳에는 <code>xs</code>, 화면의 주요 동작에는 <code>xl</code>을 씁니다. 선택 목록은 각 항목에 크기를 적용하며, 여러 줄의 내용은 공간에 맞춰 늘어납니다.</p>
    <div ref="samples" class="design-controls">
      <div
        v-for="size in sizes"
        :key="size"
        class="design-controls__row"
        :data-overview-size="size"
        role="group"
        :aria-labelledby="`design-size-${size}`"
      >
        <div class="design-controls__size">
          <strong :id="`design-size-${size}`">{{ size }}</strong>
          <span v-if="metrics[size]" class="design-controls__metrics">
            <span>높이 <code>{{ metrics[size]?.height }}</code></span>
            <span>모서리 <code>{{ metrics[size]?.radius }}</code></span>
          </span>
        </div>
        <div class="design-controls__sample">
          <UITextField
            v-model="controls[size].text"
            class="design-controls__input"
            :size="size"
            :label="`${size} 이름 입력`"
            placeholder="이름"
          />
          <UISwitch variant="outline" v-model="controls[size].enabled" :size="size" label="사용" />
          <UIButton :size="size" variant="outline" :label="`${size} 초기화`" @click="reset(size)">초기화</UIButton>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.design-controls {
  display: grid;
  border-block-start: 1px solid var(--opus-color-divider);
}

.design-controls__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-sm) var(--opus-space-md);
  padding-block: var(--opus-space-md);
  border-block-end: 1px solid var(--opus-color-divider);
}

.design-controls__size {
  display: grid;
  flex: 1 0 11.75rem;
  gap: var(--opus-space-2xs);
}

.design-controls__size strong {
  font: 650 var(--opus-font-size-body)/var(--opus-line-height-body) var(--opus-font-mono);
}

.design-controls__metrics {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-xs) var(--opus-space-sm);
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-metadata);
}

.design-controls__metrics code {
  font: inherit;
  font-family: var(--opus-font-mono);
}

.design-controls__sample {
  display: flex;
  flex: 3 1 22rem;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--opus-space-2xs) var(--opus-space-sm);
  min-inline-size: 0;
}

.design-controls__sample .design-controls__input {
  flex: 1 1 6rem;
  inline-size: auto;
  min-inline-size: 0;
}

@media (width > 22rem) {
  .design-controls__sample {
    display: grid;
    grid-template-columns: minmax(0, 1fr) max-content max-content;
  }

  .design-controls__sample > :last-child {
    justify-self: end;
  }
}
</style>
