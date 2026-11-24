<script setup lang="ts">
import { UIAnchor } from "@connextable/ui";
import { groupPublicApi, publicApiPath } from "~/data/public-api";
import { items } from "virtual:public-api";

definePageMeta({ title: "API 레퍼런스", description: "패키지의 공개 컴포넌트, 함수, 타입을 이름으로 찾아봅니다." });
const groups = groupPublicApi(items);
</script>

<template>
  <div class="docs-index">
    <PlaygroundExampleSection v-for="group in groups" :id="group.id" :key="group.id" :title="group.title">
      <ul class="docs-index__items" role="list">
        <li v-for="item in group.items" :key="item.name">
          <UIAnchor :to="publicApiPath(item.slug)"><code>{{ item.name }}</code></UIAnchor>
        </li>
      </ul>
    </PlaygroundExampleSection>
  </div>
</template>
