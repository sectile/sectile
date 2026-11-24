<script setup lang="ts">
import { UIAnchor } from "@connextable/ui";

const { section } = defineProps<{ section: "layouts" | "components" }>();
const guides = useDocsGuides();
</script>

<template>
  <div class="docs-index">
    <PlaygroundExampleSection v-for="(group, index) in guides[section]" :id="`guide-group-${index + 1}`" :key="group.title" :title="group.title">
      <ul class="docs-index__items" role="list">
        <li v-for="item in group.items" :key="item.path">
          <UIAnchor :to="item.path"><code>{{ item.title }}</code></UIAnchor>
          <p v-if="item.description">{{ item.description }}</p>
        </li>
      </ul>
    </PlaygroundExampleSection>
  </div>
</template>
