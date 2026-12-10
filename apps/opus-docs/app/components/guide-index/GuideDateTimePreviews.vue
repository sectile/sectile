<script setup lang="ts">
import GuidePreviewExamples from "./GuidePreviewExamples.vue";

defineProps<{ slug: string }>();

const date = (day: number) => ({ year: 2026, month: 12, day });
const time = (hour: number, minute = 0) => ({ hour, minute, second: 0, millisecond: 0 });

const previewWidths: Readonly<Record<string, string>> = {
  "date-field": "15rem",
  "date-range-field": "21rem",
  "time-range-field": "17.5rem",
  "date-time-field": "18.5rem",
  "date-time-range-field": "18.5rem",
};
</script>

<template>
  <GuidePreviewExamples :style="{ '--guide-preview-inline-size': previewWidths[slug] }">
    <template v-if="slug === 'date-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">배포 날짜</span>
        <UIDateField label="배포 날짜" :model-value="date(8)" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">검수 예정일</span>
        <UIDateField label="검수 예정일" />
      </div>
    </template>
    <template v-else-if="slug === 'date-range-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">캠페인 기간</span>
        <UIDateRangeField :model-value="{ start: date(8), end: date(14) }" start-label="시작일" end-label="종료일" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">정산 집계 기간</span>
        <UIDateRangeField :model-value="{ start: date(1), end: date(31) }" start-label="집계 시작일" end-label="집계 종료일" readonly />
      </div>
    </template>
    <template v-else-if="slug === 'time-range-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">평일 운영 시간</span>
        <UITimeRangeField :model-value="{ start: time(9, 30), end: time(18) }" precision="minute"
          start-label="평일 시작" end-label="평일 종료" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">토요일 운영 시간</span>
        <UITimeRangeField :model-value="{ start: time(10), end: time(14) }" precision="minute"
          start-label="토요일 시작" end-label="토요일 종료" />
      </div>
    </template>
    <template v-else-if="slug === 'date-time-field'">
      <div class="guide-preview-example">
        <span class="guide-preview-label">배포 시작 일시</span>
        <UIDateTimeField label="배포 시작 일시" :model-value="{ date: date(8), time: time(9, 30) }" clearable />
      </div>
      <div class="guide-preview-example">
        <span class="guide-preview-label">검토 마감 일시</span>
        <UIDateTimeField label="검토 마감 일시" :model-value="{ date: date(11), time: time(18) }" readonly />
      </div>
    </template>
    <div v-else-if="slug === 'date-time-range-field'" class="guide-preview-example">
      <span class="guide-preview-label">자정을 넘기는 점검 일정</span>
      <UIDateTimeRangeField :model-value="{ start: { date: date(8), time: time(23, 30) }, end: { date: date(9), time: time(1) } }"
        input-layout="summary" summary-layout="stacked" precision="minute" start-label="점검 시작" end-label="점검 종료" picker clearable />
    </div>
  </GuidePreviewExamples>
</template>
