<script setup lang="ts">
import { defineComponentHandlers, defineFormHandlers, useOverlay, type DateValue, type TextFieldExpose } from '@sectile/opus'
import { Plus } from '@lucide/vue'
import { computed, ref, useId, useTemplateRef, watch } from 'vue'

const initialDay = { year: 2026, month: 11, day: 26 }
const rooms = [
  { value: 'daylight', label: '자연광 스튜디오' },
  { value: 'product', label: '제품 촬영실' },
]
const times = ['10:00', '11:30', '13:00', '14:30', '16:00']

interface Booking {
  id: number
  date: string
  room: string
  time: string
  title: string
}

const bookings = ref<Booking[]>([
  { id: 1, date: '2026-11-26', room: 'daylight', time: '10:00', title: '온유 브랜드 룩북' },
  { id: 2, date: '2026-11-26', room: 'product', time: '11:30', title: '오브제 신상품 촬영' },
  { id: 3, date: '2026-11-26', room: 'daylight', time: '14:30', title: '모노 팀 프로필' },
  { id: 4, date: '2026-11-27', room: 'product', time: '13:00', title: '하루상점 패키지 촬영' },
])
let nextId = bookings.value.length + 1
const day = ref<DateValue | null>(initialDay)
const dialog = useOverlay()
const title = ref('')
const room = ref<string | null>(rooms[0]!.value)
const time = ref<string | null>(null)
const error = ref('')
const formId = useId()
const titleId = useId()
const roomId = useId()
const timeId = useId()
const titleInput = useTemplateRef<TextFieldExpose>('titleInput')

const dateKey = computed(() => {
  if (!day.value) return ''
  const { year, month, day: date } = day.value
  return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`
})
const dateLabel = computed(() => day.value ? `${day.value.month}월 ${day.value.day}일` : '날짜를 선택하세요')
const agenda = computed(() => bookings.value.filter(booking => booking.date === dateKey.value)
  .sort((first, second) => first.time.localeCompare(second.time)))
const timeOptions = computed(() => times.map(value => {
  const unavailable = agenda.value.some(booking => booking.room === room.value && booking.time === value)
  return { value, label: unavailable ? `${value} (예약됨)` : value, disabled: unavailable }
}))

const dialogHandlers = defineComponentHandlers('Dialog', {
  openChangeRequest(details) {
    if (!details.open) return
    title.value = ''
    room.value = rooms[0]!.value
    time.value = null
    error.value = ''
  },
})
watch(room, () => {
  time.value = null
  error.value = ''
})

const timeHandlers = defineComponentHandlers('Select', {
  'update:modelValue'(value) {
    time.value = value
    error.value = ''
  },
})

const { bindings: form } = defineFormHandlers({
  submit() {
    if (!dateKey.value || !title.value.trim() || !room.value || !time.value) return
    const option = timeOptions.value.find(option => option.value === time.value)
    if (!option || option.disabled) {
      error.value = '이미 예약된 시간입니다. 다른 시간을 선택하세요.'
      return
    }
    bookings.value.push({ id: nextId++, date: dateKey.value, room: room.value, time: time.value, title: title.value.trim() })
    void dialog.close()
  },
})
</script>

<template>
  <main class="booking-desk" aria-label="촬영실 예약">
    <header class="booking-header">
      <h1>촬영실 예약</h1>
      <UIDialog :controller="dialog" v-bind="dialogHandlers" :title="`${dateLabel} 촬영실 예약`" description="예약은 90분 단위입니다." :initial-focus="titleInput?.element">
        <template #trigger><UIButton size="sm" :icon="Plus" :disabled="!day">새 예약</UIButton></template>
        <template #body>
          <UIForm v-bind="form" :id="formId" class="booking-form">
            <div class="booking-field">
              <label :for="titleId">촬영명</label>
              <UITextField :id="titleId" ref="titleInput" v-model="title" maxlength="45" />
            </div>
            <div class="booking-field">
              <label :for="roomId">촬영실</label>
              <UISelect :id="roomId" v-model="room" :options="rooms" />
            </div>
            <div class="booking-field">
              <label :for="timeId">시작 시간</label>
              <UISelect :id="timeId" :model-value="time" :options="timeOptions" placeholder="시간 선택" v-bind="timeHandlers" />
            </div>
            <p v-if="error" role="alert" class="booking-error">{{ error }}</p>
          </UIForm>
        </template>
        <template #actions>
          <UIButton type="submit" :form="formId" :disabled="!title.trim() || !room || !time">예약 추가</UIButton>
        </template>
      </UIDialog>
    </header>

    <div class="booking-body">
      <div class="booking-calendar">
        <UICalendar v-model="day" label="예약 날짜" :default-highlighted-value="initialDay" />
      </div>
      <section class="booking-agenda" aria-label="선택한 날짜의 예약">
        <div class="booking-agenda__heading">
          <h2>{{ dateLabel }}</h2>
          <span v-if="day" role="status">예약 {{ agenda.length }}건</span>
        </div>
        <ol v-if="agenda.length" class="booking-list">
          <li v-for="booking in agenda" :key="booking.id">
            <time>{{ booking.time }}</time>
            <div>
              <strong>{{ booking.title }}</strong>
              <span>{{ rooms.find(option => option.value === booking.room)?.label }}</span>
            </div>
          </li>
        </ol>
        <p v-else-if="day" class="booking-empty">예약이 없습니다.</p>
      </section>
    </div>
  </main>
</template>

<style scoped>
.booking-desk {
  container: booking / inline-size;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  block-size: 100%;
  background: var(--opus-color-surface);
}

.booking-header,
.booking-agenda__heading {
  display: flex;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: var(--opus-space-xs) var(--opus-space-md);
  align-items: center;
}

.booking-header {
  padding: var(--opus-space-sm) var(--opus-space-lg);
  border-block-end: 1px solid var(--opus-color-divider);
}

.booking-header h1, .booking-agenda h2 { margin: 0; }
.booking-header h1 { font-size: var(--opus-font-size-lg); }
.booking-agenda h2 { font-size: var(--opus-font-size-body); }
.booking-body { display: grid; grid-template-columns: minmax(17rem, 1fr) minmax(0, 1fr); overflow: auto; }
.booking-calendar, .booking-agenda { min-inline-size: 0; padding: var(--opus-space-lg); }
.booking-calendar { display: grid; align-content: start; justify-items: center; background: var(--opus-color-surface-muted); }
.booking-agenda__heading span, .booking-list span, .booking-empty { font-size: var(--opus-font-size-body-sm); color: var(--opus-color-text-muted); }
.booking-list { list-style: none; margin: var(--opus-space-md) 0 0; padding: 0; }
.booking-list li { display: grid; grid-template-columns: 5ch minmax(0, 1fr); gap: var(--opus-space-md); padding-block: var(--opus-space-md); border-block-start: 1px solid var(--opus-color-divider); }
.booking-list time { font-variant-numeric: tabular-nums; color: var(--opus-color-accent-ink); }
.booking-list strong, .booking-list span { display: block; overflow-wrap: anywhere; }
.booking-form, .booking-field { display: grid; gap: var(--opus-space-md); }
.booking-field { gap: var(--opus-space-xs); }
.booking-field label { font-size: var(--opus-font-size-body-sm); font-weight: 600; }
.booking-error { margin: 0; color: var(--opus-color-danger-ink); }

@container booking (inline-size <= 41rem) {
  .booking-body { grid-template-columns: minmax(0, 1fr); align-content: start; }
  .booking-calendar, .booking-agenda { padding: var(--opus-space-md); }
}
</style>
