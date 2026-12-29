export interface ApiNote {
  description: string
  label?: string
  default?: string
  example?: string
  group?: string
  owner?: string
  topic?: true
}

export type ApiNotes = Readonly<Record<string, string | ApiNote>>

export function guideTopic(note: string | ApiNote): ApiNote {
  return { ...(typeof note === 'string' ? { description: note } : note), topic: true }
}

export interface DeclaredApiMember {
  name: string
  eventName?: string
  type: string
  typeSummary?: string
  /** Build-time highlighted HTML of the type. */
  typeHtml?: string
  required?: boolean
  /** The value of a prop that is left out, as the component declares it. */
  default?: string
  /** The one that the component behind it declares, which holds while the component gives no other. */
  inheritedDefault?: string
  description?: string
  relatedTypes?: readonly string[]
}

export interface ExampleLink {
  to: { path: string; hash: string }
  label: string
}

export interface ReferenceRow extends ApiNote {
  name: string
  anchor?: string
  declaration?: DeclaredApiMember
  exampleLink?: ExampleLink
}

export function guideApiRows(slug: string, notes?: ApiNotes): ReferenceRow[] {
  const states = stateApiNotes(slug)
  const all = { ...notes }
  for (const [name, note] of Object.entries({ ...states, ...(framedFieldPages.has(slug) ? fieldEdgeNotes : {}) })) all[name] ??= note
  return Object.entries(all).map(([name, note]) => {
    const state = states[name]
    return { name, ...(typeof state === 'object' ? state : {}), ...(typeof note === 'string' ? { description: note } : note) }
  })
}

export interface ReferenceGroup {
  id: string
  title: string
  entries: ReferenceRow[]
}

const partGroups = ['구조와 배치', '팝업과 위치', '값 입력과 선택', '탐색과 동작', '값과 상태 표시', '공용 부품'] as const
const apiGroups = ['속성과 모델', '입력 상태', '데이터 소스와 컨트롤러', '링크', '슬롯', '이벤트와 명령', '메서드', '컴포저블', '팩토리와 유틸리티', '스타일'] as const
const sectionIDs: Readonly<Record<string, string>> = {
  '구조와 배치': 'structure', '팝업과 위치': 'popup', '값 입력과 선택': 'input', '공용 부품': 'shared',
  '탐색과 동작': 'action', '값과 상태 표시': 'display', '속성과 모델': 'props', '입력 상태': 'input-state', '데이터 소스와 컨트롤러': 'source',
  '링크': 'links', '슬롯': 'slots', '이벤트와 명령': 'events', '메서드': 'methods', '컴포저블': 'composables',
  '팩토리와 유틸리티': 'factories', '스타일': 'styles',
}

export function helperGroup(name: string) {
  if (/^use[A-Z]/.test(name)) return '컴포저블'
  if (/^(?:create|track)[A-Z]/.test(name)) return '팩토리와 유틸리티'
}

export function componentGroup(name: string) {
  if (/^(?:Tabular\w+|Reorder(?:Group|Feedback)|Menu(?:Item|ItemLink|Separator|SubContent))$/.test(name)) return '공용 부품'
  if (/\.(?:Provider|Root|Header|HeaderRow|ColumnHeader|Body|Row|Cell)$/.test(name)) return '구조와 배치'
  if (/(?:Portal|Overlay|Backdrop|Anchor|Arrow|SubContent|Viewport)$/.test(name)
    || /^(?:SharedPopover|SharedTooltip)$/.test(name)
    || /^(?:AlertDialog|Dialog|Drawer|Sheet|Tooltip|Popover|Select|Combobox|TreeSelect|CascadeSelect|Menu(?:Button)?|ContextMenu|.*Picker)Content$/.test(name)) return '팝업과 위치'
  if (/(?:SelectionControl|Editor|Input|Select|Slider|Thumb|Cell|Picker|TimeChoices|EditTrigger)$/.test(name) && !/(HeaderCell|ColumnHeader)$/.test(name)
    || /^(?:CheckboxGroup|CheckboxTree|RadioGroup|Select|Combobox|Listbox|TreeSelect|CascadeSelect|ToggleGroup)Item$/.test(name)) return '값 입력과 선택'
  if (/(?:Trigger|Disclosure|Close|Previous\w*|Next\w*|First|Last|Clear|Handle|Move|Link|Pause|Reset|Submit|Delete|Increment|Decrement|LoadEarlier|LoadNewer|Control|Dropzone|MenuItem)$/.test(name)) return '탐색과 동작'
  if (/(?:Indicator|Value(?:Text)?|Label|Description|Title|Status|Message|Legend|GridLines|Heading|Caption|Thumb|Icon|Preview|Swatch|Range|Track|Segment|Empty|Series|Line|Bar|Bars|Scatter|Pie|Donut|Heatmap|Candlesticks)$/.test(name)) return '값과 상태 표시'
  return '구조와 배치'
}

export function apiGroup(name: string, description: string) {
  if (name.startsWith('--') || name.startsWith('data-') || name.includes('CSS 변수')) return '스타일'
  if (name.startsWith('@') || /^(?:commit-edit|move-cell|edit-start|request-bulk-selection|set-row-selection|request-window|plan-change)\b/.test(name)) return '이벤트와 명령'
  if (name.includes('#')) return '슬롯'
  if (/^(?:to|href|external|rel|target|download|no-prefetch|prefetch(?:-on)?)(?:\b|\s)/.test(name)) return '링크'
  if (/^(?:readonly|disabled|loading|required|invalid)(?:\b|\s)/.test(name)) return '입력 상태'
  if (/^use[A-Z]/.test(name)) return '컴포저블'
  if (/^create[A-Z]/.test(name)) return '팩토리와 유틸리티'
  if (/^(?:(?:source|defaultAccessState|defaultExpansion|rowSelection|expansion|isCellDisabled)\b|controller\.)/.test(name)) return '데이터 소스와 컨트롤러'
  if (name.includes('(') || /^scroll(?:To|By)/.test(name)) return '메서드'
  if (description.endsWith('이벤트입니다.')) return '이벤트와 명령'
  return '속성과 모델'
}

const inputStatePages = new Set([
  'text-field', 'password-field', 'email-field', 'url-field', 'tel-field', 'search-field',
  'editable', 'pin-input', 'tags-input', 'number-field', 'spin-button', 'quantity-field',
  'slider', 'multi-thumb-slider', 'file-input', 'file-upload',
  'checkbox', 'checkbox-group', 'checkbox-tree', 'radio-group', 'switch', 'toggle-group',
  'select', 'combobox', 'listbox', 'tree-select', 'cascade-select', 'transfer', 'color-picker', 'rating',
  'calendar', 'range-calendar', 'date-field', 'date-range-field',
  'time-field', 'time-range-field', 'date-time-field', 'date-time-range-field',
])

export function stateApiNotes(slug: string): ApiNotes {
  if (!inputStatePages.has(slug)) return {}
  return {
    readonly: { group: '입력 상태', description: '값을 유지하고 사용자 조작으로 변경되는 것을 막습니다. 읽기와 탐색은 계속 지원합니다.' },
    disabled: { group: '입력 상태', description: '입력과 선택을 비활성화합니다. 네이티브 입력은 <kbd>Tab</kbd> 순서에서 빠집니다.' },
  }
}

/** Fields with a frame, which take an icon, a button or a text at each end. */
const framedFieldPages = new Set([
  'text-field', 'password-field', 'email-field', 'url-field', 'tel-field', 'search-field',
  'tags-input', 'number-field', 'quantity-field', 'select', 'combobox', 'tree-select', 'cascade-select',
  'date-field', 'date-range-field', 'time-field', 'time-range-field', 'date-time-field', 'date-time-range-field',
])

export const fieldEdgeNotes:Readonly<Record<string, string>> = {
  icon: '값 앞에 아이콘을 표시합니다. 버튼이나 글자는 `#leading`에 넣습니다.',
  'trailing-icon': '값 뒤에 아이콘을 표시합니다. 버튼이나 글자는 `#trailing`에 넣습니다.',
  '#leading': '값 앞에 버튼이나 글자를 넣습니다. `icon` 대신 표시하며, IconButton은 입력칸에 맞는 크기가 됩니다.',
  '#trailing': '값 뒤에 버튼이나 글자를 넣습니다. `trailing-icon` 대신 표시하며, 지우기 버튼 다음에 놓입니다. IconButton은 입력칸에 맞는 크기가 됩니다.',
}

export function referenceBlocks(entries: readonly ReferenceRow[], kind: 'parts' | 'api', component: string) {
  if (kind === 'parts' || !entries.some(entry => entry.owner)) {
    return [{ id: '', owner: undefined, groups: groupReferences(entries, kind) }]
  }

  const byOwner = new Map<string, ReferenceRow[]>([[component, []]])
  for (const entry of entries) {
    const owner = entry.owner ?? component
    const rows = byOwner.get(owner)
    if (rows) rows.push(entry)
    else byOwner.set(owner, [entry])
  }
  const usedGroups = new Set<string>()
  return [...byOwner].filter(([, rows]) => rows.length).map(([owner, rows]) => {
    const id = owner.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/\s+/g, '-').toLowerCase()
    const groups = groupReferences(rows, kind).map(group => {
      const groupId = usedGroups.has(group.id) ? `${id}-${group.id}` : group.id
      usedGroups.add(group.id)
      return { ...group, id: groupId }
    })
    return { id, owner, groups }
  })
}

export function groupReferences(entries: readonly ReferenceRow[], kind: 'parts' | 'api'): ReferenceGroup[] {
  const order: readonly string[] = kind === 'parts' ? partGroups : apiGroups
  const groups = new Map<string, ReferenceRow[]>()
  for (const entry of entries) {
    const group = entry.group ?? (kind === 'parts' ? componentGroup(entry.name) : apiGroup(entry.label ?? entry.name, entry.description))
    const rows = groups.get(group)
    if (rows) rows.push(entry)
    else groups.set(group, [entry])
  }
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([title, entries]) => ({
    id: sectionIDs[title] ?? title,
    title,
    entries: title === '속성과 모델' ? [...entries].sort((a, b) => modelPriority(a.label ?? a.name) - modelPriority(b.label ?? b.name)) : entries,
  }))
}

function modelPriority(name: string) {
  if (name === 'v-model') return 0
  if (name.startsWith('v-model:')) return 1
  return 2
}
