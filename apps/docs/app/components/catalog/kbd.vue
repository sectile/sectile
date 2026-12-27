<template>
  <dl class="shortcuts">
    <div><dt>명령 검색</dt><dd><UIKbd shortcut="Mod+K" /></dd></div>
    <div><dt>실행 취소</dt><dd><UIKbd shortcut="Mod+Z" /></dd></div>
    <div><dt>다시 실행</dt><dd><UIKbd shortcut="Mod+Shift+Z" /></dd></div>
    <div><dt>보내기</dt><dd><UIKbd shortcut="Enter" /></dd></div>
  </dl>
</template>

<style scoped>
.shortcuts {
  display: grid;
  gap: var(--opus-space-sm);
  inline-size: min(100%, 14rem);
  margin: 0;
}

.shortcuts div {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.shortcuts dd { margin: 0; }
</style>
