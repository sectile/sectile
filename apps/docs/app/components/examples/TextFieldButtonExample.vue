<script setup lang="ts">
import { CopiedIcon, CopyIcon } from '@sectile/opus'

const link = 'https://example.com/invite/7K2M-94QD'
</script>

<template>
  <UITextField :model-value="link" label="초대 링크" readonly>
    <template #trailing>
      <UICopyToClipboard v-slot="{ action, copied }" :value="link">
        <UIIconButton :icon="copied ? CopiedIcon : CopyIcon" label="초대 링크 복사" variant="ghost" :action="action" />
      </UICopyToClipboard>
    </template>
  </UITextField>
</template>
