<script setup lang="ts">
import { UIRating } from "@connextable/ui";
import { ref } from "vue";

const ratings = ['1', '2', '3', '4', '5']

const rating = ref("4");

</script>

<template>
  <UIRating :items="ratings" v-model="rating" clearable label="만족도" />
</template>
