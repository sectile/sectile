<script setup lang="ts">
import { Mail } from '@lucide/vue'

const sent = defineModel<number>({ default: 0 })

function resend() {
  sent.value += 1
}
</script>

<template>
  <UIIntervalActionButton v-slot="{ cooldownIn }" label="인증 메일 다시 보내기"
    :icon="Mail" :cooldown="8" :run="resend" variant="outline">
    <span>인증 메일 다시 보내기</span>
    <span v-if="cooldownIn" aria-hidden="true" class="email-countdown">{{ cooldownIn }}초 후 가능</span>
  </UIIntervalActionButton>
</template>

<style scoped>
.email-countdown {
  font-size: var(--opus-font-size-caption);
  font-variant-numeric: tabular-nums;
}
</style>
