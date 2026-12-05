<script setup lang="ts">
import { computed, ref } from "vue";
import DescriptionListExample from "~/components/examples/DescriptionListExample.vue";
import source from "~/components/examples/DescriptionListExample.vue?example-code&raw";
import DescriptionListItemSlotsExample from "~/components/examples/DescriptionListItemSlotsExample.vue";
import itemSlotsSource from "~/components/examples/DescriptionListItemSlotsExample.vue?example-code&raw";
import DescriptionListSpacingExample from "~/components/examples/DescriptionListSpacingExample.vue";
import spacingSource from "~/components/examples/DescriptionListSpacingExample.vue?example-code&raw";
import DescriptionListColumnsExample from "~/components/examples/DescriptionListColumnsExample.vue";
import columnsSource from "~/components/examples/DescriptionListColumnsExample.vue?example-code&raw";

definePageMeta({
  title: "DescriptionList",
  description: "라벨과 값을 짝지어 표시합니다. 읽기 전용 요약과 편집 가능한 속성 목록에 사용할 수 있습니다.",
  visualStates: false,
});

const endAligned = ref(true);
const compact = ref(true);
const spaced = ref(false);
const dividers = ref(true);
const narrow = ref(false);
const columnChoice = ref<string | null>("4");
const columnOptions = [
  { value: "1", label: "1열", columns: 1 },
  { value: "2", label: "2열", columns: 2 },
  { value: "3", label: "3열", columns: 3 },
  { value: "4", label: "4열", columns: 4 },
] as const;
const columns = computed(() => columnOptions.find(option => option.value === columnChoice.value)?.columns ?? 4);
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="description-list-basic" title="항목과 값 표시하기"
      description="릴리스 정보를 배열로 전달합니다. 남은 항목이 0개면 0을 표시하고, 배포일이 비어 있으면 ‘미정’을 표시합니다."
      :source="source">
      <DescriptionListExample class="description-list-preview" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
    <PlaygroundExample id="description-list-spacing" title="항목 간격과 값 정렬 바꾸기"
      description="행 높이와 항목 사이 간격을 각각 바꿔 보세요. 금액을 끝에 정렬하면 자릿수를 비교하기 쉽습니다."
      :source="spacingSource">
      <template #header>
        <UISwitch v-model="endAligned" label="값 끝 정렬" size="sm" variant="outline" />
        <UISwitch v-model="compact" label="낮은 행" size="sm" variant="outline" />
        <UISwitch v-model="spaced" label="항목 간격 넓히기" size="sm" variant="outline" />
        <UISwitch v-model="dividers" label="구분선" size="sm" variant="outline" />
      </template>
      <DescriptionListSpacingExample class="description-list-preview"
        :value-align="endAligned ? 'end' : 'start'" :compact :spaced :dividers />
    </PlaygroundExample>
    <PlaygroundExample id="description-list-columns" title="여러 열에 배치하고 항목 너비 채우기"
      description="최대 열 수를 바꾸거나 패널을 좁혀 보세요. 배송 안내는 사용 가능한 열을 모두 차지합니다."
      :source="columnsSource">
      <template #header>
        <PlaygroundExampleControl v-slot="{ labelId }" label="최대 열 수">
          <UISelect v-model="columnChoice" :options="columnOptions" :aria-labelledby="labelId" :clearable="false" size="sm" />
        </PlaygroundExampleControl>
        <UISwitch v-model="narrow" label="좁은 패널" size="sm" variant="outline" />
      </template>
      <DescriptionListColumnsExample class="description-list-columns" :columns :data-narrow="narrow || undefined" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="composition-and-extension" title="조합과 확장">
    <PlaygroundExample id="description-list-example" title="항목별 슬롯으로 값과 입력 배치하기"
      description="릴리스 이름 라벨을 눌러 입력으로 이동하거나 배포 환경을 바꿔 보세요. 항목 ID로 라벨, 입력, 상태 배지를 각각 지정합니다."
      :source="itemSlotsSource">
      <DescriptionListItemSlotsExample class="description-list-preview" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>

<style scoped>
.description-list-preview { inline-size: min(100%, 26rem); }
.description-list-columns { inline-size: 100%; }
.description-list-columns[data-narrow] { inline-size: min(100%, 12rem); }
</style>
