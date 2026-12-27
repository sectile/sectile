import { h } from 'vue'
import { PasswordFieldInput, PasswordFieldRoot, PasswordFieldToggle, type PasswordFieldAutocomplete } from '@sectile/vue/password-field'
import { SearchField, type SearchFieldExpose, type SearchFieldSearchDetails } from '@sectile/vue/search-field'
import { EmailField } from '@sectile/vue/email-field'
import { URLField } from '@sectile/vue/url-field'
import { TelField, koreaTelPolicies, type TelFieldPolicies } from '@sectile/vue/tel-field'
import { ComboboxRoot } from '@sectile/vue/combobox'
import { TagsInputRoot } from '@sectile/vue/tags-input'
import { TextField, type TextFieldModelModifiers } from '@sectile/vue/text'
import { TreeSelectRoot } from '@sectile/vue/tree-select'
import type { TelFieldPolicies as RootTelFieldPolicies } from '@sectile/vue'
import type { TelFieldPolicies as CoreTelFieldPolicies } from '@sectile/core/tel-text'

type Equal<Left, Right> = (<Value>() => Value extends Left ? 1 : 2) extends (<Value>() => Value extends Right ? 1 : 2) ? true : false
type Assert<Condition extends true> = Condition
type Props<Component extends abstract new (...arguments_: never) => { readonly $props: unknown }> = InstanceType<Component>['$props']

// The password input requires an explicit autocomplete token.
h(PasswordFieldInput, { autocomplete: 'new-password' })
h(PasswordFieldInput, { autocomplete: 'current-password' })
// @ts-expect-error autocomplete has no default.
h(PasswordFieldInput, {})
// @ts-expect-error only the two password tokens are accepted.
h(PasswordFieldInput, { autocomplete: 'off' })
// @ts-expect-error the toggle needs its fixed accessible name.
h(PasswordFieldToggle, {})
h(PasswordFieldToggle, { label: 'Show password' })
h(PasswordFieldRoot, { revealed: false, concealOn: ['submit', 'blur'], 'onUpdate:revealed': (revealed: boolean) => { void revealed } })
// @ts-expect-error unknown conceal triggers are rejected.
h(PasswordFieldRoot, { concealOn: ['focus'] })
type _autocomplete = Assert<Equal<PasswordFieldAutocomplete, 'current-password' | 'new-password'>>

// The type of every field is fixed: none of them declares a `type` prop.
type _noPasswordType = Assert<Equal<'type' extends keyof Props<typeof PasswordFieldInput> ? true : false, false>>
type _noSearchType = Assert<Equal<'type' extends keyof Props<typeof SearchField> ? true : false, false>>
type _noEmailType = Assert<Equal<'type' extends keyof Props<typeof EmailField> ? true : false, false>>
type _noUrlType = Assert<Equal<'type' extends keyof Props<typeof URLField> ? true : false, false>>
type _noTelType = Assert<Equal<'type' extends keyof Props<typeof TelField> ? true : false, false>>

// A template hands the modifiers of `v-model` over next to the text that they change.
h(TextField, { modelValue: '', modelModifiers: { lazy: true, trim: true, number: true } satisfies TextFieldModelModifiers })
h(ComboboxRoot, { label: 'City', items: [], inputValue: '', inputValueModifiers: { trim: true } })
h(TagsInputRoot, { label: 'Tags', inputValue: '', inputValueModifiers: { trim: true } })
h(TreeSelectRoot, { label: 'City', nodes: [], textValue: (id: string) => id, inputValue: '', inputValueModifiers: { trim: true } })
// @ts-expect-error a combobox searches for a text, so its model never becomes a number.
h(ComboboxRoot, { label: 'City', items: [], inputValue: '', inputValueModifiers: { number: true } })

// Search emits one details object per request.
h(SearchField, { debounce: 200, onSearch: (details: SearchFieldSearchDetails) => { const reason: 'enter' | 'debounce' | 'clear' = details.reason; void reason } })
declare const search: InstanceType<typeof SearchField>
const searchExpose: SearchFieldExpose = search
const cleared: boolean = searchExpose.clear()
void cleared

// Email, url and tel fields expose clear through their instance.
declare const email: InstanceType<typeof EmailField>
declare const url: InstanceType<typeof URLField>
declare const tel: InstanceType<typeof TelField>
const emailCleared: boolean = email.clear()
const urlCleared: boolean = url.clear()
const telCleared: boolean = tel.clear()
void [emailCleared, urlCleared, telCleared]

// The email and url fields take a message function and report the issue code.
h(EmailField, { messages: (issue, details) => `${issue}:${details.minLength ?? 0}`, 'onIssue-change': (issue: string | null) => { void issue } })
h(URLField, { schemes: ['https'], 'onUpdate:modelValue': (value: string) => { void value } })
// @ts-expect-error schemes are a list of strings.
h(URLField, { schemes: 'https' })

// The tel value is a canonical string or null, and policies take one argument each.
h(TelField, { modelValue: null, 'onUpdate:modelValue': (value: string | null) => { void value } })
const policies: TelFieldPolicies = { parse: (text: string) => text.length > 0 ? text : null, format: (value: string) => value }
const rootPolicies: RootTelFieldPolicies = policies
h(TelField, { policies: rootPolicies })
// The policies type is Core's, and the Korean preset is that type with both members present, offered from the field's subpath.
export type TelPoliciesAreCore = Assert<Equal<TelFieldPolicies, CoreTelFieldPolicies>>
export type RootTelPoliciesAreCore = Assert<Equal<RootTelFieldPolicies, CoreTelFieldPolicies>>
export type KoreaPresetIsCompletePolicies = Assert<Equal<typeof koreaTelPolicies, Required<TelFieldPolicies>>>
const koreaPolicies: TelFieldPolicies = koreaTelPolicies
h(TelField, { policies: koreaTelPolicies })
void koreaPolicies
// @ts-expect-error a policy that takes two arguments is not a public policy.
const widePolicy: TelFieldPolicies = { format: (value: string, extra: string) => value + extra }
void widePolicy
