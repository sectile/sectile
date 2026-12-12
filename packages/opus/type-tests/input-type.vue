<script setup lang="ts">
import { Input, type InputType } from '@sectile/opus/text-input'

const accepted: readonly InputType[] = ['text', 'search', 'email', 'url', 'tel', 'password']
</script>

<template>
  <Input v-for="type in accepted" :key="type" :type="type" label="Text" />
  <Input type="email" label="Email" />  <!-- @vue-expect-error A number belongs to NumberField, not to a native number input. -->
  <Input type="number" label="Quantity" />
  <!-- @vue-expect-error A date belongs to a temporal field, not to a native date input. -->
  <Input type="date" label="Day" />
  <!-- @vue-expect-error No native control type is a text type. -->
  <Input type="color" label="Colour" />
</template>
