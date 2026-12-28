import { computed, effectScope, getCurrentScope, onScopeDispose, shallowRef, toValue, watch, type Component, type ComputedRef, type EffectScope, type MaybeRefOrGetter } from 'vue'
import { createTextMatcher } from '@sectile/core/text-match'
import type { LayerCloseReason } from '@sectile/vue/dialog'
import { useDataSource, type DataController, type DataSnapshot, type DataSource, type DataValue } from '@sectile/vue/data-source'

export interface CommandPaletteItem {
  readonly id: string
  readonly label: string
  readonly description?: string
  readonly detail?: string
  readonly icon?: Component
  readonly href?: string
}

export interface CommandPaletteExpose {
  readonly inputElement: HTMLInputElement | undefined
  /** Asks to close the dialog; an inline palette has nothing to close. */
  requestClose(reason?: LayerCloseReason): void
}

export type CommandPaletteGroup<Item extends CommandPaletteItem> = {
  readonly id: string
  readonly label: string
} & (
  // `filter` is a method, so a group stands beside groups whose items have other fields: it is given its own items alone.
  | { readonly items: readonly Item[]; filter?(query: string, items: readonly Item[]): readonly Item[]; readonly source?: never }
  | { readonly source: DataSource<string, readonly Item[]>; readonly initial?: DataValue<string, readonly Item[]>; readonly items?: never }
)

/**
 * Declares a group whose `filter` or `source` needs its types: their parameters are typed, and own fields of an item
 * stay known where the palette gives the item back. A group of plain items needs no function.
 */
export function defineCommandPaletteGroup<Item extends CommandPaletteItem>(group: CommandPaletteGroup<Item>): CommandPaletteGroup<Item> {
  return group
}

interface Reader<Item extends CommandPaletteItem> {
  readonly scope: EffectScope
  readonly source: DataSource<string, readonly Item[]>
  readonly controller: DataController<string, readonly Item[]>
  query?: string | undefined
}

export interface CommandPaletteOptions<Item extends CommandPaletteItem> {
  readonly groups: MaybeRefOrGetter<readonly CommandPaletteGroup<Item>[]>
  readonly query: MaybeRefOrGetter<string>
  readonly active?: MaybeRefOrGetter<boolean>
}

export type CommandPaletteResult<Item extends CommandPaletteItem> = {
  id: string
  label: string
  items: readonly Item[]
} & (
  | { status: 'ready'; retry?: undefined }
  | {
      status: DataSnapshot<string, readonly Item[]>['status']
      retry: DataController<string, readonly Item[]>['retry'] | undefined
    }
)

export function useCommandPalette<Item extends CommandPaletteItem>(options: CommandPaletteOptions<Item>): ComputedRef<CommandPaletteResult<Item>[]> {
  const readers = shallowRef(new Map<string, Reader<Item>>())
  const query = computed(() => toValue(options.query).trim())
  const active = computed(() => toValue(options.active) ?? true)

  watch(() => toValue(options.groups), definitions => {
    const previous = readers.value
    const next = new Map<string, Reader<Item>>()
    const seen = new Set<string>()
    for (const group of definitions) {
      if (seen.has(group.id)) throw new TypeError(`Duplicate command group: ${group.id}`)
      seen.add(group.id)
    }
    for (const group of definitions) {
      const source = group.source
      if (!source) continue
      const candidate = previous.get(group.id)
      if (candidate?.source === source) {
        next.set(group.id, candidate)
      } else {
        const scope = effectScope(true)
        const controller = scope.run(() => useDataSource(source, { initial: group.initial }))!
        next.set(group.id, { source, controller, scope })
      }
    }
    if (previous.size === next.size && [...next].every(([id, reader]) => previous.get(id) === reader)) return
    try {
      readers.value = next
    } finally {
      for (const [id, owner] of previous) if (next.get(id) !== owner) owner.scope.stop()
    }
  }, { immediate: true, flush: 'sync' })

  watch([query, active, readers], ([term, enabled, current]) => {
    const requested = enabled && term ? term : undefined
    for (const reader of current.values()) {
      // A source or an abort listener can change the query or groups synchronously.
      if (query.value !== term || active.value !== enabled || readers.value !== current) return
      if (reader.query === requested) continue
      reader.query = requested
      if (requested === undefined) reader.controller.cancel()
      else void reader.controller.request(requested)
    }
  }, { immediate: true, flush: 'sync' })

  if (getCurrentScope()) onScopeDispose(() => {
    for (const { scope } of readers.value.values()) scope.stop()
  })

  const matcher = computed(() => createTextMatcher(query.value))
  return computed(() => toValue(options.groups).map(group => {
    if (!group.source) {
      const items = group.items ?? []
      return {
        id: group.id, label: group.label, status: 'ready' as const,
        items: group.filter ? group.filter(query.value, items) : query.value
          ? items.filter(item => matcher.value.test(`${item.label} ${item.description ?? ''}`)) : items,
      }
    }
    const reader = readers.value.get(group.id)
    const snapshot = reader?.controller.snapshot.value
    const current = snapshot?.query === query.value
    const retry = active.value && current && snapshot.status === 'failed' && reader ? () => {
      if (!active.value || query.value !== snapshot.query || readers.value.get(group.id) !== reader
        || reader.controller.snapshot.value !== snapshot) return Promise.resolve(undefined)
      return reader.controller.retry()
    } : undefined
    return {
      id: group.id, label: group.label, status: current ? snapshot.status : 'idle' as const, retry,
      items: snapshot?.data?.query === query.value ? snapshot.data.result : [],
    }
  }))
}
