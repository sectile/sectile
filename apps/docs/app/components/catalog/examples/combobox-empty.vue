<script setup lang="ts">

const teams = [
  { value: 'design', label: '디자인' },
  { value: 'frontend', label: '프런트엔드' },
  { value: 'backend', label: '백엔드' },
]
</script>

<template>
  <UICombobox
    :options="teams"
    label="팀 이름"
    placeholder="팀 이름 검색"
    default-input-value="마케팅"
    empty-label="일치하는 팀이 없어요. 다른 팀 이름을 입력해 보세요."
  />
</template>
