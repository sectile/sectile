<script setup lang="ts">
import { Bell, Mail } from "@lucide/vue";
import { ref } from "vue";

const comments = ref(true);
const weeklyEmail = ref(false);
</script>

<template>
  <div class="notification-settings">
    <UISwitch v-model="comments" variant="card" :icon="Bell" label="댓글 알림" />
    <UISwitch v-model="weeklyEmail" variant="card" :icon="Mail" label="주간 이메일" />
  </div>
</template>

<style scoped>
.notification-settings {
  display: grid;
  gap: var(--ui-space-xs);
  inline-size: min(100%, 24rem);
}
</style>
