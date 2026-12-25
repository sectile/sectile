<script setup lang="ts">
const { locale = 'ko-KR' } = defineProps<{ locale?: string }>()

const fee = defineModel<string | null>('fee', { default: '1250000' })
const distance = defineModel<string | null>('distance', { default: '42.195' })
</script>

<template>
  <UIForm>
    <UIFormField label="단체 참가비" name="fee">
      <UINumberField v-model="fee" :format="{ locale, style: 'currency', currency: 'KRW' }" clearable />
    </UIFormField>
    <UIFormField label="코스 거리" name="distance">
      <UINumberField v-model="distance" unit="km" :format="{ locale, minimumFractionDigits: 1 }" />
    </UIFormField>
  </UIForm>
</template>
