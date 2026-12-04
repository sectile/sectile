<script setup lang="ts">
defineProps<{
  options?: {
    size?: "sm" | "md" | "lg";
    variant?: "outline" | "soft";
    clearable?: boolean;
    clearLabel?: string;
    readonly?: boolean;
    disabled?: boolean;
    multiline?: boolean;
    rows?: number;
    label?: string;
    placeholder?: string;
    "aria-invalid"?: "true";
  };
}>();
const text = defineModel<string>({ default: "디자인 시스템" });
</script>

<template>
  <UIInput v-model="text" label="프로젝트 이름" placeholder="이름을 입력하세요" v-bind="options" />
</template>
