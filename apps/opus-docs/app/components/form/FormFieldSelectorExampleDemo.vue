<script lang="ts">
import { defineComponent, watch } from "vue";
import { ref, useId } from "vue";

type ExampleResult = { selected: boolean };
</script>

<script setup lang="ts">
const selected = defineModel<ExampleResult["selected"]>("selected", { default: false });

const id = useId();

const text = ref("안내문");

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
      <UIFormField :id="id" label="문서 제목" name="title">
          <UIInput v-model="text" />
        </UIFormField>
        <UIFormFieldSelector :id="id" :select="(field) => field?.touched ?? false" v-slot="{ selected }"><ReportResult :selected="selected" /></UIFormFieldSelector>
    </UIForm>
</template>
