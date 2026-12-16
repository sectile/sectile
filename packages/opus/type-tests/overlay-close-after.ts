import { useOverlay, type AsyncWork, type OverlayCloseOutcome } from '@sectile/opus'

const dialog = useOverlay({ load: (id: string) => ({ id }) })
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
