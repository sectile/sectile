import {
  connectImage, createImageGroup, type ImageConnection, type ImageErrorCode, type ImageGroup, type ImageHold, type ImageSnapshot, type ImageStatus,
} from '@sectile/dom/image'
const element = document.createElement('img')
const result = connectImage({ element, onChange(snapshot) {
  const value: ImageSnapshot = snapshot, status: ImageStatus = value.status
  const selected: string = value.currentSrc, width: number = value.naturalWidth
  void status; void selected; void width
  // @ts-expect-error The native resource snapshot is immutable.
  value.status = 'ready'
} })
if (result.ok) {
  const connection: ImageConnection = result.value
  const changed = connection.invalidate()
  if (!changed.ok) { const code: ImageErrorCode = changed.error.code; void code }
  connection.refresh(); connection.getSnapshot(); connection.disconnect()
}
const group: ImageGroup = createImageGroup()
connectImage({ element, group, prerendered: true, onChange({ held }) { const value: boolean = held; void value } })
const hold: ImageHold = group.hold(element, () => {}); hold.settle(); hold.release()
// @ts-expect-error A group holds an image until it calls back.
group.hold(element)
// @ts-expect-error An actual HTML image is required, not a display container.
connectImage({ element: document.createElement('div'), onChange() {} })
// @ts-expect-error Resource observation needs its scoped publication owner.
connectImage({ element })
// @ts-expect-error Source mutation is caller-owned, not another image request API.
connectImage({ element, src: '/avatar.png', onChange() {} })
