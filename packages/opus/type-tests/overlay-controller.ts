import { Dialog, Popover, useControlledOverlay, useOverlay, type AsyncWork, type ControlledOverlay, type OverlayCloseOutcome, type OverlayController, type OverlayOpenOutcome, type OverlayOptions } from '@sectile/opus'
import { ref } from 'vue'

const shown = ref(false)
const owned: ControlledOverlay = useControlledOverlay({ open: shown, requestChange: next => { shown.value = next } })
const ownedOpen: boolean = owned.open.value
void ownedOpen
void useControlledOverlay({ open: () => shown.value, requestChange: () => {} })
// A panel takes either controller, and the data in its slots follows the one it got.
const ownedPanel = new Popover({ controller: owned })
const ownedData: Parameters<NonNullable<typeof ownedPanel['$slots']['body']>>[0]['data'] = undefined
const loadedPanel = new Dialog({ controller: useOverlay({ load: (id: string) => ({ id }) }) })
type LoadedData = Parameters<NonNullable<typeof loadedPanel['$slots']['body']>>[0]['data']
const loadedData: LoadedData = { id: 'a' }
void ownedData
void loadedData
// @ts-expect-error the owner opens the panel
void owned.requestOpen()
// @ts-expect-error an owner that is never asked keeps the panel from closing
void useControlledOverlay({ open: shown })

// Without `load` the overlay opens with its input as data.
const plain: OverlayController<undefined, undefined> = useOverlay()
const plainOpened: Promise<OverlayOpenOutcome<undefined>> = plain.requestOpen()
const note: OverlayController<string, string> = useOverlay({ triggerInput: () => 'draft' })
const noteOpened: Promise<OverlayOpenOutcome<string>> = note.requestOpen('saved')
void plainOpened
void noteOpened
// @ts-expect-error an input the overlay does not take
void note.requestOpen(1)
// @ts-expect-error the data type follows the input without `load`
const wrongData: OverlayController<string, number> = useOverlay({ triggerInput: () => 'draft' })
void wrongData
// @ts-expect-error an input-less overlay cannot claim an input type its trigger would not supply
const unsupplied: OverlayController<string, string> = useOverlay()
void unsupplied
// @ts-expect-error a typed input needs triggerInput or key
void useOverlay<string>({})
const keyed: OverlayController<string, string> = useOverlay({ key: (id: string) => id })
void keyed
// A promised input is awaited, like a `load` result.
const awaited: OverlayController<Promise<number>, number> = useOverlay({ triggerInput: () => Promise.resolve(1) })
void awaited

// Options typed as `OverlayOptions` still pass through a wrapper.
function useEntityDialog<T>(options: OverlayOptions<string, T>) {
  return useOverlay(options)
}
const entity: OverlayController<string, { id: string }> = useEntityDialog({ load: id => ({ id }) })
void entity

const dialog = useOverlay({ load: (id: string) => ({ id }) })
const loaded: Promise<OverlayOpenOutcome<{ id: string }>> = dialog.requestOpen('a')
void loaded
// @ts-expect-error a loading overlay needs its input
void dialog.requestOpen()
const save: AsyncWork<string, number> = async message => message.length
const confirm: AsyncWork<void, boolean> = async () => true

const saved: Promise<OverlayCloseOutcome<number>> = dialog.closeAfter(save, 'draft')
const confirmed: Promise<OverlayCloseOutcome<boolean>> = dialog.closeAfter(confirm)
void dialog.closeAfter(async () => 'done')
void dialog.closeAfter(async (_input: string | undefined) => 1)
void saved
void confirmed

// @ts-expect-error work that needs an input requires it
void dialog.closeAfter(save)
// @ts-expect-error the input must match the work
void dialog.closeAfter(save, 1)
