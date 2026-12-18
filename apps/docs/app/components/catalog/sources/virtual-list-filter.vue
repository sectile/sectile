<script lang="ts">
export const recordCount = 600
</script>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

const cities = [
  { name: '서울', areas: ['강서', '송파', '구로', '성동', '마포', '노원', '은평', '강동', '금천', '중랑'] },
  { name: '부산', areas: ['강서', '사상', '해운대', '금정', '기장', '사하', '동래', '연제', '수영', '영도'] },
  { name: '인천', areas: ['남동', '부평', '계양', '연수', '미추홀', '송도', '청라', '검단', '영종', '강화'] },
  { name: '대전', areas: ['유성', '대덕', '둔산', '신탄진', '관저', '노은', '도안', '오정', '가양', '판암'] },
  { name: '광주', areas: ['광산', '하남', '첨단', '송정', '평동', '수완', '상무', '운암', '봉선', '효천'] },
  { name: '대구', areas: ['달서', '성서', '수성', '안심', '달성', '서대구', '대명', '칠곡', '동촌', '현풍'] },
]

const kinds = ['물류센터', '배송캠프', '집하장', '분류센터', '허브']

// Six cities with ten areas each, five kinds of site per area, and a second site of each kind.
const records = Array.from({ length: recordCount }, (_, index) => {
  const city = cities[index % cities.length]!
  const second = index >= recordCount / 2 ? ' 2' : ''
  return {
    id: index + 1,
    name: `${city.name} ${city.areas[Math.floor(index / cities.length) % 10]} ${kinds[Math.floor(index / 60) % kinds.length]}${second}`,
  }
})

const search = ref('')

const matches = computed(() => records.filter(record => record.name.includes(search.value.trim())))

const matchCount = defineModel<number>('matchCount', { default: recordCount })

watch(matches, results => { matchCount.value = results.length })
</script>

<template>
  <div class="virtual-filter">
    <UISearchField v-model="search" size="sm" label="물류 지점 검색" placeholder="도시나 지역 이름" />
    <UIVirtualList :items="matches" :get-i-d="item => item.id" :item-size="42" :initial-viewport="{ x: 0, y: 0, width: 724, height: 286 }" aria-label="물류 지점 검색 결과">
      <template #item="{ value }">{{ value.name }}</template>
      <template #empty><p class="virtual-filter__empty">일치하는 물류 지점이 없습니다.</p></template>
    </UIVirtualList>
  </div>
</template>

<style scoped>
.virtual-filter {
  display: grid;
  gap: var(--opus-space-sm);
}

.virtual-filter__empty {
  padding: var(--opus-space-md);
  color: var(--opus-color-text-muted);
}
</style>
