<script setup lang="ts">
import { Building2 } from '@lucide/vue'
</script>

<template>
  <ul class="accounts">
    <li>
      <UIAvatar name="모루 꽃집" src="/lightbox/pink-flower.jpg" alt="" size="lg" />
      <span><strong>모루 꽃집</strong><small>판매자</small></span>
    </li>
    <li>
      <UIAvatar name="물류센터" :icon="Building2" shape="square" alt="" size="lg" />
      <span><strong>물류센터</strong><small>작업 공간</small></span>
    </li>
  </ul>
</template>

<style scoped>
.accounts {
  display: grid;
  gap: var(--opus-space-md);
  margin: 0;
  padding: 0;
  list-style: none;
}

.accounts li {
  display: flex;
  align-items: center;
  gap: var(--opus-space-sm);
}

.accounts span { display: grid; }
.accounts strong { font-weight: var(--opus-font-weight-medium); }
.accounts small { color: var(--opus-color-text-muted); font-size: var(--opus-font-size-caption); }
</style>
