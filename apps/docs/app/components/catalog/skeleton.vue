<template>
  <div class="profile">
    <UISkeleton shape="circle" size="lg" />
    <UISkeleton :lines="2" />
    <UISkeleton shape="block" class="profile__picture" />
  </div>
</template>

<style scoped>
.profile {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: var(--opus-space-md);
}

.profile__picture {
  grid-column: 1 / -1;
  block-size: 8rem;
}
</style>
