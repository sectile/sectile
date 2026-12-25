/** The search by typed names of a control that is made anew when its props change, also while a person is typing. */
import { computed, type ComputedRef } from 'vue'
import { createTypeaheadSession, type TypeaheadOptions, type TypeaheadRules } from '@sectile/core/typeahead'

export interface TypeaheadProps {
  readonly textValue?: ((id: string) => string) | undefined
  readonly typeahead?: TypeaheadRules | undefined
}

/**
 * Finds an item by its `textValue`, or by its ID. The functions are read when a letter is typed, so ones that are
 * written inline need no new control on every render. What has been typed outlives each control that is given it.
 */
export function useTypeahead(props: TypeaheadProps): ComputedRef<TypeaheadOptions<string>> {
  const session = createTypeaheadSession()
  const timeoutMs = computed(() => props.typeahead?.timeoutMs), ownRule = computed(() => props.typeahead?.matches !== undefined)
  return computed(() => ({
    session,
    textValue: (id) => props.textValue?.(id) ?? id,
    now: () => (props.typeahead?.now ?? Date.now)(),
    ...(ownRule.value ? { matches: (name: string, typed: string) => props.typeahead?.matches?.(name, typed) === true } : {}),
    ...(timeoutMs.value === undefined ? {} : { timeoutMs: timeoutMs.value }),
  }))
}

/** The same for a control whose IDs are seldom names: there is no search until the application names the items. */
export function useNamedTypeahead(props: TypeaheadProps): ComputedRef<TypeaheadOptions<string> | undefined> {
  const typeahead = useTypeahead(props), named = computed(() => props.textValue !== undefined)
  return computed(() => named.value ? typeahead.value : undefined)
}
