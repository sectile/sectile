<script setup lang="ts">
import { ref } from 'vue'

const subdomain = ref('')
</script>

<template>
  <UITextField v-model="subdomain" label="워크스페이스 주소의 팀 이름" inputmode="url" placeholder="my-team">
    <template #leading>https://</template>
    <template #trailing>.example.com</template>
  </UITextField>
</template>
