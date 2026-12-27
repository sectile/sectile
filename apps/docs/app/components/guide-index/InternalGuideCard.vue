<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'
import type { Component } from 'vue'
import type { GuidePreview } from '~/data/guide-previews'
import InternalGuideThumbnail from './InternalGuideThumbnail.vue'

defineProps<{ preview?: GuidePreview; path: string; title: string; description?: string; linkLabel?: string; linkIcon?: Component; heading?: 'h2' | 'h3' }>()
</script>

<template>
  <article class="internal-guide-card">
    <slot name="thumbnail">
      <InternalGuideThumbnail v-if="preview" :preview="preview" />
    </slot>
    <div class="internal-guide-card__copy">
      <component :is="heading ?? 'h3'" class="internal-guide-card__title">
        <UIAnchor class="internal-guide-card__link" :to="path" :aria-label="linkLabel" no-prefetch>
          <span v-if="$slots.icon" class="internal-guide-card__icon" aria-hidden="true"><slot name="icon" /></span>
          <span class="internal-guide-card__label"><slot name="title"><code>{{ title }}</code></slot></span>
          <component :is="linkIcon ?? ArrowRight" class="internal-guide-card__arrow" aria-hidden="true" />
        </UIAnchor>
      </component>
      <p v-if="description">{{ description }}</p>
    </div>
  </article>
</template>

<style scoped>
.internal-guide-card {
  position: relative;
  block-size: 100%;
  overflow: clip;
  border: 1px solid var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-raised);
  box-shadow: var(--opus-shadow-raised);
}

.internal-guide-card:hover { border-color: var(--opus-color-border-hover); }

.internal-guide-card__copy { padding: var(--opus-space-md) var(--opus-space-lg) var(--opus-space-lg); }

.internal-guide-card__title {
  margin: 0;
  font-size: var(--opus-font-size-body);
  line-height: 1.4;
}

.internal-guide-card__copy p {
  margin: var(--opus-space-2xs) 0 0;
  color: var(--opus-color-text-muted);
  font-size: var(--opus-font-size-body);
  overflow-wrap: anywhere;
  word-break: keep-all;
}

.internal-guide-card .internal-guide-card__link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--opus-space-sm);
  color: var(--opus-color-text);
  text-decoration: none;
  overflow-wrap: anywhere;
}

.internal-guide-card__link::after {
  position: absolute;
  z-index: 1;
  inset: 0;
  content: "";
}

.internal-guide-card__link:focus-visible { outline: none; }

.internal-guide-card__link:focus-visible::after {
  border-radius: var(--opus-radius-lg);
  outline: var(--opus-focus-ring-width) solid var(--opus-color-focus);
  outline-offset: var(--opus-focus-ring-offset);
}

.internal-guide-card__label {
  flex: 1 1 auto;
  min-inline-size: 0;
  word-break: keep-all;
}

.internal-guide-card__icon,
.internal-guide-card__arrow {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
}

.internal-guide-card__icon {
  display: grid;
  place-items: center;
  color: var(--opus-color-accent-ink);
}

.internal-guide-card__icon :deep(:is(img, svg)) {
  inline-size: 100%;
  block-size: 100%;
}

.internal-guide-card__arrow {
  color: var(--opus-color-text-muted);
  transition: var(--opus-transition-feedback);
}

.internal-guide-card:hover .internal-guide-card__link,
.internal-guide-card:hover .internal-guide-card__arrow,
.internal-guide-card__link:focus-visible,
.internal-guide-card__link:focus-visible .internal-guide-card__arrow {
  color: var(--opus-color-accent-ink);
}
</style>
