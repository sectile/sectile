<script setup lang="ts">
import { ref } from 'vue'

defineProps<{ tokenValues: Readonly<Record<string, string>> }>()

const examples = [
  { label: '빠른 전환', token: '--opus-motion-fast' },
  { label: '기본 전환', token: '--opus-motion-standard' },
]
const atEnd = ref(false)
</script>

<template>
  <section aria-labelledby="design-motion">
    <h2 id="design-motion" data-internal-heading tabindex="-1">모션</h2>
    <dl class="design-motion" :data-at-end="atEnd">
      <div v-for="example in examples" :key="example.token" class="design-motion__row">
        <dt :title="example.token">{{ example.label }}</dt>
        <dd class="design-motion__track" aria-hidden="true">
          <span class="design-motion__travel" :style="{ '--duration': `var(${example.token})` }"></span>
        </dd>
        <dd class="design-motion__value"><code>{{ tokenValues[example.token] }}</code></dd>
      </div>
    </dl>
    <UIButton size="sm" variant="outline" @click="atEnd = !atEnd">전환 재생</UIButton>
  </section>
</template>

<style scoped>
.design-motion {
  margin: 0 0 var(--opus-space-md);
}

.design-motion__row {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(1rem, 1fr) 3.5rem;
  align-items: center;
  gap: var(--opus-space-sm);
  min-block-size: var(--opus-control-height-md);
  border-block-start: 1px solid var(--opus-color-divider);
  font-size: var(--opus-font-size-metadata);
}

.design-motion__row:last-child {
  border-block-end: 1px solid var(--opus-color-divider);
}

.design-motion dd {
  margin: 0;
}

.design-motion__value {
  color: var(--opus-color-text-muted);
  font-family: var(--opus-font-mono);
  text-align: end;
}

.design-motion__track {
  --track-height: var(--opus-space-md);
  --travel-direction: 1;

  block-size: var(--track-height);
  border-radius: var(--opus-radius-md);
  background: var(--opus-color-surface-muted);
}

.design-motion__track:dir(rtl) {
  --travel-direction: -1;
}

.design-motion__travel {
  display: block;
  inline-size: calc(100% - var(--track-height));
  transition: transform var(--duration) var(--opus-ease-out);
}

.design-motion__travel::before {
  display: block;
  inline-size: var(--track-height);
  block-size: var(--track-height);
  border-radius: 50%;
  background: var(--opus-color-accent-line);
  content: "";
}

.design-motion[data-at-end="true"] .design-motion__travel {
  transform: translateX(calc(100% * var(--travel-direction)));
}
</style>
