<script setup lang="ts">
const time = { hour: 9, minute: 30, second: 0, millisecond: 0 }
</script>

<template>
  <UITimeField picker :default-value="time" label="시각" inline />
</template>
