<script setup lang="ts">
import { ref } from 'vue'

const themes = [
  { value: 'light', label: '밝게' },
  { value: 'dark', label: '어둡게' },
  { value: 'system', label: '시스템' },
]
const languages = [
  { value: 'ko', label: '한국어' },
  { value: 'en', label: 'English' },
]
const theme = ref<string | null>('system')
const language = ref<string | null>('ko')
const sound = ref(true)
</script>

<template>
  <div>
    <UIFormField label="화면 모드" description="시스템은 기기의 설정을 따릅니다." layout="row">
      <UIRadioGroup v-model="theme" variant="segmented" :options="themes" />
    </UIFormField>
    <UIFormField label="언어" layout="row">
      <UISelect v-model="language" :options="languages" />
    </UIFormField>
    <UIFormField label="알림 소리" description="새 메시지가 오면 소리로 알립니다." layout="row">
      <UISwitch v-model="sound" />
    </UIFormField>
  </div>
</template>
