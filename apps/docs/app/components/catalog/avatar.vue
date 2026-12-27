<script setup lang="ts">
const members = ['김서연', '이준호', 'Mina Park', '박도윤']
</script>

<template>
  <div class="members">
    <UIAvatar v-for="name in members" :key="name" :name="name" />
  </div>
</template>

<style scoped>
.members {
  display: flex;
  flex-wrap: wrap;
  gap: var(--opus-space-sm);
}
</style>
