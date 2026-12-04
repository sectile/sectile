<script lang="ts">
import { defineComponent, watch } from "vue";
import { ref } from "vue";

type ExampleResult = { selected: boolean };
</script>

<script setup lang="ts">
const selected = defineModel<ExampleResult["selected"]>("selected", { default: false });

const text = ref("기획팀");

const ReportResult = defineComponent(
  (props: ExampleResult) => {
    watch(
      () => [props.selected] as const,
      ([value]) => { selected.value = value; },
      { immediate: true },
    );
    return () => null;
  },
  { props: ["selected"] },
);
</script>

<template>
  <UIForm>
      <UIFormField label="공개 이름" name="name">
          <UIInput v-model="text" />
        </UIFormField>
        <UIFormSelector :select="(state) => state.dirty" v-slot="{ selected }"><ReportResult :selected="selected" /></UIFormSelector>
    </UIForm>
</template>
