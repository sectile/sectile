<script setup lang="ts">
defineProps<{ tokenValues: Readonly<Record<string, string>> }>()

const spacing = [
  { label: '2xs', token: '--opus-space-2xs' },
  { label: 'xs', token: '--opus-space-xs' },
  { label: 'sm', token: '--opus-space-sm' },
  { label: 'md', token: '--opus-space-md' },
  { label: 'lg', token: '--opus-space-lg' },
  { label: 'xl', token: '--opus-space-xl' },
  { label: '2xl', token: '--opus-space-2xl' },
  { label: '3xl', token: '--opus-space-3xl' },
]

const corners = [
  { label: '2xs', token: '--opus-radius-2xs' },
  { label: 'xs', token: '--opus-radius-xs' },
  { label: 'sm', token: '--opus-radius-sm' },
  { label: 'md', token: '--opus-radius-md' },
  { label: 'lg', token: '--opus-radius-lg' },
  { label: '패널', token: '--opus-panel-radius' },
  { label: '캡슐', token: '--opus-radius-full' },
]
</script>

<template>
  <section aria-labelledby="design-geometry">
    <h2 id="design-geometry" data-internal-heading tabindex="-1">간격과 모서리</h2>
    <p>프레임 안쪽 요소는 맞닿는 가장자리에서 같은 간격을 유지합니다. 안쪽 반경은 바깥 반경에서 테두리 두께와 안쪽 여백을 뺀 값입니다.</p>
    <div class="design-geometry">
      <div>
        <h3>간격</h3>
        <dl class="design-geometry__scale">
          <div v-for="item in spacing" :key="item.token">
            <dt :title="item.token">{{ item.label }}</dt>
            <dd>
              <span class="design-geometry__gap" :style="{ gap: `var(${item.token})` }" aria-hidden="true"></span>
              <code>{{ tokenValues[item.token] }}</code>
            </dd>
          </div>
        </dl>
      </div>
      <div>
        <h3>모서리</h3>
        <dl class="design-geometry__scale">
          <div v-for="item in corners" :key="item.token">
            <dt :title="item.token">{{ item.label }}</dt>
            <dd>
              <span class="design-geometry__radius" :style="{ borderRadius: `var(${item.token})` }" aria-hidden="true"></span>
              <code>{{ tokenValues[item.token] }}</code>
            </dd>
          </div>
        </dl>
      </div>
    </div>
  </section>
</template>

<style scoped>
.design-geometry {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  gap: var(--opus-space-xl) var(--opus-space-3xl);
}

.design-geometry h3 {
  margin: 0 0 var(--opus-space-sm);
  font-size: var(--opus-font-size-body);
}

.design-geometry__scale {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 4rem), 1fr));
  gap: var(--opus-space-xs);
  margin: 0;
}

.design-geometry__scale dt {
  font-size: var(--opus-font-size-body-sm);
  font-weight: 650;
}

.design-geometry__scale dd {
  display: grid;
  gap: var(--opus-space-xs);
  margin: var(--opus-space-xs) 0 0;
}

.design-geometry__scale code {
  color: var(--opus-color-text-muted);
  font: var(--opus-font-size-metadata)/var(--opus-line-height-body) var(--opus-font-mono);
  overflow-wrap: anywhere;
}

.design-geometry__gap {
  display: flex;
  inline-size: fit-content;
  block-size: 2.5rem;
  background: var(--opus-color-accent-soft);
}

.design-geometry__gap::before,
.design-geometry__gap::after {
  inline-size: var(--opus-space-md);
  background: var(--opus-color-accent-line);
  content: "";
}

.design-geometry__radius {
  box-sizing: border-box;
  inline-size: 3.25rem;
  max-inline-size: 100%;
  block-size: 2.5rem;
  border: 1px solid var(--opus-color-border-strong);
  background: var(--opus-color-surface-muted);
}
</style>
