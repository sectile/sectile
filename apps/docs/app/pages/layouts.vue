<script setup lang="ts">
import { layoutExamples } from '~/data/layout-examples'

definePageMeta({ title: '레이아웃', description: '서비스 화면의 탐색과 본문, 편집 화면의 도구와 속성 패널을 배치합니다.' })
prerenderRoutes(layoutExamples.map(example => `/layout-preview/${example.id}`))
</script>

<template>
  <InternalGuideIndex section="layouts" />
</template>
