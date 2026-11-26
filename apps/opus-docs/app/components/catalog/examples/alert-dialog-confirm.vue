<script setup lang="ts">
const archived = defineModel<boolean>("archived", { default: false });
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }">
    <UIAlertDialog>
      <UIAlertDialogTrigger>기록 보관</UIAlertDialogTrigger>
      <UIAlertDialogOverlay />
      <UIAlertDialogContent>
        <UIAlertDialogTitle>기록을 보관할까요?</UIAlertDialogTitle>
        <UIAlertDialogDescription>
          이 기록을 활성 목록에서 보관함으로 옮깁니다.
        </UIAlertDialogDescription>
        <template #actions>
          <UIAlertDialogClose as-child><UIButton size="sm" variant="outline">취소</UIButton></UIAlertDialogClose>
          <UIAlertDialogClose as-child><UIButton size="sm" @click="archived = true">보관</UIButton></UIAlertDialogClose>
        </template>
      </UIAlertDialogContent>
    </UIAlertDialog>
    <template #footer>
      <output>{{ archived ? '보관함에 있습니다.' : '활성 목록에 있습니다.' }}</output>
    </template>
  </PlaygroundExample>
</template>
