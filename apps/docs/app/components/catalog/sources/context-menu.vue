<script setup lang="ts">
import { defineComponentHandlers } from '@sectile/opus'
import { Star } from '@lucide/vue'
import { ref } from 'vue'

const items = ['첫 번째 항목', '두 번째 항목']

const commands = [{ id: 'mark', parentID: null }]
const marked = ref(new Set<string>())
const status = defineModel<string>('status', { default: '실행한 명령 없음' })

function itemHandlers(item: string) {
  return defineComponentHandlers('ContextMenu', {
    invoke(value) {
      if (value !== 'mark') return
      const removed = marked.value.delete(item)
      if (!removed) marked.value.add(item)
      status.value = `${item}의 표시 ${removed ? '해제' : '추가'}`
    },
  })
}
</script>

<template>
  <ul class="context-targets" aria-label="컨텍스트 메뉴 대상">
    <li v-for="item in items" :key="item">
      <UIContextMenu :items="commands" :label="`${item} 메뉴`" v-bind="itemHandlers(item)">
        <UIContextMenuTrigger as-child>
          <div tabindex="0" aria-keyshortcuts="Shift+F10" class="context-target">
            <span>{{ item }}</span>
            <UIBadge v-if="marked.has(item)" tone="accent">표시됨</UIBadge>
          </div>
        </UIContextMenuTrigger>
        <UIContextMenuContent>
          <UIMenuItem value="mark" :icon="Star">{{ marked.has(item) ? "표시 해제" : "표시 추가" }}</UIMenuItem>
        </UIContextMenuContent>
      </UIContextMenu>
    </li>
  </ul>
</template>

<style scoped>
.context-targets {
  display: grid;
  gap: var(--opus-space-xs);
  inline-size: min(100%, 22rem);
  margin: 0;
  padding: 0;
  list-style: none;
}

.context-target {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-sm) var(--opus-space-md);
  border: 1px solid var(--opus-color-border);
  border-radius: var(--opus-radius-sm);
  background: var(--opus-color-surface);
}

.context-target:hover {
  background: var(--opus-color-surface-hover);
}
</style>
