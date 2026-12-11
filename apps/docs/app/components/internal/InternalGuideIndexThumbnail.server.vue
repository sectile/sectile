<script setup lang="ts">
import { componentNavigation, layoutNavigation } from '~/data/docs-navigation'
import { componentGuidePreviewFraming } from '~/data/guide-preview-framing'
import { guidePreview } from '~/data/guide-previews'
import InternalGuideThumbnailContent from '../guide-index/InternalGuideThumbnailContent.vue'

const { section, initial } = defineProps<{ section: 'layouts' | 'components'; initial?: boolean }>()
const navigation = section === 'layouts' ? layoutNavigation : componentNavigation
const slugs = navigation.flatMap(group => group.slugs).filter(slug => componentGuidePreviewFraming(slug) !== 'chart')
const previews = (initial ? slugs.slice(0, 4) : slugs).map(slug => ({ slug, preview: guidePreview(slug) }))
</script>

<template>
  <div>
    <div v-for="{ slug, preview } in previews" :key="slug" :data-guide-thumbnail="slug">
      <InternalGuideThumbnailContent :preview />
    </div>
  </div>
</template>
