<script setup lang="ts">
const expanded = defineModel<boolean>("expanded", { required: true });
const emit = defineEmits<{ "select:project": [context: { readonly value: string }] }>();
const projects = ["봄 캠페인", "제품 안내서"];
</script>

<template>
  <UIDisclosure v-model="expanded">
    <UIDisclosureTrigger size="sm">프로젝트 선택</UIDisclosureTrigger>
    <UIDisclosureContent>
      <div class="ui-field">
        <UIButton v-for="project in projects" :key="project" size="sm" @click="emit('select:project', { value: project })">
          {{ project }}
        </UIButton>
      </div>
    </UIDisclosureContent>
  </UIDisclosure>
</template>
