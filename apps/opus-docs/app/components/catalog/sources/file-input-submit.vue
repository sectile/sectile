<script setup lang="ts">
const emit = defineEmits<{ submit: [attachment: File | null] }>();

function reportAttachment(attachment: unknown) {
  emit("submit", attachment instanceof File && attachment.name ? attachment : null);
}
</script>

<template>
  <UIForm :submit="({ value }) => reportAttachment(value.attachment)">
    <UIFormField label="검토 문서" name="attachment">
      <UIFileInput />
    </UIFormField>
    <UIFormSubmit>제출</UIFormSubmit>
  </UIForm>
</template>
