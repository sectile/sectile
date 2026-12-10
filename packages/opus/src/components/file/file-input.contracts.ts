import type { FileInputRootEmits, FileInputRootExpose } from '@sectile/vue/form/file-input'

// The root's events reach the author unchanged.
export type FileInputEvents = Pick<FileInputRootEmits, 'update:modelValue' | 'change' | 'dragChange' | 'reject'>

export type FileInputExpose = FileInputRootExpose
