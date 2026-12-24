import { provideFormControlMessages } from '@sectile/vue/form-boundary'
import { useMessages } from '../shared/opus.messages'
import { formMessages, type FormMessages } from './form.messages'

/** Shows this text when the headless control below the component is required and has no value. */
export function provideRequiredMessage(read: (messages: FormMessages) => string): void {
  const messages = useMessages('form', formMessages)
  provideFormControlMessages(issue => issue === 'missing' ? read(messages.value) : '')
}
