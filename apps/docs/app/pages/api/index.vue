<script setup lang="ts">
import { groupPublicApi, publicApiPath } from '~/data/public-api'
import { items } from '#build/docs-public-api.js'

definePageMeta({ title: 'API 레퍼런스', description: '패키지의 공개 컴포넌트, 함수, 타입을 이름으로 찾아봅니다.' })
const groups = groupPublicApi(items)
</script>

<template>
  <div class="internal-index">
    <InternalExampleSection v-for="group in groups" :id="group.id" :key="group.id" :title="group.title">
      <ul class="internal-index__items" role="list">
        <li v-for="item in group.items" :key="item.name">
          <UIAnchor :to="publicApiPath(item.slug)" underline="hover"><code>{{ item.name }}</code></UIAnchor>
        </li>
      </ul>
    </InternalExampleSection>
  </div>
</template>
