<script setup lang="ts">

const recipes = [
  { name: '된장찌개', steps: ['멸치 육수를 낸다.', '된장을 풀어 끓인다.', '애호박과 두부를 넣는다.', '청양고추를 썬다.', '대파를 올려 마무리한다.'] },
  { name: '김치볶음밥', steps: ['김치를 잘게 썬다.', '파기름을 낸다.', '김치를 볶는다.', '밥을 넣고 섞는다.', '달걀 프라이를 올린다.'] },
  { name: '감자조림', steps: ['감자를 깍둑썰기한다.', '물에 담가 전분을 뺀다.', '간장 양념을 붓는다.', '약불에서 졸인다.', '참깨를 뿌린다.'] },
  { name: '잔치국수', steps: ['멸치 육수를 낸다.', '애호박을 볶는다.', '달걀 지단을 부친다.', '소면을 삶아 헹군다.', '고명을 올린다.'] },
  { name: '시금치나물', steps: ['시금치를 다듬는다.', '소금물에 데친다.', '찬물에 헹궈 짠다.', '국간장과 참기름을 넣는다.', '깨를 뿌려 무친다.'] },
  { name: '계란말이', steps: ['달걀을 곱게 푼다.', '다진 채소를 섞는다.', '팬에 얇게 붓는다.', '한쪽부터 돌돌 만다.', '식힌 뒤 썬다.'] },
]

// Each card shows the first one to five steps of its recipe, so the cards have different heights.
const cards = Array.from({ length: 1000 }, (_, index) => {
  const recipe = recipes[index % recipes.length]!
  return { id: `recipe-${index}`, name: recipe.name, steps: recipe.steps.slice(0, 1 + index % 5) }
})
</script>

<template>
  <UIVirtualMasonry
    :items="cards"
    :get-i-d="(card: typeof cards[number]) => card.id"
    :initial-viewport="{ x: 0, y: 0, width: 708, height: 270 }"
    :lanes="3" :lane-gap="8"
    :estimate-item-size="card => 39 + card.steps.length * 21"
    :item-gap="8"
    aria-label="레시피 카드"
  >
    <template #item="{ value: card }">
      <article>
        <strong>{{ card.name }}</strong>
        <div v-for="step in card.steps" :key="step">{{ step }}</div>
      </article>
    </template>
  </UIVirtualMasonry>
</template>
