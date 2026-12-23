<script setup lang="ts">
import { ref } from 'vue'

const review = ref('역에서 가까워 찾기 쉬웠습니다.\n방도 조용했습니다.')
</script>

<template>
  <UITextField v-model="review" label="숙소 이용 후기" placeholder="숙소에서 좋았던 점을 적어 주세요" multiline :rows="2" :max-rows="6" />
</template>
