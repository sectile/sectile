<template>
  <div class="opus-dashboard-navbar">
    <div v-if="$slots['leading']" class="opus-dashboard-navbar__leading">
      <slot name="leading" />
    </div>
    <div v-if="$slots['default']" class="opus-dashboard-navbar__content">
      <slot />
    </div>
    <div v-if="$slots['trailing']" class="opus-dashboard-navbar__trailing">
      <slot name="trailing" />
    </div>
  </div>
</template>

<style scoped>
.opus-dashboard-navbar {
  min-block-size: var(--opus-dashboard-navbar-height, 3.5rem);
  box-sizing: border-box;
  padding: var(--opus-space-sm) var(--opus-dashboard-bar-padding-inline, var(--opus-space-xl));
}

.opus-dashboard-navbar__content {
  flex: 1 1 10rem;
  min-inline-size: 0;
  overflow-wrap: anywhere;
}

.opus-dashboard-navbar__leading,
.opus-dashboard-navbar__trailing {
  min-inline-size: 0;
}

.opus-dashboard-navbar__trailing {
  margin-inline-start: auto;
}
</style>
