<script setup lang="ts">
import type { FileUploadAdapter } from '@sectile/opus'
import FileUploadQueueDemo from './sources/file-upload-queue.vue'

const filenames = ['요구사항.txt', '신규 주문 관리 화면 접근성 검토 및 배포 승인 체크리스트.txt', '작업 안내.txt']
const items = filenames.map(name => ({
  id: name,
  file: new File(['로컬 예제'], name, { type: 'text/plain' }),
}))

let failOnce = true
const adapter: FileUploadAdapter<File, string> = ({ file, signal }) => ({
  result: (async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 1200))
    signal.throwIfAborted()
    if (failOnce && file.name === items[0]?.file.name) {
      failOnce = false
      throw new Error('파일을 전송하지 못했습니다.')
    }
    return file.name
  })(),
})
</script>

<template>
  <FileUploadQueueDemo :items :adapter />
</template>
