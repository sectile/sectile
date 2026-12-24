import { provideFormControlMessages } from '@sectile/vue/form-boundary'
import type { Ref } from 'vue'
import type { TemporalMessages } from './temporal.messages'

type RequiredText = 'dateRequired' | 'timeRequired' | 'dateTimeRequired' | 'rangeRequired'

/** Shows why the headless temporal control below the component has no value, or not the one that was typed. */
export function provideTemporalIssues(messages: Readonly<Ref<TemporalMessages>>, required: RequiredText): void {
  provideFormControlMessages((issue, { format, min, max }) => {
    switch (issue) {
      case 'missing': return messages.value[required]
      case 'invalid-format': return messages.value.formatInvalid(format)
      case 'out-of-range': return messages.value.outOfRange(min, max)
      case 'step-mismatch':
      case 'unavailable': return messages.value.unavailable
      case 'reversed': return messages.value.rangeReversed
      default: return ''
    }
  })
}
