<template>
  <UIFileInput label="첨부 파일">
    <template #picker="{ files, dragging }">
      <UIButton variant="outline">
        {{ dragging ? "파일을 놓으세요" : files.length ? "첨부 파일 바꾸기" : "첨부 파일 선택" }}
      </UIButton>
    </template>
  </UIFileInput>
</template>
