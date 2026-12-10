<script setup lang="ts">
import { Button, Select, defineComponentContract, defineStyleRecipe, styleFeature } from "@connextable/ui";
import CustomerPicker from "./CustomerPicker.vue";

const customers = [{ id: "hana", label: "한아" }, { id: "minji", label: "민지" }];
const options = customers.map(({ id, label }) => ({ value: id, label }));
const recipe = defineStyleRecipe({
  slots: { root: { role: "button", slot: "root" }, label: { role: "button", slot: "content" } },
});
const { bindings } = defineComponentContract({
  name: "CustomButton", kind: "component", slots: ["root", "label"], features: { style: styleFeature },
}).bind({ style: { recipe } });
const roles = bindings.style.recipe();
</script>

<template>
  <div class="style-consumer">
    <div class="style-consumer__comparison">
      <Button id="native-role-button">새 기록</Button>
      <button id="custom-role-button" v-bind="roles.root" type="button"><span v-bind="roles.label">새 기록</span></button>
    </div>
    <div class="style-consumer__comparison">
      <Select :options="options" label="고객 선택" placeholder="고객을 선택해 주세요" />
      <CustomerPicker :customers="customers" />
    </div>
  </div>
</template>

<style scoped>
.style-consumer { display: grid; gap: var(--ui-space-lg); }
.style-consumer__comparison { display: flex; flex-wrap: wrap; align-items: flex-start; gap: var(--ui-space-md); }
</style>
