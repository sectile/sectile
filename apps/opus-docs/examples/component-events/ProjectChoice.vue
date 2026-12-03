<script setup lang="ts">
const expanded = defineModel<boolean>("expanded", { required: true });
const emit = defineEmits<{ "select:project": [context: { readonly value: string }] }>();
const projects = ["봄 캠페인", "제품 안내서"];
</script>

<template>
  <div class="ui-field">
    <UIButton size="sm" :aria-expanded="expanded" @click="expanded = !expanded">
      프로젝트 선택
    </UIButton>
    <div v-if="expanded" class="ui-field">
      <UIButton v-for="project in projects" :key="project" size="sm" @click="emit('select:project', { value: project })">
        {{ project }}
      </UIButton>
    </div>
  </div>
</template>
