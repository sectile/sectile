<template>
  <UIForm layout="horizontal">
    <UIFormField name="displayName" label="표시 이름" required>
      <UIInput />
    </UIFormField>
    <UIFormField name="notes" label="검토 메모">
      <UIInput multiline />
    </UIFormField>
  </UIForm>
</template>
