<script setup lang="ts">
import type { NavigationMenuEntry } from '@sectile/opus'

const items: readonly NavigationMenuEntry[] = [
  { id: 'install', label: '설치하기', to: '/installation' },
  {
    id: 'components',
    label: '컴포넌트',
    children: [
      { id: 'button', label: 'Button', to: '/components/button' },
      { id: 'text-field', label: 'TextField', to: '/components/text-field' },
    ],
  },
  { id: 'api', label: 'API 레퍼런스', to: '/api' },
]
</script>

<template>
  <UINavigationMenu :items="items" label="문서 탐색" />
</template>
