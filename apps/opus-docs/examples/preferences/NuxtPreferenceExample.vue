<script setup lang="ts">
import PreferenceScopesExample from './PreferenceScopesExample.vue'
import { usePreferenceCookie } from './usePreferenceCookie'

const storage = usePreferenceCookie('opus-example-editor')
</script>

<template>
  <PreferenceScopesExample :storage="storage" />
</template>
