<script setup lang="ts">
import { ref } from 'vue'

const name = ref('')
</script>

<template>
  <UIForm>
    <UIFormField name="name" label="표시 이름" description="다른 사용자에게 표시되는 이름입니다.">
      <UITextField v-model="name" />
    </UIFormField>
  </UIForm>
</template>
