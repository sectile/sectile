<script setup lang="ts">
const selected = defineModel<string | null>("selected", { default: null });

const rows = [['name', 'status'], ['Sectile', '준비됨']]
</script>

<template>
  <UIGrid :rows="rows" v-model="selected" label="선택할 셀">
    <UIGridRow v-for="row in rows" :key="row[0]">
      <UIGridCell v-for="cell in row" :key="cell" :value="cell">{{ cell }}</UIGridCell>
    </UIGridRow>
  </UIGrid>
</template>
