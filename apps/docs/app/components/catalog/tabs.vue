<script setup lang="ts">
import { ref } from 'vue'

const tabs = [
  { value: 'overview', label: '개요' },
  { value: 'activity', label: '활동' },
  { value: 'settings', label: '설정' },
]
const activeTab = ref('overview')
</script>

<template>
  <UITabs v-model="activeTab" :items="tabs" label="내용 전환">
    <template #panel="{ item }">
      <!-- Each tab's content is matched by the value set in items. -->
      <template v-if="item.value === 'overview'">
        <p><strong>제품 소개 페이지 개편</strong></p>
        <p>첫 화면에 들어갈 문구와 제품 사진을 검토 중입니다.</p>
      </template>
      <ul v-else-if="item.value === 'activity'">
        <li>새 제품 사진을 올렸습니다.</li>
        <li>첫 화면 문구 검토를 요청했습니다.</li>
      </ul>
      <dl v-else-if="item.value === 'settings'">
        <dt>공개 범위</dt>
        <dd>프로젝트 팀원만</dd>
        <dt>이메일 알림</dt>
        <dd>검토 요청만 받기</dd>
      </dl>
    </template>
  </UITabs>
</template>
