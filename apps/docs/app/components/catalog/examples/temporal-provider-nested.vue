<template>
  <UITemporalProvider :reference-date="{ year: 2026, month: 8, day: 22 }">
    <div class="booking-calendars">
      <div class="booking-calendar">
        <strong>현재 예약</strong>
        <UICalendar label="현재 예약 달력" />
      </div>
      <UITemporalProvider :reference-date="{ year: 2027, month: 1, day: 10 }">
        <div class="booking-calendar">
          <strong>다음 시즌 미리보기</strong>
          <UICalendar label="다음 시즌 예약 달력" />
        </div>
      </UITemporalProvider>
    </div>
  </UITemporalProvider>
</template>

<style scoped>
.booking-calendars {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: start;
  gap: var(--opus-space-lg);
}

.booking-calendar {
  display: grid;
  gap: var(--opus-space-sm);
  min-inline-size: 0;
  max-inline-size: 100%;
}
</style>
