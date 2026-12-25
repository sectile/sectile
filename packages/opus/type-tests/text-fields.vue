<script setup lang="ts">
import { ref } from 'vue'
import { EmailField, NumberField, PasswordField, QuantityField, SearchField, TelField, TextField, URLField, koreaTelPolicies, type ClearableInputFieldExpose, type InputFieldExpose, type NumberFormat } from '@sectile/opus/text-input'

const amount: NumberFormat = { style: 'currency', currency: 'EUR', locale: 'de-DE' }
const phone = ref<string | null>(null)
const revealed = ref(false)
const search = ref<ClearableInputFieldExpose | null>(null)
const password = ref<InputFieldExpose | null>(null)
const reasons: string[] = []
</script>

<template>
  <TextField label="Name" />
  <!-- @vue-expect-error The password field needs an explicit autocomplete. -->
  <PasswordField label="Password" />
  <!-- @vue-expect-error Only the two password tokens are accepted. -->
  <PasswordField autocomplete="off" label="Password" />
  <PasswordField ref="password" v-model:revealed="revealed" autocomplete="new-password" :conceal-on="['submit', 'blur']" label="Password" />
  <EmailField label="Email" clearable @issue-change="issue => issue" />
  <URLField label="Website" :schemes="['https']" />
  <!-- @vue-expect-error Schemes are a list. -->
  <URLField label="Website" schemes="https" />
  <TelField v-model="phone" label="Phone" :policies="{ parse: text => text || null, format: value => value }" />
  <TelField v-model="phone" label="Phone" :policies="koreaTelPolicies" />
  <NumberField label="Price" :format="{ style: 'currency', currency: 'KRW' }" />
  <NumberField label="Price" :format="amount" />
  <QuantityField label="Weight" unit="kilogram" :format="{ minimumFractionDigits: 2 }" />
  <!-- @vue-expect-error A percentage is not the number that is edited. -->
  <NumberField label="Share" :format="{ style: 'percent' }" />
  <!-- @vue-expect-error A shortened number is not the number that is edited. -->
  <QuantityField label="Weight" unit="kilogram" :format="{ notation: 'compact' }" />
  <SearchField ref="search" label="Search" :debounce="200" loading @search="details => reasons.push(`${details.query}:${details.reason}`)" />
</template>
