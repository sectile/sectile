<script setup lang="ts">
import { UIEditable, UIEditableArea, UIEditableInput, UIEditablePreview, UIFieldClear } from "@connextable/ui";
import { ref } from "vue";

const name = ref("인쇄 작업 안내");
</script>

<template>
  <UIEditable v-slot="{ value }" v-model="name" label="문서 이름" clearable clear-label="문서 이름 지우기">
    <UIEditableArea as-child>
      <span>
        <UIEditablePreview as="button" type="button">{{ value || "이름 입력" }}</UIEditablePreview>
        <UIEditableInput placeholder="이름 입력" />
        <UIFieldClear text />
      </span>
    </UIEditableArea>
  </UIEditable>
</template>
