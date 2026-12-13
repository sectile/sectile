<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const hintId = useId()
const email = ref('team')
const hasEmailError = computed(
  () => email.value !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value),
)
</script>

<template>
  <div class="opus-field">
    <UITextField v-model="email" label="팀 이메일" :aria-invalid="hasEmailError" :aria-describedby="hintId" />
    <small :id="hintId">
      {{ hasEmailError ? "이메일 형식으로 입력하세요. 예시 team@example.com" : "예시 team@example.com" }}
    </small>
  </div>
</template>
