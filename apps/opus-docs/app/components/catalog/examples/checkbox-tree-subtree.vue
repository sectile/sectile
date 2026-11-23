<script setup lang="ts">
import { UICheckboxTree } from "@connextable/ui";

const nodes = [
  { id: "notifications", parentID: null, label: "알림 채널" },
  { id: "email", parentID: "notifications", label: "이메일" },
  { id: "mobile", parentID: "notifications", label: "모바일" },
] as const;
</script>

<template>
  <UICheckboxTree :disabled-items="['notifications']" disabled-propagation="subtree" :nodes="nodes" :default-expanded-values="['notifications']" label="알림 채널" />
</template>
