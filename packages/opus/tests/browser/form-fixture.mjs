// One Opus control per form, to submit it empty or with a text in an English browser while the application speaks Korean.
import {
  AppProvider, ColorPicker, DateField, DateRangeField, DateTimeField, DateTimeRangeField, Form, FormField, FormSubmit, NumberField,
  QuantityField, SpinButton, TelField, TimeField, TimeRangeField, koMessages,
} from '@sectile/opus'
import '@sectile/opus/styles.css'
import { createApp, h, nextTick, shallowRef } from 'vue'
import { controls as empty, fields, filled } from './form-controls.mjs'
import { foreignText } from './theme-text.mjs'

const controls = { ...empty, native: ['input'] }
const refusable = { ...empty, ...filled }
/** A color that nothing else has. */
const DANGER = 'rgb(1, 2, 3)', HINT = 'rgb(3, 2, 1)'

/** Controls that hold a typed text until it is settled, and the value they start from. */
const typed = {
  'tel': [TelField],
  'number': [NumberField],
  'quantity': [QuantityField, { unit: 'metre' }],
  'price': [NumberField, { format: { style: 'currency', currency: 'KRW' } }],
  'weight': [QuantityField, { unit: 'kilogram', format: { locale: 'de-DE', minimumFractionDigits: 2 } }],
  'spin': [SpinButton, { min: 0, max: 100 }, '0'],
  'color': [ColorPicker, {}, '#000000'],
  'date': [DateField, { picker: true }],
  'time': [TimeField],
  'date-time': [DateTimeField],
  'date-range': [DateRangeField, { picker: true }],
  'time-range': [TimeRangeField, { precision: 'minute' }],
  'date-time-range': [DateTimeRangeField],
}

let app
let submits = 0
let sent
addEventListener('submit', (event) => {
  // A Form that refuses the submission prevents it as well.
  if (event.defaultPrevented) return
  submits++
  sent = [...new FormData(event.target).values()]
  event.preventDefault()
})

window.opusForm = {
  controls: Object.keys(controls),
  refusable: Object.keys(refusable),
  fields,
  typed: Object.keys(typed),
  /** Shows a control that takes typed text, optional, with a value of its own or one the application owns. */
  async mountTyped(name, plain, owned) {
    app?.unmount()
    submits = 0
    sent = undefined
    const [component, props, initial = null] = typed[name], value = shallowRef(initial)
    const model = () => owned ? { 'modelValue': value.value, 'onUpdate:modelValue': (next) => { value.value = next } } : initial === null ? {} : { defaultValue: initial }
    const content = () => plain
      ? h('form', null, [h(component, { ...props, ...model(), name: 'x', 'aria-label': 'Label' })])
      : h(Form, null, () => h(FormField, { name: 'x', label: 'Label' }, () => h(component, { ...props, ...model() })))
    app = createApp({ render: () => h(AppProvider, { messages: koMessages, locale: 'ko-KR' }, content) })
    app.mount('#app')
    await nextTick()
    document.querySelector('form input:not([type="hidden"], [type="range"])').focus()
  },
  /** Shows numbers in a format, two of them under one name, and lists what the inputs report. */
  async mountNumbers() {
    app?.unmount()
    const events = window.opusForm.events = [], price = { style: 'currency', currency: 'KRW' }
    const report = { onInput: event => events.push(`input ${event.target.value}`), onChange: event => events.push(`change ${event.target.value}`) }
    app = createApp({ render: () => h(AppProvider, { locale: 'ko-KR' }, () => h('form', report, [
      h('button', { type: 'button' }, 'Before'),
      ...['1234567', '1000'].map((defaultValue, index) => h(NumberField, {
        defaultValue, 'name': 'price', 'format': price, 'aria-label': `Price ${index + 1}`, 'onUpdate:modelValue': value => events.push(`value ${value}`),
      })),
      h(QuantityField, { name: 'weight', unit: 'kilogram', label: 'Weight', format: { locale: 'de-DE', minimumFractionDigits: 2 }, defaultValue: { value: '1234.5', unit: 'kilogram' } }),
      h(NumberField, { 'defaultValue': '5000', 'name': 'fixed', 'format': price, 'readonly': true, 'aria-label': 'Fixed' }),
      h('button', { type: 'button' }, 'After'),
    ])) })
    app.mount('#app')
    await nextTick()
  },
  /** Submits while the text is still being typed, as a shortcut of the application does. */
  submit: () => document.querySelector('form').requestSubmit(),
  /** Shows a control in a form of Opus with a FormField, or in a plain form. */
  async mount(name, plain) {
    app?.unmount()
    submits = 0
    const [component, props] = controls[name]
    const content = () => plain
      ? h('form', null, [h(component, { ...props, name: 'x', required: true, 'aria-label': 'Label' }), h('button', 'Submit')])
      : h(Form, null, () => [h(FormField, { name: 'x', label: 'Label', required: true }, () => h(component, props)), h(FormSubmit, null, () => 'Submit')])
    app = createApp({ render: () => h(AppProvider, { messages: koMessages, locale: 'ko-KR' }, content) })
    app.mount('#app')
    await nextTick()
  },
  /**
   * What a control shows and tells while the application has a problem with its value: the lines in the color of a refusal
   * before and after that, and whether a part that takes the focus, or a group with a role around it, is marked and
   * described. A reader does not hear what an element without a role says of itself.
   */
  async refused(name, look) {
    app?.unmount()
    document.documentElement.style.setProperty('--opus-color-danger', DANGER)
    const [component, given] = refusable[name], props = { ...given, ...look }, issues = shallowRef([]), message = 'Take another value'
    app = createApp({ render: () => h(AppProvider, null, () => h(Form, { issues: issues.value }, () => h(FormField, { name: 'x', label: 'Label' }, () => h(component, props)))) })
    app.mount('#app')
    await nextTick()
    const parts = () => [...document.querySelectorAll('.opus-form-field *')].filter(part => part.checkVisibility() && !part.closest('.opus-form-field__label, .opus-form-field__error'))
    const lines = async () => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      for (const animation of document.getAnimations()) animation.finish()
      return parts().flatMap(part => ['', '::before', '::after'].filter((pseudo) => {
        const style = getComputedStyle(part, pseudo)
        if (pseudo !== '' && style.content === 'none') return false
        const side = ['Top', 'Bottom'].some(edge => style[`border${edge}Style`] !== 'none' && style[`border${edge}Width`] !== '0px' && style[`border${edge}Color`] === DANGER)
        return side || style.boxShadow.includes(DANGER) || (part.matches('svg') && style.stroke === DANGER)
      }).map(pseudo => `${part.localName}${pseudo}`))
    }
    const before = await lines()
    issues.value = [{ path: 'x', message }]
    await nextTick()
    const after = await lines()
    document.documentElement.style.removeProperty('--opus-color-danger')
    const spoken = ':is([role], button, input, textarea, select)'
    const says = part => part?.getAttribute('aria-describedby')?.split(' ').some(id => document.getElementById(id)?.textContent.trim() === message)
    const told = parts().filter(part => part.tabIndex >= 0).some((part) => {
      if (part.closest(`${spoken}[aria-invalid="true"]`) === null) return false
      for (let around = part.closest(spoken); around !== null; around = around.parentElement?.closest(spoken)) if (says(around)) return true
      return false
    })
    return { before, after, told }
  },
  /**
   * The hints that an empty control shows: the text, whether it has the one color of a hint, and how much of it is cut.
   * A control without a hint of its own gets one from the application.
   */
  async hints(name, locale, size) {
    const theme = document.head.appendChild(document.createElement('style'))
    theme.textContent = `:root, [data-opus-theme] { --opus-color-placeholder: ${HINT} !important }`
    const [component, props] = empty[name], messages = locale === 'ko-KR' ? { messages: koMessages } : {}
    const shown = async (own) => {
      app?.unmount()
      app = createApp({ render: () => h(AppProvider, { locale, ...messages }, () => h(component, { ...props, ...own, size, 'aria-label': 'Label' })) })
      app.mount('#app')
      await nextTick()
      const inputs = [...document.querySelectorAll('#app :is(input, textarea):placeholder-shown')].filter(input => input.placeholder !== '' && input.checkVisibility()).map((input) => {
        const style = getComputedStyle(input), text = document.body.appendChild(document.createElement('span'))
        for (const property of ['font', 'fontFamily', 'fontSize', 'fontWeight', 'fontVariantNumeric', 'letterSpacing']) text.style[property] = style[property]
        text.style.cssText += 'position: absolute; white-space: pre'
        text.textContent = input.placeholder
        const { width } = text.getBoundingClientRect(), { color, opacity } = getComputedStyle(input, '::placeholder')
        text.remove()
        // The client width of an input has no padding in it.
        const room = input.clientWidth
        return { text: input.placeholder, colored: color === HINT && opacity === '1', cut: input.localName === 'textarea' ? 0 : width - room }
      })
      const parts = [...document.querySelectorAll('#app :is([data-placeholder], .opus-placeholder)')].filter(part => part.checkVisibility()).map(part =>
        ({ text: part.textContent.trim(), colored: getComputedStyle(part).color === HINT, cut: part.scrollWidth - part.clientWidth }))
      return [...inputs, ...parts]
    }
    const hints = await shown({})
    const result = hints.length > 0 ? hints : await shown({ placeholder: 'Hint' })
    theme.remove()
    return result
  },
  /** How many parts of a field have the line of an outline, and how many are filled without one, in a look. */
  async look(name, variant) {
    app?.unmount()
    const line = 'rgb(1, 2, 4)', fill = 'rgb(4, 2, 1)', theme = document.head.appendChild(document.createElement('style'))
    theme.textContent = `:root, [data-opus-theme] { --opus-color-border: ${line} !important; --opus-color-surface-muted: ${fill} !important }`
    const [component, props] = refusable[name]
    app = createApp({ render: () => h(AppProvider, null, () => h(component, { ...props, variant, 'aria-label': 'Label' })) })
    app.mount('#app')
    await nextTick()
    for (const animation of document.getAnimations()) animation.finish()
    const styles = [...document.querySelectorAll('#app *')].filter(part => part.checkVisibility()).map(part => getComputedStyle(part))
    const drawn = styles.filter(style => style.borderTopStyle !== 'none' && style.borderTopWidth !== '0px')
    const count = { lined: drawn.filter(style => style.borderTopColor === line).length, filled: drawn.filter(style => style.backgroundColor === fill && style.borderTopColor === 'rgba(0, 0, 0, 0)').length }
    theme.remove()
    return count
  },
  /** What the texts of a control and of its field have from the page around them instead of the theme. */
  async foreignText(name) {
    app?.unmount()
    const [component, props] = refusable[name], field = { name: 'x', label: 'Label', description: 'Description', required: name in empty }
    app = createApp({ render: () => h(AppProvider, null, () => h(Form, { issues: [{ path: 'x', message: 'Message' }] }, () => h(FormField, field, () => h(component, props)))) })
    app.mount('#app')
    await nextTick()
    return foreignText([document.querySelector('.opus-form-field')])
  },
  read() {
    const form = document.querySelector('form')
    return {
      submits,
      sent,
      shown: form.querySelector('.opus-form-field__error')?.textContent.trim() ?? '',
      native: [...form.elements].find(element => element.willValidate && !element.validity.valid)?.validationMessage ?? '',
      focused: document.activeElement !== document.body && document.activeElement.type !== 'submit' && form.contains(document.activeElement),
    }
  },
}
