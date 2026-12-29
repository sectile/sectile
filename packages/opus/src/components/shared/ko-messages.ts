import { asyncContentMessagesKo } from '../async-content/async-content.messages'
import { buttonMessagesKo } from '../button/button.messages'
import { canvasMessagesKo } from '../canvas/canvas.messages'
import { chartMessagesKo } from '../chart/chart.messages'
import { clearMessagesKo } from '../clear/clear.messages'
import { collectionMessagesKo } from '../collection/collection.messages'
import { colorPickerMessagesKo } from '../color-picker/color-picker.messages'
import { dashboardMessagesKo } from '../dashboard/dashboard.messages'
import { fileMessagesKo } from '../file/file.messages'
import { formMessagesKo } from '../form/form.messages'
import { hierarchicalMessagesKo } from '../hierarchical/hierarchical.messages'
import { lightboxMessagesKo } from '../lightbox/lightbox.messages'
import { menuMessagesKo } from '../menu/menu.messages'
import { navigationMessagesKo } from '../navigation/navigation.messages'
import { overlayMessagesKo } from '../overlay/overlay.messages'
import { toastMessagesKo } from '../overlay/toast.messages'
import { progressMessagesKo } from '../progress/progress.messages'
import { confirmMessagesKo } from '../providers/providers.messages'
import { selectMessagesKo } from '../select/select.messages'
import { selectionMessagesKo } from '../selection/selection.messages'
import { tabularMessagesKo } from '../tabular/tabular.messages'
import { tagsInputMessagesKo } from '../tags-input/tags-input.messages'
import { temporalMessagesKo } from '../temporal/temporal.messages'
import { textInputMessagesKo } from '../text-input/text-input.messages'
import type { OpusMessages } from './opus.messages'

/** Korean built-in text for every area; pass it to `AppProvider` as `messages`. */
export const koMessages: OpusMessages = {
  asyncContent: asyncContentMessagesKo,
  button: buttonMessagesKo,
  canvas: canvasMessagesKo,
  chart: chartMessagesKo,
  clear: clearMessagesKo,
  collection: collectionMessagesKo,
  colorPicker: colorPickerMessagesKo,
  confirm: confirmMessagesKo,
  dashboard: dashboardMessagesKo,
  file: fileMessagesKo,
  form: formMessagesKo,
  hierarchical: hierarchicalMessagesKo,
  lightbox: lightboxMessagesKo,
  menu: menuMessagesKo,
  navigation: navigationMessagesKo,
  overlay: overlayMessagesKo,
  progress: progressMessagesKo,
  select: selectMessagesKo,
  selection: selectionMessagesKo,
  tabular: tabularMessagesKo,
  tagsInput: tagsInputMessagesKo,
  temporal: temporalMessagesKo,
  textInput: textInputMessagesKo,
  toast: toastMessagesKo,
}
