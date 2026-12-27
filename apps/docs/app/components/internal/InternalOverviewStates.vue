<script setup lang="ts">
import { computed, ref } from 'vue'

const normal = ref('')
const requiredText = ref('')
const hasError = computed(() => requiredText.value.trim() === '')
const statuses = [
  { value: 'planned', label: '예정' },
  { value: 'active', label: '진행 중' },
  { value: 'complete', label: '완료' },
]

const readonlyText = ref('김민지')
const disabledText = ref('김민지')
const selected = ref<string | null>('active')
</script>

<template>
  <section aria-labelledby="design-states">
    <h2 id="design-states" data-internal-heading tabindex="-1">상태와 레이어</h2>
    <div class="design-states">
      <div>
        <h3>입력 상태</h3>
        <div class="design-states__samples">
          <div class="opus-field design-states__field">
            <label for="design-state-focus">기본과 포커스 <UIKbd>Tab</UIKbd></label>
            <UITextField id="design-state-focus" v-model="normal" size="sm" />
          </div>
          <div class="opus-field design-states__field">
            <label for="design-state-readonly">읽기 전용</label>
            <UITextField id="design-state-readonly" v-model="readonlyText" size="sm" readonly />
          </div>
          <div class="opus-field design-states__field">
            <label for="design-state-disabled">비활성</label>
            <UITextField id="design-state-disabled" v-model="disabledText" size="sm" disabled />
          </div>
          <div class="opus-field design-states__field">
            <label for="design-state-invalid">오류</label>
            <UITextField
              id="design-state-invalid"
              v-model="requiredText"
              size="sm"
              required
              placeholder="이름"
              :aria-invalid="hasError"
              :aria-describedby="hasError ? 'design-state-message' : undefined"
            />
            <p v-if="hasError" id="design-state-message">필수 항목을 입력하세요.</p>
          </div>
        </div>
      </div>
      <div>
        <h3>떠 있는 목록</h3>
        <p class="design-states__note">목록을 열면 그림자와 레이어가 적용된 표면을 볼 수 있습니다.</p>
        <UISelect label="진행 상태" :options="statuses" v-model="selected" size="sm" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.design-states {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr));
  gap: var(--opus-space-xl) var(--opus-space-3xl);
}

.design-states > div {
  padding-block-start: var(--opus-space-md);
  border-block-start: 1px solid var(--opus-color-divider);
}

.design-states h3 {
  margin: 0 0 var(--opus-space-md);
  font-size: var(--opus-font-size-body);
}

.design-states__samples {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
  gap: var(--opus-space-md) var(--opus-space-sm);
}

.design-states__field p,
.design-states__note {
  margin: 0;
  font-size: var(--opus-font-size-caption);
  overflow-wrap: anywhere;
}

.design-states__field p {
  color: var(--opus-color-danger-ink);
}

.design-states__note {
  margin-block-end: var(--opus-space-md);
  color: var(--opus-color-text-muted);
}
</style>
