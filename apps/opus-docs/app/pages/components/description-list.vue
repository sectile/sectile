<script setup lang="ts">
import { ref } from "vue";
import DescriptionListExample from "~/components/examples/DescriptionListExample.vue";
import source from "~/components/examples/DescriptionListExample.vue?example-code&raw";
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
const spaced = ref(false);
const dividers = ref(true);
const narrow = ref(false);
</script>

<template>
  <PlaygroundExampleSection id="usage" title="기본 사용법">
    <PlaygroundExample id="description-list-example" title="항목 값을 표시하고 그 자리에서 편집하기"
      description="value 슬롯에 상태나 입력을 넣고 controlId로 라벨과 입력을 연결합니다. 프로젝트 이름 라벨을 누르면 입력으로 이동합니다."
      :source="source">
      <DescriptionListExample class="description-list-preview" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
  <PlaygroundExampleSection id="settings-and-behavior" title="설정과 동작">
    <PlaygroundExample id="description-list-spacing" title="항목 간격과 값 정렬 바꾸기"
      description="금액을 끝에 맞추면 같은 자릿수를 비교하기 쉽습니다. 항목 사이 간격과 구분선을 각각 바꿔 보세요."
      :source="spacingSource">
      <template #header>
        <UISwitch v-model="endAligned" label="값 끝 정렬" size="sm" variant="outline" />
        <UISwitch v-model="spaced" label="항목 간격 넓히기" size="sm" variant="outline" />
        <UISwitch v-model="dividers" label="구분선" size="sm" variant="outline" />
      </template>
      <DescriptionListSpacingExample class="description-list-preview"
        :value-align="endAligned ? 'end' : 'start'" :spaced :dividers />
    </PlaygroundExample>
    <PlaygroundExample id="description-list-columns" title="여러 열에 배치하고 항목 너비 채우기"
      description="배송비를 최대 네 열에 배치하고 배송 안내는 한 줄 전체를 사용합니다. 패널을 좁히면 열 수가 줄어듭니다."
      :source="columnsSource">
      <template #header>
        <UISwitch v-model="narrow" label="좁은 패널" size="sm" variant="outline" />
      </template>
      <DescriptionListColumnsExample class="description-list-columns" :data-narrow="narrow || undefined" />
    </PlaygroundExample>
  </PlaygroundExampleSection>
</template>

<style scoped>
.description-list-preview { inline-size: min(100%, 26rem); }
.description-list-columns { inline-size: 100%; }
.description-list-columns[data-narrow] { inline-size: min(100%, 12rem); }
</style>
