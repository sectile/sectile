<script setup lang="ts">
import { CircleAlert, FileUp, Pencil } from '@lucide/vue'
import FileUploadExample from '../catalog/file-upload.vue'
import { sampleFile } from '../catalog/sources/file-input.vue'
import GuidePreviewExamples from './GuidePreviewExamples.vue'

defineProps<{ slug: string }>()

const priceThumbs = ['최소 가격', '최대 가격']
const ratingThumbs = ['최소 평점', '최대 평점']
const fittedPreviews = new Set(['pin-input', 'number-field', 'spin-button', 'quantity-field', 'multi-thumb-slider'])
</script>

<template>
  <GuidePreviewExamples :fit="fittedPreviews.has(slug)"
    :class="{ 'guide-spin-preview': slug === 'spin-button', 'guide-attachments-preview': slug === 'file-input' }">
    <template v-if="slug === 'input'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">프로젝트 이름</span>
        <UIInput size="sm" label="프로젝트 이름" model-value="디자인 시스템" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">팀 이메일</span>
        <UIInput size="sm" label="팀 이메일" model-value="design@" aria-invalid="true" />
        <small class="guide-input-error">이메일 주소를 확인하세요.</small>
      </div>
      <div class="guide-preview-example">
        <div class="guide-preview-row"><span class="guide-preview-label">프로젝트 코드</span><small>읽기 전용</small></div>
        <UIInput size="sm" label="프로젝트 코드" model-value="DS-024" readonly />
      </div>
    </template>
    <template v-else-if="slug === 'editable'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">문서 제목</span>
        <div class="guide-preview-row guide-preview-panel guide-editable-row">
          <UIEditable label="문서 제목" model-value="11월 정산 배포" />
          <Pencil aria-hidden="true" />
        </div>
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">메모</span>
        <div class="guide-preview-row guide-preview-panel guide-editable-row">
          <UIEditable label="메모" placeholder="메모를 입력하세요" />
          <Pencil aria-hidden="true" />
        </div>
      </div>
    </template>
    <template v-else-if="slug === 'pin-input'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">6자리 인증 코드</span>
        <UIPinInput size="sm" label="6자리 인증 코드" :length="6" model-value="123" />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">4자리 보안 PIN</span>
        <UIPinInput size="sm" label="4자리 보안 PIN" :length="4" model-value="5274" mask />
      </div>
    </template>
    <template v-else-if="slug === 'tags-input'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">프로젝트 기술</span>
        <UITagsInput size="sm" :model-value="['Vue', '접근성']" label="프로젝트 기술" placeholder="기술 추가" />
      </div>
      <div class="guide-preview-example">
        <div class="guide-preview-row"><span class="guide-preview-label">분류 태그</span><small>읽기 전용</small></div>
        <UITagsInput size="sm" :model-value="['문서', '배포', '운영']" label="분류 태그" readonly />
      </div>
    </template>
    <template v-else-if="slug === 'number-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">너비</span>
        <UINumberField size="sm" label="너비" model-value="12.5" unit="cm" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">할인율</span>
        <UINumberField size="sm" label="할인율" model-value="15" unit="%" min="0" max="100" readonly />
      </div>
    </template>
    <template v-else-if="slug === 'spin-button'">
      <div class="guide-preview-example guide-spin-example">
        <span class="guide-preview-label">주문 수량</span>
        <UISpinButton size="sm" label="주문 수량" model-value="5" min="0" max="100" step="1" unit="개" layout="stepper" />
      </div>
      <div class="guide-preview-example guide-spin-example">
        <span class="guide-preview-label">최소 재고</span>
        <div class="guide-spin-field">
          <UISpinButton size="sm" label="최소 재고" model-value="20" min="0" max="100" step="5" unit="개" layout="field" />
        </div>
      </div>
    </template>
    <template v-else-if="slug === 'quantity-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">케이블 길이</span>
        <UIQuantityField label="케이블 길이" :model-value="{ value: '1.25', unit: 'metre' }" unit="metre" unit-system="metric" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">상자 너비</span>
        <UIQuantityField label="상자 너비" :model-value="{ value: '32', unit: 'centimetre' }" unit="centimetre" unit-system="metric" />
      </div>
    </template>
    <template v-else-if="slug === 'slider'">
      <div class="guide-preview-example">
        <div class="guide-preview-row"><span class="guide-preview-label">음량</span><span>40%</span></div>
        <UISlider label="음량" model-value="40" min="0" max="100" step="1" />
      </div>
      <div class="guide-preview-example">
        <div class="guide-preview-row"><span class="guide-preview-label">화면 밝기</span><span>75%</span></div>
        <UISlider label="화면 밝기" model-value="75" min="0" max="100" step="5" />
      </div>
    </template>
    <template v-else-if="slug === 'multi-thumb-slider'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">가격 범위</span>
        <UIMultiThumbSlider label="가격 범위" :thumbs="priceThumbs" :get-thumb-label="thumb => thumb"
          :model-value="['12', '34']" min="5" max="50" step="1" :format-value="value => `${value}만 원`" />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">평점 범위</span>
        <UIMultiThumbSlider label="평점 범위" :thumbs="ratingThumbs" :get-thumb-label="thumb => thumb"
          :model-value="['3', '5']" min="1" max="5" step="1" :format-value="value => `${value}점`" />
      </div>
    </template>
    <template v-else-if="slug === 'file-input'">
      <UIFileInput label="첨부 파일 선택" size="sm" />
      <UIFileInput label="선택한 첨부 파일" size="sm" :model-value="[sampleFile]" />
      <div class="guide-preview-example guide-file-input-invalid">
        <UIFileInput label="용량 제한이 있는 첨부 파일" size="sm" picker-label="파일 다시 선택" :max-file-size="1024" />
        <small><CircleAlert aria-hidden="true" /> 파일 하나가 허용 용량을 초과했습니다.</small>
      </div>
    </template>
    <template v-else-if="slug === 'file-upload'">
      <div class="guide-upload">
        <FileUp aria-hidden="true" />
        <strong>검토 자료 첨부</strong>
        <FileUploadExample />
      </div>
    </template>
    <UIForm v-else-if="slug === 'form'">
      <UIFormField name="title" label="문서 제목" required><UIInput size="sm" model-value="12월 정산" /></UIFormField>
      <UIFormField name="reviewer" label="검토 담당자"><UIInput size="sm" model-value="김민지" /></UIFormField>
      <div class="guide-preview-row guide-form__actions">
        <UIFormReset size="sm">초기화</UIFormReset>
        <UIFormSubmit size="sm">검토 요청</UIFormSubmit>
      </div>
    </UIForm>
  </GuidePreviewExamples>
</template>

<style scoped>
.guide-input-error { color: var(--opus-color-danger); }

.guide-spin-preview { --guide-preview-inline-size: 14rem; }
.guide-attachments-preview { --guide-preview-inline-size: 22rem; }
.guide-spin-example { justify-items: start; }
.guide-spin-field { inline-size: min(100%, 14rem); }

.guide-file-input-invalid {
  inline-size: min(100%, 22rem);
}

.guide-file-input-invalid small {
  display: flex;
  align-items: flex-start;
  gap: var(--opus-space-xs);
  padding: var(--opus-space-xs) var(--opus-space-sm);
  border-radius: var(--opus-radius-md);
  background: color-mix(in srgb, var(--opus-color-danger) 8%, var(--opus-color-surface));
  color: var(--opus-color-danger);
  font-size: var(--opus-font-size-metadata);
}

.guide-file-input-invalid svg {
  flex: none;
  inline-size: 1rem;
  block-size: 1rem;
}

.guide-editable-row svg { inline-size: 1rem; block-size: 1rem; color: var(--opus-color-text-muted); }

.guide-upload {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: center;
  gap: var(--opus-space-sm);
  padding: var(--opus-space-md);
  border: var(--opus-frame-border-width) dashed var(--opus-color-divider);
  border-radius: var(--opus-radius-lg);
  background: var(--opus-color-surface);
}

.guide-upload > svg { color: var(--opus-color-accent); }

.guide-form__actions { --guide-preview-row-align: flex-end; }
</style>
