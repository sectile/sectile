<script setup lang="ts">
import { createFileUploadAdapter, defineFormHandlers, type ControlSize } from "@connextable/ui";
import { computed, ref, useId, useTemplateRef, watch } from "vue";

const groups = [
  { value: "text", label: "텍스트" },
  { value: "number", label: "숫자" },
  { value: "choice", label: "선택" },
  { value: "temporal", label: "날짜와 시간" },
  { value: "file", label: "파일" },
];
const preview = useTemplateRef<HTMLDivElement>("preview");
const group = ref("text");
const controlSizes = ["sm", "md", "lg"] as const satisfies readonly ControlSize[];
const sizeOptions = [{ value: "default", label: "기본값" }, ...controlSizes.map(value => ({ value, label: value }))];
const selectedSize = ref<string | null>("default");
const fieldSize = computed(() => controlSizes.find(size => size === selectedSize.value));
const availableWidth = ref(0);
const minimumWidth = computed(() => Math.min(320, Math.floor(availableWidth.value * 0.85)));
const requestedWidth = ref<number>();
const width = computed({
  get: () => String(Math.min(requestedWidth.value ?? availableWidth.value, availableWidth.value)),
  set: (value: string) => {
    const next = Number(value);
    requestedWidth.value = next === availableWidth.value ? undefined : next;
  },
});

function formatWidth(value: string) {
  return `${value}px`;
}

watch(preview, (element, _, onCleanup) => {
  if (!element) return;
  const measure = () => { availableWidth.value = Math.floor(element.getBoundingClientRect().width); };
  const observer = new ResizeObserver(measure);
  observer.observe(element);
  measure();
  onCleanup(() => observer.disconnect());
}, { flush: "post" });

const channels = [{ value: "email", label: "이메일" }, { value: "chat", label: "채팅" }];
const channelItems = channels.map(({ value, label }) => ({ id: value, label }));
const locations = [
  { id: "kr", parentID: null, label: "대한민국" },
  { id: "seoul", parentID: "kr", label: "서울" },
  { id: "busan", parentID: "kr", label: "부산" },
];
const transferNodes = ref([
  { id: "available", parentID: null, label: "사용 가능" },
  { id: "selected", parentID: null, label: "선택됨" },
  { id: "email", parentID: "available", label: "이메일" },
  { id: "chat", parentID: "selected", label: "채팅" },
]);
const contact = ref({ email: "", channel: "email" as string | null });
const day = { year: 2026, month: 8, day: 22 };
const lastDay = { year: 2026, month: 8, day: 25 };
const morning = { hour: 9, minute: 30, second: 0, millisecond: 0 };
const evening = { ...morning, hour: 17 };
const sampleFile = new File(["예제 파일"], "정산 보고서 검토 및 배포 승인 체크리스트.txt", { type: "text/plain" });
const uploadItems = [{ id: "report", file: sampleFile }];
const upload = createFileUploadAdapter(({ file, signal }) => file.stream().pipeTo(new WritableStream(), { signal }));
const uploadLabelId = useId();
const queueLabelId = useId();

const submitted = ref("");
watch(group, () => { submitted.value = ""; });
const { bindings: textForm } = defineFormHandlers({
  submit({ value }) {
    submitted.value = `제출한 표시 이름 ${value.displayName}`;
  },
  events: {
    reset() {
      contact.value = { email: "", channel: "email" };
      submitted.value = "";
    },
  },
});
</script>

<template>
  <PlaygroundExample v-bind="$attrs as { id: string; title: string }" wide>
    <template #header>
      <PlaygroundExampleControl v-slot="{ labelId }" label="입력 종류">
        <UISelect :model-value="group" :options="groups" size="sm" :aria-labelledby="labelId"
          @update:model-value="group = $event ?? 'text'" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl v-slot="{ labelId }" label="컨트롤 크기">
        <UISelect v-model="selectedSize" :options="sizeOptions" size="sm" :aria-labelledby="labelId" />
      </PlaygroundExampleControl>
      <PlaygroundExampleControl class="form-layout-example__width" label="폼 너비">
        <UISlider
          v-model="width"
          class="form-layout-example__slider"
          size="sm"
          label="폼 너비"
          :min="minimumWidth"
          :max="Math.max(1, availableWidth)"
          :disabled="availableWidth === 0"
          :format-value="formatWidth"
        />
        <span aria-hidden="true">{{ formatWidth(width) }}</span>
      </PlaygroundExampleControl>
    </template>

    <div ref="preview" class="form-layout-example">
      <UIForm
        v-bind="group === 'text' ? textForm : undefined"
        :key="group"
        layout="horizontal"
        :style="{ '--ui-form-max-inline-size': availableWidth ? formatWidth(width) : '100%' }"
      >
        <template v-if="group === 'text'">
          <UIFormField name="displayName" label="표시 이름" description="다른 사용자에게 공개할 이름을 입력하세요." required>
            <UIInput :size="fieldSize" autocomplete="nickname" />
          </UIFormField>
          <UIFormField name="notes" label="다음 검토에 참고할 프로젝트 메모">
            <UIInput :size="fieldSize" multiline :rows="3" placeholder="검토할 내용을 적어 주세요." />
          </UIFormField>
          <UIFormField name="title" label="문서 제목">
            <UIEditable :size="fieldSize" default-value="정산 보고서" />
          </UIFormField>
          <UIFormField name="code" label="확인 코드">
            <UIPinInput :size="fieldSize" :length="4" label="확인 코드" />
          </UIFormField>
          <UIFormField name="tags" label="검토 주제">
            <UITagsInput :size="fieldSize" :default-value="['정산', '보고서', '배포 접근성 검토']" placeholder="주제 추가" />
          </UIFormField>
          <UIFormFieldGroup v-model="contact" name="contact" label="연락처" v-slot="{ field, bindModel }">
            <UIFormField :name="field('email').name" label="연락받을 주소">
              <UIInput v-bind="bindModel('email')" :size="fieldSize" type="email" autocomplete="email" />
            </UIFormField>
            <UIFormField :name="field('channel').name" label="연락 방법">
              <UISelect v-bind="bindModel('channel')" :size="fieldSize" :options="channels" />
            </UIFormField>
          </UIFormFieldGroup>
          <UIFormSummary />
          <div class="form-layout-example__actions">
            <UIFormReset :size="fieldSize">초기화</UIFormReset>
            <UIFormSubmit :size="fieldSize">제출</UIFormSubmit>
          </div>
        </template>

        <template v-else-if="group === 'number'">
          <UIFormField name="amount" label="단가">
            <UINumberField :size="fieldSize" default-value="12000" clearable />
          </UIFormField>
          <UIFormField name="quantity" label="수량">
            <UISpinButton :size="fieldSize" default-value="3" min="0" max="20" />
          </UIFormField>
          <UIFormField name="length" label="작업물 가로 길이">
            <UIQuantityField :size="fieldSize" unit="metre" unit-system="metric" placeholder="예: 1.25" clearable />
          </UIFormField>
          <UIFormField name="brightness" label="밝기">
            <UISlider :size="fieldSize" default-value="40" min="0" max="100" />
          </UIFormField>
          <UIFormField name="priceRange" label="가격 범위">
            <UIMultiThumbSlider :size="fieldSize" :default-value="['120', '340']" min="50" max="500" step="10"
              :thumbs="['최솟값', '최댓값']" :get-thumb-label="thumb => thumb" />
          </UIFormField>
          <UIFormField name="rating" label="만족도">
            <UIRating :size="fieldSize" :items="['1', '2', '3', '4', '5']" />
          </UIFormField>
        </template>

        <template v-else-if="group === 'choice'">
          <UIFormField name="consent" label="이용 안내 확인">
            <UICheckbox :size="fieldSize" />
          </UIFormField>
          <UIFormField name="channels" label="알림 채널">
            <UICheckboxGroup :size="fieldSize" :options="channels" />
          </UIFormField>
          <UIFormField name="regions" label="여러 지역 선택">
            <UICheckboxTree :size="fieldSize" :nodes="locations" :default-expanded-values="['kr']" />
          </UIFormField>
          <UIFormField name="receipt" label="영수증 수신 방법">
            <UIRadioGroup :size="fieldSize" :options="channels" />
          </UIFormField>
          <UIFormField name="notify" label="변경 알림 켜기">
            <UISwitch :size="fieldSize" />
          </UIFormField>
          <UIFormField name="favorite" label="즐겨찾기">
            <UIToggleButton :size="fieldSize" value="yes">즐겨찾기</UIToggleButton>
          </UIFormField>
          <UIFormField name="delivery" label="알림을 받을 방법">
            <UIToggleGroup :size="fieldSize" :options="channels" multiple />
          </UIFormField>
          <UIFormField name="channel" label="기본 채널">
            <UISelect :size="fieldSize" :options="channels" placeholder="채널 선택" />
          </UIFormField>
          <UIFormField name="reviewChannel" label="검토 채널">
            <UIListbox :size="fieldSize" :options="channels" />
          </UIFormField>
          <UIFormField name="searchChannel" label="채널 검색">
            <UICombobox :size="fieldSize" :items="channelItems" placeholder="이름으로 검색" clearable />
          </UIFormField>
          <UIFormField name="baseRegion" label="목록에서 지역 선택">
            <UICascadeList :size="fieldSize" :nodes="locations" default-value="seoul" :column-labels="['국가', '도시']" />
          </UIFormField>
          <UIFormField name="shippingRegion" label="배송 지역">
            <UICascadeSelect :size="fieldSize" :nodes="locations" :column-labels="['국가', '도시']" placeholder="도시 선택" />
          </UIFormField>
          <UIFormField name="serviceRegion" label="서비스 지역">
            <UITreeSelect :size="fieldSize" :nodes="locations" placeholder="지역 선택" clearable />
          </UIFormField>
          <UIFormField name="selectedChannels" label="선택한 채널 관리">
            <UITransfer v-model:nodes="transferNodes" :size="fieldSize" source-id="available" target-id="selected"
              source-label="사용 가능한 채널" target-label="선택한 채널" />
          </UIFormField>
          <UIFormField name="color" label="강조 색상">
            <UIColorPicker :size="fieldSize" default-value="#3275c4" />
          </UIFormField>
        </template>

        <template v-else-if="group === 'temporal'">
          <UIFormField name="date" label="게시 날짜">
            <UIDateField :size="fieldSize" :default-value="day" picker clearable />
          </UIFormField>
          <UIFormField name="dates" label="공개 기간">
            <UIDateRangeField :size="fieldSize" :default-value="{ start: day, end: lastDay }" picker clearable />
          </UIFormField>
          <UIFormField name="time" label="등록 시각">
            <UITimeField :size="fieldSize" :default-value="morning" clearable />
          </UIFormField>
          <UIFormField name="times" label="운영 시간">
            <UITimeRangeField :size="fieldSize" :default-value="{ start: morning, end: evening }" clearable />
          </UIFormField>
          <UIFormField name="dateTime" label="작업 시작 일시">
            <UIDateTimeField :size="fieldSize" :default-value="{ date: day, time: morning }" clearable />
          </UIFormField>
          <UIFormField name="dateTimeRange" label="날짜와 시간을 모두 지정하는 운영 구간">
            <UIDateTimeRangeField
              :size="fieldSize"
              :default-value="{ start: { date: day, time: morning }, end: { date: lastDay, time: evening } }"
              clearable
            />
          </UIFormField>
          <UIFormField name="calendar" label="예약 날짜">
            <UICalendar :default-value="day" />
          </UIFormField>
          <UIFormField name="rangeCalendar" label="예약 기간">
            <UIRangeCalendar :default-value="{ start: day, end: lastDay }" />
          </UIFormField>
        </template>

        <template v-else>
          <UIFormField name="attachment" label="첨부 파일">
            <UIFileInput :size="fieldSize" variant="compact" :default-value="[sampleFile]" />
          </UIFormField>
          <UIFormField name="package" label="첨부 파일 묶음" description="여러 파일을 선택하거나 끌어다 놓으세요.">
            <UIFileInput :size="fieldSize" variant="card" multiple />
          </UIFormField>
          <div class="ui-field ui-form-field">
            <span :id="uploadLabelId" class="ui-field-label ui-form-field__label">파일 전송</span>
            <UIFileUpload :size="fieldSize" :file="sampleFile" :adapter="upload" :aria-labelledby="uploadLabelId" />
          </div>
          <div class="ui-field ui-form-field">
            <span :id="queueLabelId" class="ui-field-label ui-form-field__label">전송 대기열</span>
            <UIFileUploadQueue :size="fieldSize" :items="uploadItems" :adapter="upload" :aria-labelledby="queueLabelId" />
          </div>
        </template>
      </UIForm>
    </div>

    <template v-if="group === 'text'" #footer>
      <output>{{ submitted }}</output>
    </template>
  </PlaygroundExample>
</template>

<style scoped>
.form-layout-example {
  inline-size: 100%;
  min-inline-size: 0;
}

.form-layout-example__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--ui-space-sm);
}

.form-layout-example__width {
  flex: 1 1 18rem;
  font-size: var(--ui-font-size-metadata);
  font-variant-numeric: tabular-nums;
}

.form-layout-example__slider {
  flex: 1 1 8rem;
  min-inline-size: 0;
}
</style>
