<script setup lang="ts">
import { type CheckboxValue } from '@sectile/opus'
import { computed, reactive } from 'vue'

const regions = [
  '서울', '도쿄', '오사카', '싱가포르', '뭄바이', '시드니', '프랑크푸르트', '런던',
  '파리', '스톡홀름', '버지니아', '오하이오', '오리건', '캘리포니아', '캐나다 중부', '상파울루',
]
const checkedRegions = reactive<Record<string, CheckboxValue>>(
  Object.fromEntries(regions.map(region => [region, region === '서울'])),
)
const selectedCount = computed(() => regions.filter(region => checkedRegions[region] === true).length)
</script>

<template>
  <UIPopover :side-offset="10">
    <UIPopoverTrigger as-child><UIButton variant="outline">배포 리전 ({{ selectedCount }}개)</UIButton></UIPopoverTrigger>
    <UIPopoverPortal>
      <UIPopoverContent panel-width="16rem">
        <UIPopoverArrow />
        <UIPopoverTitle>배포 리전 선택</UIPopoverTitle>
        <div class="region-list" role="group" aria-label="배포 리전">
          <UICheckbox
            v-for="region in regions" :key="region" v-model="checkedRegions[region]" :label="region"
          />
        </div>
        <template #actions>
          <UIPopoverClose as-child><UIButton size="sm">완료</UIButton></UIPopoverClose>
        </template>
      </UIPopoverContent>
    </UIPopoverPortal>
  </UIPopover>
</template>

<style scoped>
.region-list {
  display: grid;
  gap: var(--opus-space-xs);
}
</style>
