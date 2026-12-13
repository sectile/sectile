<script setup lang="ts">
import { ref } from 'vue'
import { EmailField, PasswordField, SearchField, TelField, TextField, UrlField, koreaTelPolicies, type ClearableInputFieldExpose, type InputFieldExpose } from '@sectile/opus/text-input'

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
  <UrlField label="Website" :schemes="['https']" />
  <!-- @vue-expect-error Schemes are a list. -->
  <UrlField label="Website" schemes="https" />
  <TelField v-model="phone" label="Phone" :policies="{ parse: text => text || null, format: value => value }" />
  <TelField v-model="phone" label="Phone" :policies="koreaTelPolicies" />
  <SearchField ref="search" label="Search" :debounce="200" loading @search="details => reasons.push(`${details.query}:${details.reason}`)" />
</template>
