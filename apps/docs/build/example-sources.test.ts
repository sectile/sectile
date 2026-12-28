import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { basename, posix } from 'node:path'
import { fileURLToPath } from 'node:url'
import { styleTokens } from '@sectile/opus/theme'
import { parseHTML } from 'linkedom'
import ts from 'typescript'
import { parse, type SFCDescriptor } from 'vue/compiler-sfc'
import { catalog } from '../app/data/catalog.ts'
import { catalogExampleSourcePath } from '../app/data/catalog-example-paths.ts'
import { catalogGuides, catalogPrimaryPreview } from '../app/data/catalog-guides.ts'
import { createInternalSearch } from '../app/data/docs-search.ts'
import { standaloneApi } from '../app/data/standalone-references.ts'
import type { ExampleSourceFile } from '../app/utils/example-source-file.ts'
import { highlightExampleCode } from '../app/utils/syntax-highlighting.ts'
import { prepareInternalCodeHighlight, rememberInternalCodeHighlight } from '../app/utils/internal-code-highlight.ts'
import { formatVueExample } from './docs-code-formatting.ts'
import { highlightExamples } from './example-source-plugin.ts'

type TemplateNodes = NonNullable<NonNullable<SFCDescriptor['template']>['ast']>['children']
type TemplateElement = Extract<TemplateNodes[number], { type: 1 }>

function* elements(nodes: TemplateNodes): Generator<TemplateElement> {
  for (const node of nodes) {
    if (node.type !== 1) continue
    yield node
    yield* elements(node.children)
  }
}

const previewControlTags = new Set([
  'button', 'input', 'select', 'textarea',
  'UIButton', 'UIIconButton', 'UITextField', 'UISelect', 'UICheckbox', 'UISwitch', 'UIToggleButton',
])
const chartControlParts = new Set(['UIChartViewControls', 'UIChartZoomControl', 'UIChartPanControl', 'UIChartResetView'])

function* chartExampleActions(nodes: TemplateNodes): Generator<TemplateElement> {
  for (const node of nodes) {
    if (node.type !== 1 || chartControlParts.has(node.tag)) continue
    if (previewControlTags.has(node.tag)) yield node
    yield* chartExampleActions(node.children)
  }
}

function setupOnlyImports(descriptor: SFCDescriptor, filename: string): string[] {
  if (!descriptor.script || !descriptor.scriptSetup) return []
  const module = ts.createSourceFile(`${filename}.ts`, descriptor.script.content, ts.ScriptTarget.Latest)
  const moduleNames = new Set(module.statements.filter(statement => !ts.isImportDeclaration(statement))
    .flatMap(statement => statement.getText(module).match(/[\w$]+/g) ?? []))
  const setupNames = new Set(`${descriptor.scriptSetup.content}\n${descriptor.template?.content ?? ''}`.match(/[\w$]+/g))
  const names = []
  for (const statement of module.statements.filter(ts.isImportDeclaration)) {
    const clause = statement.importClause
    if (!clause || clause.isTypeOnly) continue
    if (clause.name) names.push(clause.name.text)
    const bindings = clause.namedBindings
    if (!bindings) continue
    if (ts.isNamespaceImport(bindings)) names.push(bindings.name.text)
    else names.push(...bindings.elements.filter(binding => !binding.isTypeOnly).map(binding => binding.name.text))
  }
  return names.filter(name => !moduleNames.has(name) && setupNames.has(name))
}

// Copyable files whose timer is the demonstrated subject rather than a stand-in for a service.
const demonstratedTimers = new Set<string>([])

// Opus hooks an example may set: the style tokens Opus publishes and the variables and attributes the API reference documents.
const documentedHooks = JSON.stringify([catalogGuides, standaloneApi]).match(/(?:--|data-)opus-[a-z0-9-]*[a-z0-9]/g) ?? []
const publicOpusHooks = new Set<string>([...Object.values(styleTokens).map(token => token.variable), ...documentedHooks])
const isInternalOpusAttribute = (name: string) => name.startsWith('data-opus-') && !publicOpusHooks.has(name)
const internalOpusClass = /(?:^|\s)opus-[a-z]/
const sizingProperty = /^(?:(?:min|max)-)?(?:width|height|inline-size|block-size)$/
const literalLength = /(?:^|[\s(,])-?(?:\d+\.?\d*|\.\d+)(?:px|r?em|%|ch|ex|lh|[sdl]?v(?:w|h|i|b|min|max)|cq(?:w|h|i|b|min|max)|cm|mm|in|pt|pc)\b/

function* descendants(root: ts.Node): Generator<ts.Node> {
  const pending: ts.Node[] = [root]
  for (let node = pending.pop(); node; node = pending.pop()) {
    yield node
    pending.push(...node.getChildren())
  }
}

function expressionNodes(expression: string): Generator<ts.Node> {
  return descendants(ts.createSourceFile('binding.ts', `(${expression})`, ts.ScriptTarget.Latest, true))
}

function literalText(node: ts.Node): string | undefined {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return node.text
  if (ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) return node.text
  return undefined
}

function propertyName(name: ts.PropertyName): string | undefined {
  if (ts.isIdentifier(name)) return name.text.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)
  return ts.isStringLiteral(name) || ts.isNoSubstitutionTemplateLiteral(name) ? name.text : undefined
}

/** Keys of a bound style that set an internal Opus variable or patch a size with a fixed length. */
function styleBindingProblems(expression: string, line: number): string[] {
  const problems = []
  for (const node of expressionNodes(expression)) {
    if (!ts.isPropertyAssignment(node)) continue
    const name = propertyName(node.name)
    if (name?.startsWith('--opus-') && !publicOpusHooks.has(name)) {
      problems.push(`Replace the internal Opus variable ${name} at line ${line} with a public prop or style token.`)
    }
    // Lengths computed from state stay; a fixed length is a width patch.
    if (name && sizingProperty.test(name) && [...descendants(node.initializer)]
      .some(child => (ts.isStringLiteral(child) || ts.isNoSubstitutionTemplateLiteral(child))
        && literalLength.test(child.text) && !child.text.includes('var('))) {
      problems.push(`Move the fixed ${name} at line ${line} into a scoped class or give the frame a width.`)
    }
  }
  return problems
}

function copyableTemplateProblems(templateElements: readonly TemplateElement[], script: string, filename: string): string[] {
  const problems = []
  for (const node of templateElements) {
    for (const prop of node.props) {
      const line = prop.loc.start.line
      if (prop.type === 6) {
        if (prop.name === 'style') problems.push(`Move the inline style at line ${line} into a scoped class or give the frame a width.`)
        if (prop.name === 'class' && internalOpusClass.test(prop.value?.content ?? '')) {
          problems.push(`Replace the internal Opus class at line ${line} with a public component or an example class.`)
        }
        if (isInternalOpusAttribute(prop.name)) problems.push(`Replace the internal Opus attribute ${prop.name} at line ${line} with a public prop.`)
        continue
      }
      if (prop.name !== 'bind' || prop.arg?.type !== 4) continue
      const attribute = prop.arg.content
      const expression = prop.exp?.type === 4 ? prop.exp.content : ''
      if (isInternalOpusAttribute(attribute)) problems.push(`Replace the internal Opus attribute ${attribute} at line ${line} with a public prop.`)
      if (attribute === 'class' && [...expressionNodes(expression)].some(child => internalOpusClass.test(literalText(child) ?? ''))) {
        problems.push(`Replace the internal Opus class at line ${line} with a public component or an example class.`)
      }
      if (attribute === 'style') problems.push(...styleBindingProblems(expression, line))
    }
  }
  for (const [, name] of script.matchAll(/["'`](--opus-[\w-]+)["'`]\s*:/g)) {
    if (!publicOpusHooks.has(name!)) problems.push(`Replace the internal Opus variable ${name} in the script with a public prop or style token.`)
  }
  if (/\bimport\(\s*["']#components["']\s*\)/.test(script)) {
    problems.push('Type components through the @sectile/opus exports; copied code has no Nuxt #components module.')
  }
  if (/\b(?:setTimeout|setInterval)\s*\(/.test(script) && !demonstratedTimers.has(basename(filename))) {
    problems.push('Take the request as a prop and let the preview harness own the delay.')
  }
  return problems
}

const mutatingMethods = 'push|pop|shift|unshift|splice|set|delete|clear|add|sort|reverse|fill'

/** Models the file never writes: a read-only setting belongs in a prop. */
function readOnlyModels(source: string): string[] {
  const unwritten = []
  for (const declaration of source.matchAll(/\bconst\s+(\w+)\s*=\s*defineModel\b/g)) {
    const name = declaration[1]!
    const rest = source.slice(0, declaration.index) + source.slice(declaration.index + declaration[0].length)
    const assignment = String.raw`(?:=(?![=>])|\+\+|--|\+=|-=)`
    const writes = [
      new RegExp(String.raw`\b${name}\.value(?:\[[^\]]*\])*\s*${assignment}`),
      new RegExp(String.raw`(?:\+\+|--)\s*${name}\.value\b`),
      new RegExp(String.raw`\b${name}\.value\.(?:${mutatingMethods})\s*\(`),
      new RegExp(String.raw`\bv-model(?::[\w-]+)?(?:\.\w+)*="${name}"`),
      // A template assignment such as @click="open = true"; attribute names such as :open= or data-open= do not count.
      new RegExp(String.raw`(?:^|[^.\w:@\-\s])\s*${name}\s*${assignment}`, 'm'),
      new RegExp(String.raw`\bref="${name}"`),
    ]
    if (!writes.some(write => write.test(rest))) unwritten.push(name)
  }
  return unwritten
}

// The types an application writes itself: they name a value that a model or a ref holds and that can start empty.
const valueTypes = new Set(['CanvasViewportView', 'ChartSelection', 'DateValue', 'TimeValue', 'DateTimeValue', 'DateTimeRange'])
// The tables cannot take declared data in their composables yet.
const annotatedTables = /(?:^|\/)(?:data-table|data-grid|data-tree-grid)\b[^/]*\.vue/

/** Library types that annotate data or stand in for an inferred one; the define functions of Opus infer them. */
function libraryTypeProblems(script: string): string[] {
  const module = ts.createSourceFile('example.ts', script, ts.ScriptTarget.Latest, true)
  const imported = new Set<string>()
  const annotations = []
  for (const statement of module.statements.filter(ts.isImportDeclaration)) {
    if (!ts.isStringLiteral(statement.moduleSpecifier) || !/^@sectile\/opus(?:\/|$)/.test(statement.moduleSpecifier.text)) continue
    const bindings = statement.importClause?.namedBindings
    if (!bindings || !ts.isNamedImports(bindings)) continue
    for (const { name, propertyName, isTypeOnly } of bindings.elements) {
      imported.add(name.text)
      const type = (propertyName ?? name).text
      if ((isTypeOnly || statement.importClause?.isTypeOnly) && !valueTypes.has(type)) annotations.push(type)
    }
  }
  const derived = new Set([...descendants(module)].flatMap(node => {
    if (ts.isImportTypeNode(node)) return node.argument.getText().includes('@sectile/opus') ? [node.qualifier?.getText() ?? 'the package'] : []
    return ts.isTypeQueryNode(node) && imported.has(node.exprName.getText()) ? [node.exprName.getText()] : []
  }))
  const problems = []
  const plain = annotations.filter(name => !derived.has(name))
  if (plain.length) problems.push(`Declare data without a library type; a define function infers it: ${plain.join(', ')}.`)
  if (derived.size) problems.push(`Use the value a component or composable gives instead of deriving its type: ${[...derived].join(', ')}.`)
  return problems
}

function copyableVueProblems(source: string, filename: string, bundledStyles?: ReadonlySet<string>): string[] {
  const { descriptor } = parse(source, { filename, sourceMap: false })
  const template = descriptor.template
  const script = [descriptor.script?.content, descriptor.scriptSetup?.content].join('\n')
  const usedNames = new Set(`${template?.content ?? ''}\n${script}`.match(/[\w-]+/g))
  const problems = []
  if (!annotatedTables.test(filename)) problems.push(...libraryTypeProblems(script))
  const templateElements = [...elements(template?.ast?.children ?? [])]
  problems.push(...copyableTemplateProblems(templateElements, script, filename))
  const models = readOnlyModels(source)
  if (models.length) {
    problems.push(`Pass a read-only setting as a prop; keep defineModel for state the example changes: ${models.join(', ')}.`)
  }
  const imports = setupOnlyImports(descriptor, filename)
  if (imports.length) problems.push(`Move imports used only by the demo into script setup: ${imports.join(', ')}.`)
  if (templateElements.some(node => node.tag === 'InternalExample' || node.tag === 'InternalExampleControl')) {
    problems.push('Move the documentation frame to the preview.')
  }
  if (/\bfrom\s*["'](?:#components|[~@]\/(?:components|data|utils|composables)\/)/.test(script)) {
    problems.push('Keep documentation imports in the preview.')
  }
  if (script.includes('setInterval(') && /일시정지|재생/.test(template?.content ?? '')) {
    problems.push('Put simulation playback controls in the preview header.')
  }
  for (const chart of templateElements.filter(node => node.tag === 'UIChart')) {
    for (const control of chartExampleActions(chart.children)) {
      problems.push(`Move <${control.tag}> at line ${control.loc.start.line} to the preview header or use a chart control part.`)
    }
  }
  for (const style of descriptor.styles) {
    if (style.src?.startsWith('.') && !bundledStyles?.has(style.src)) {
      problems.push(`Keep the styles needed by the example in the copied files: ${style.src}.`)
    }
    if (/\.example-actions--footer\b|\.internal-example(?:__|--|\b)/.test(style.content)) {
      problems.push('Use the preview frame for header and footer styling.')
    }
    if (/\[\s*data-(?:part|scope|opus-tabular-scroll)(?![\w-])/.test(style.content)) {
      problems.push('Use authored classes or public style tokens for example styling.')
    }
    for (const [, name] of style.content.matchAll(/(?<![\w-])(--opus-[\w-]+)\s*:/g)) {
      if (!publicOpusHooks.has(name!)) problems.push(`Replace the internal Opus variable ${name} in the styles with a public prop or style token.`)
    }
    if (!style.scoped) continue
    const scaffoldClass = /\.(example-(?:surface|label|actions)[\w-]*|feed-demo__[\w-]+)/g
    const absent = new Set([...style.content.matchAll(scaffoldClass)].map(([, name]) => name!).filter(name => !usedNames.has(name)))
    if (absent.size) problems.push(`Remove unused example style classes: ${[...absent].join(', ')}.`)
    if (/\.example-surface__bar\s*>\s*output\b/.test(style.content) &&
        !templateElements.some(node => node.tag === 'output') && !/\bh\(\s*["']output["']/.test(script)) {
      problems.push('Remove output styling from an example without an output.')
    }
  }
  return problems
}

function previewFooterProblems(source: string, filename: string): string[] {
  const { descriptor } = parse(source, { filename, sourceMap: false })
  const template = descriptor.template
  if (!template?.ast) return []
  const script = [descriptor.script?.content, descriptor.scriptSetup?.content].join('\n')
  const problems = []
  for (const frame of elements(template.ast.children)) {
    if (frame.tag !== 'InternalExample') continue
    for (const slot of frame.children) {
      if (slot.type !== 1 || !slot.props.some(prop => prop.type === 7 && prop.name === 'slot'
        && prop.arg?.type === 4 && prop.arg.content === 'footer')) continue
      const footerElements = [...elements(slot.children)]
      // A wrapper that forwards its caller's footer leaves the output check to that caller.
      if (footerElements.length === 1 && footerElements[0]!.tag === 'slot') continue
      if (!footerElements.some(node => node.tag === 'output') || footerElements.some(node => previewControlTags.has(node.tag))) {
        problems.push('Use the footer for an output and keep interactive content in the preview body.')
      }
      const outsideFooter = template.content.replace(slot.loc.source, '')
      for (const [declaration, name] of script.matchAll(/^\s*const\s+(\w+)\s*=\s*(?:ref|shallowRef)\s*[(<][^\n]*/gm)) {
        const reference = new RegExp(`\\b${name}\\b`)
        if (reference.test(slot.loc.source) && !reference.test(outsideFooter) && !reference.test(script.replace(declaration, ''))) {
          problems.push(`Connect ${name} to the example or use a constant for a fixed result.`)
        }
      }
    }
  }
  return problems
}

const libraryWidgetRoles = new Set(['combobox', 'listbox', 'menu', 'tree', 'grid', 'treegrid'])

function componentOwnershipProblems(source: string, filename: string): string[] {
  const vue = filename.endsWith('.vue') ? parse(source, { filename, sourceMap: false }).descriptor : undefined
  const script = vue ? [vue.script?.content, vue.scriptSetup?.content].join('\n') : source
  const problems = []
  for (const { fileName } of ts.preProcessFile(script, true, true).importedFiles) {
    if (fileName.endsWith('?example-source&raw')) continue
    // Examples use Opus, never the headless Sectile packages or Opus internals.
    if (/^(?:@sectile\/(?!opus(?:\/|$))|@sectile\/opus\/(?:src|dist)\/)|(?:^|\/)packages\/opus\/src\//.test(fileName)) {
      problems.push(`Use the package's public API instead of importing ${fileName}.`)
    }
  }
  if (/\bquerySelector(?:All)?(?:<[^>]+>)?\(\s*["'](?:input|textarea)["']/.test(script)) {
    problems.push('Use a public component ref or a ref on the input element you render.')
  }
  for (const element of elements(vue?.template?.ast?.children ?? [])) {
    const manualWidget = element.props.some(prop => prop.type === 6
      ? prop.name === 'aria-activedescendant' || (prop.name === 'role' && libraryWidgetRoles.has(prop.value?.content ?? ''))
      : prop.name === 'bind' && prop.arg?.type === 4 && (prop.arg.content === 'aria-activedescendant'
        || (prop.arg.content === 'role' && prop.exp?.type === 4 && libraryWidgetRoles.has(prop.exp.content.slice(1, -1)))))
    if (manualWidget) problems.push(`Use the public widget for the focus and selection markup at line ${element.loc.start.line}.`)
  }
  return problems
}

test('ownership checks detect a locally rebuilt widget and private imports', () => {
  const manual = `<template><UITextField :role="'combobox'" :aria-activedescendant="current" /></template>`
  assert.equal(componentOwnershipProblems(manual, 'Manual.vue').length, 1)
  assert.equal(componentOwnershipProblems('<template><div role="listbox" /></template>', 'Manual.vue').length, 1)
  // Interpolated so the repository import scan does not read the fixtures as imports.
  const [headless, internal] = ['@sectile/vue/text', '@sectile/opus/dist/index.js']
  assert.equal(componentOwnershipProblems(`import { TextField } from "${headless}";`, 'Manual.ts').length, 1)
  assert.equal(componentOwnershipProblems(`import { Button } from "${internal}";`, 'Manual.ts').length, 1)
  assert.deepEqual(componentOwnershipProblems('import { Button } from "@sectile/opus";', 'Public.ts'), [])
  assert.equal(componentOwnershipProblems('field.querySelector<HTMLInputElement>("input");', 'Manual.ts').length, 1)
  assert.deepEqual(componentOwnershipProblems('<template><UICommandPalette :groups="groups" /></template>', 'Public.vue'), [])
})

test('documentation app and examples compose public interaction widgets', async () => {
  const problems = []
  for (const path of ['app/', 'examples/']) {
    const root = new URL(`../${path}`, import.meta.url)
    for (const file of await readdir(root, { recursive: true })) {
      if (!/\.(?:vue|ts)$/.test(file)) continue
      const source = await readFile(new URL(file, root), 'utf8')
      problems.push(...componentOwnershipProblems(source, file).map(problem => `${path}${file} — ${problem}`))
    }
  }
  assert.deepEqual(problems, [])
})

test('documentation search accepts Korean initials and preserves component aliases', () => {
  const tooltip = { path: '/components/tooltip', title: '도움말 표시', kind: 'component' } as const
  const carousel = { path: '/components/carousel', title: 'Carousel', kind: 'component', parts: ['CarouselIndicator'] } as const
  const search = createInternalSearch([tooltip, carousel])
  assert.deepEqual(search('ㄷㅇㅁ').get('component'), [tooltip])
  assert.deepEqual(search('UI Carousel').get('component'), [carousel])
  assert.deepEqual(search('carousel indicator').get('component'), [carousel])
})

async function copiedVue(url: URL) {
  const built = await highlightExamples().load.call({ addWatchFile() {} }, `${fileURLToPath(url)}?example-code&raw`)
  assert.ok(built, url.href)
  const { default: html } = await import(`data:text/javascript,${encodeURIComponent(built)}`)
  const code = parseHTML(html).document.querySelector('pre code')
  assert.ok(code, url.href)
  return code.textContent
}

test('example checks catch copied preview controls, internal styles, and unconnected footer state', () => {
  const example = [
    '<script lang="ts">import { ref } from "vue"; export const sample = 0;</script>',
    '<script setup lang="ts">const count = ref(sample);</script>',
    '<template><UIChart><UIButton>재생</UIButton></UIChart></template>',
    '<style scoped>[data-part="root"] + .example-actions--footer { margin: 0 }</style>',
  ].join('\n')
  const copyProblems = copyableVueProblems(example, 'ChartDemo.vue').join('\n')
  assert.match(copyProblems, /preview header/)
  assert.match(copyProblems, /preview frame/)
  assert.match(copyProblems, /authored classes or public style tokens/)
  assert.match(copyProblems, /script setup: ref/)

  const patched = [
    '<script setup lang="ts">',
    'type Field = InstanceType<typeof import("#components").UITextField>',
    'setTimeout(() => {}, 500)',
    '</script>',
    '<template><div class="opus-field"><UIButton style="justify-self: end">저장</UIButton></div></template>',
  ].join('\n')
  const patchProblems = copyableVueProblems(patched, 'SaveDemo.vue').join('\n')
  assert.match(patchProblems, /inline style at line/)
  assert.match(patchProblems, /internal Opus class/)
  assert.match(patchProblems, /Nuxt #components/)
  assert.match(patchProblems, /preview harness own the delay/)

  const internals = [
    '<template>',
    '<div :style="{ maxInlineSize: narrow ? \'12rem\' : undefined }" :class="[\'opus-card\', { active }]" />',
    '<span data-opus-reorder-indent :style="{ \'--opus-reorder-depth\': level - 1 }" />',
    '<span :data-opus-tabular-status="status" />',
    '</template>',
    '<style scoped>.list { --opus-virtual-height: 5rem; }</style>',
  ].join('\n')
  const internalProblems = copyableVueProblems(internals, 'InternalDemo.vue').join('\n')
  assert.match(internalProblems, /fixed max-inline-size at line 2/)
  assert.match(internalProblems, /internal Opus class at line 2/)
  assert.match(internalProblems, /attribute data-opus-reorder-indent at line 3/)
  assert.match(internalProblems, /variable --opus-reorder-depth at line 3/)
  assert.match(internalProblems, /attribute data-opus-tabular-status at line 4/)
  assert.match(internalProblems, /variable --opus-virtual-height in the styles/)
  // Geometry computed from state, theme token overrides, and authored classes stay allowed.
  const allowed = [
    '<template>',
    '<div :style="{ transform: `translateX(${offset}px)`, inlineSize: `${width}px`, \'--opus-space-sm\': gap, \'--bar-size\': \'2rem\' }"',
    '  :class="{ \'example-row--active\': active }" />',
    '<div :style="{ blockSize: `calc(100% - ${inset}px)`, minInlineSize: \'var(--opus-control-height-sm)\' }" />',
    '</template>',
    '<style scoped>.row { --opus-color-accent: var(--opus-color-success); }</style>',
  ].join('\n')
  assert.deepEqual(copyableVueProblems(allowed, 'AllowedDemo.vue'), [])

  const models = [
    '<script setup lang="ts">',
    'const disabled = defineModel<boolean>("disabled")',
    'const count = defineModel<number>("count", { default: 0 })',
    'const items = defineModel<string[]>("items", { default: () => [] })',
    'const open = defineModel<boolean>("open")',
    'const query = defineModel<string>("query")',
    'items.value.push("새 항목")',
    '</script>',
    '<template><UIButton :disabled="disabled" @click="count++; open = true">추가</UIButton><UITextField v-model="query" /></template>',
  ].join('\n')
  assert.deepEqual(copyableVueProblems(models, 'ModelDemo.vue'),
    ['Pass a read-only setting as a prop; keep defineModel for state the example changes: disabled.'])

  const annotated = [
    '<script setup lang="ts">',
    'import { CommandPalette, useDataTable, type CommandPaletteGroup, type DateValue } from "@sectile/opus"',
    'const groups: readonly CommandPaletteGroup[] = []',
    'const palette = shallowRef<InstanceType<typeof CommandPalette> | null>(null)',
    'type Options = NonNullable<Parameters<typeof useDataTable>[0]>',
    'const day = ref<DateValue | null>(null)',
    'const names = groups.map(group => group.label) as readonly (typeof groups)[number]["label"][]',
    '</script>',
  ].join('\n')
  assert.deepEqual(copyableVueProblems(annotated, 'PaletteDemo.vue'), [
    'Declare data without a library type; a define function infers it: CommandPaletteGroup.',
    'Use the value a component or composable gives instead of deriving its type: useDataTable, CommandPalette.',
  ])
  assert.match(copyableVueProblems('<script lang="ts">type Status = ReturnType<typeof import("@sectile/opus").useToast></script>', 'StatusDemo.vue').join('\n'),
    /deriving its type: useToast/)

  const preview = [
    '<script setup lang="ts">', 'const count = ref(0);', '</script>',
    '<template><InternalExample><Example /><template #footer><output>{{ count }}</output></template></InternalExample></template>',
  ].join('\n')
  assert.match(previewFooterProblems(preview, 'ChartPreview.vue').join('\n'), /Connect count to the example/)
})

test('FileList copies the same Vue files that its previews render', async () => {
  for (const name of ['file-list', 'file-list-actions', 'file-list-dynamic']) {
    const url = new URL(`../app/components/catalog/sources/${name}.vue`, import.meta.url)
    const source = await readFile(url, 'utf8')
    assert.equal(await copiedVue(url), await formatVueExample(source, fileURLToPath(url)), name)
  }
})

test('the shared inspector displays and copies shorthand from its authored Vue file', async () => {
  const url = new URL('../examples/shared-overlay/SharedInspectorExample.vue', import.meta.url)
  const code = await copiedVue(url)
  assert.match(code, /<UIOverlayMotionSurface\b[^>]*\s:open\s[^>]*\s:style\s*>/)
  assert.match(code, /v-show="open"/)

  const module = await highlightExamples().load.call({ addWatchFile() {} }, fileURLToPath(url) + '?example-source&raw')
  assert.ok(module, url.href)
  const { code: standalone, html } = JSON.parse(module.slice('export default '.length, -1))
  assert.equal(standalone, code)
  assert.equal(parseHTML(html).document.querySelector('pre code')?.textContent, code)
})

test('Vue example shorthand targets static bindings to same-name variables', async () => {
  const source = [
    '<script setup lang="ts">',
    'const sample = \':open="open"\'',
    '</script>',
    '<template>',
    '  <Widget :open="open" v-bind:page-size="pageSize" v-model:value="value" :title="item.title"',
    '    :[field]="field" :tabindex.prop="tabindex" />',
    '  <span v-pre :open="open">{{ sample }}</span>',
    '</template>',
  ].join('\n')
  const formatted = await formatVueExample(source, 'Example.vue')
  assert.match(formatted, /\s:open\s+:page-size\s/)
  assert.match(formatted, /v-model:value="value"/)
  assert.match(formatted, /:title="item\.title"/)
  assert.match(formatted, /:\[field\]="field"/)
  assert.match(formatted, /:tabindex\.prop="tabindex"/)
  assert.match(formatted, /<span v-pre :open="open">/)
  assert.match(formatted, /const sample = ':open="open"'/)
})

test('copied Vue shows where to place content without depending on a documentation placeholder', async () => {
  const url = new URL('../app/components/catalog/drawer.vue', import.meta.url)
  const code = await copiedVue(url)
  assert.match(code, /<template #body>\s*<!-- 여기에 콘텐츠를 넣습니다\. -->\s*<\/template>/)
  assert.match(code, /<template #footer-leading>\s*<!-- 여기에 콘텐츠를 넣습니다\. -->\s*<\/template>/)
  assert.match(code, /<UIButton variant="outline" @click="close\(\)">닫기<\/UIButton>/)
  assert.doesNotMatch(code, /WireframePlaceholder/)
})

test('multi-file examples include each declared source file', async () => {
  const app = new URL('../app/components/catalog/examples/async-action-bindings/App.vue', import.meta.url)
  const watched: string[] = []
  const built = await highlightExamples().load.call({ addWatchFile(path) { watched.push(path) } }, `${fileURLToPath(app)}?example-files&raw`)
  const files: ExampleSourceFile[] = JSON.parse(built!.slice('export default '.length, -1))
  assert.deepEqual(files.map(file => file.path), ['App.vue', 'editor/DraftEditor.vue'])
  for (const file of files) {
    const filename = fileURLToPath(new URL(file.path, app))
    assert.ok(watched.includes(filename), file.path)
    assert.equal(file.code, await formatVueExample(await readFile(filename, 'utf8'), filename), file.path)
    assert.equal(parseHTML(file.html).document.querySelector('pre code')?.textContent, file.code, file.path)
    assert.equal(file.gutter, true, file.path)
    assert.match(file.html, /internal-code-gutter/, file.path)
  }
})

test('compressed server modules preserve prepared example exports', async () => {
  const { load } = highlightExamples()
  const context = { addWatchFile() {} }
  const server = { ...context, environment: { mode: 'build', config: { consumer: 'server' as const } } }
  const cases = [
    '../app/components/catalog/sources/date-field.vue?example-code&raw',
    '../app/components/catalog/examples/async-action-bindings/App.vue?example-files&raw',
    '../examples/installation/src/App.vue?example-source&raw',
  ]

  for (const path of cases) {
    const url = new URL(path, import.meta.url)
    const id = fileURLToPath(url) + url.search
    const plain = await load.call(context, id)
    const compressed = await load.call(server, id)
    assert.ok(plain && compressed, path)
    assert.ok(Buffer.byteLength(compressed) < Buffer.byteLength(plain), path)
    const expected = await import(`data:text/javascript,${encodeURIComponent(plain)}`)
    const actual = await import(`data:text/javascript,${encodeURIComponent(compressed)}`)
    assert.deepEqual({ ...actual }, { ...expected }, path)
  }
})

test('a catalog preview with a separate source never copies the preview', async () => {
  const root = new URL('../app/components/catalog/', import.meta.url)
  const loader = highlightExamples().load
  const context = { addWatchFile() {} }
  const load = (path: string) => loader.call(context, fileURLToPath(new URL(path + '.vue', root)) + '?example-code&raw')
  for (const preview of [
    'media-gesture', 'virtual-list', 'examples/chart-canvas', 'examples/chart-density', 'examples/data-table-retry',
    'examples/file-input-events', 'examples/file-input-submit', 'examples/scroll-area-infinite',
  ]) {
    assert.equal(await load(preview), 'export default undefined;')
    assert.match((await load('sources/' + preview.replace(/^examples\//, '')))!, /^export default "/)
  }
})

test('published example sources follow the copy and preview frame rules', async context => {
  const app = new URL('../app/', import.meta.url)
  const directory = new URL('components/catalog/', app)
  const modules = new Map<string, boolean>()
  const loader = highlightExamples().load
  const problems = []
  const checkedVue = new Set<string>()
  function checkCopyableVue(filename: string, source: string, bundledStyles?: ReadonlySet<string>) {
    if (checkedVue.has(filename)) return
    checkedVue.add(filename)
    problems.push(...copyableVueProblems(source, filename, bundledStyles).map(problem => `${filename} — ${problem}`))
  }
  for (const entry of catalog) {
    const guide = catalogGuides[entry.slug]
    assert.ok(guide, entry.slug)
    for (const { preview, sourceFile } of [
      { preview: catalogPrimaryPreview(entry.slug, guide), sourceFile: guide.sourceFile },
      ...(guide.examples ?? []).map(example => ({ preview: `examples/${example.id}.vue`, sourceFile: example.sourceFile })),
    ]) {
      const path = fileURLToPath(new URL(catalogExampleSourcePath(preview, sourceFile), directory))
      modules.set(`${path}?example-code&raw`, sourceFile !== undefined)
      if (sourceFile) {
        const frame = await readFile(new URL(preview, directory), 'utf8')
        // A source that exposes its controller is rendered through the host that binds the toolbar to it.
        assert.ok(frame.includes(`/sources/${sourceFile}.vue`) || frame.includes(`/sources/${sourceFile}.host.vue`), `${preview} renders its copyable Vue source`)
      }
    }
  }

  for (const path of await readdir(app, { recursive: true })) {
    if (!/\.(?:vue|ts)$/.test(path)) continue
    const file = new URL(path, app)
    const source = await readFile(file, 'utf8')
    if (path.endsWith('.vue') && /#footer\b|v-slot:footer\b/.test(source)) {
      problems.push(...previewFooterProblems(source, path).map(problem => `${path} — ${problem}`))
    }
    for (const [, specifier] of source.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*)["']([^"']+\.(?:vue|ts|json|sh|css)\?example-(?:code|files|source)&raw)["']/g)) {
      const [packagePath, query] = specifier!.split('?')
      const imported = /^(?:~|@)\//.test(specifier!) ? new URL(specifier!.slice(2), app)
        : specifier!.startsWith('.') ? new URL(specifier!, file)
        : new URL(`${import.meta.resolve(packagePath!)}?${query}`)
      modules.set(fileURLToPath(imported) + imported.search, true)
    }
  }

  // Form uses a source glob rather than individual imports for unframed examples.
  const formPage = await readFile(new URL('pages/components/form.vue', app), 'utf8')
  const formDetails = [...formPage.matchAll(/\bdetail\((["'])([\w-]+)\1,\s*\{([\s\S]*?)\}\)/g)]
  assert.ok(formDetails.length > 0, 'form page details')
  for (const [, , name, options] of formDetails) {
    if (/\bframed:\s*true\b/.test(options!)) continue
    const path = fileURLToPath(new URL(`components/form/${name}.vue`, app))
    modules.set(`${path}?example-code&raw`, true)
  }

  for (const [module, requiresSource] of modules) {
    const output = await loader.call({ addWatchFile() {} }, module)
    assert.ok(output, module)
    if (requiresSource) assert.notEqual(output, 'export default undefined;', module)
    if (module.endsWith('.vue?example-code&raw') && output !== 'export default undefined;') {
      const filename = module.slice(0, module.indexOf('?'))
      const source = await readFile(filename, 'utf8')
      checkCopyableVue(filename, source)
      const shown = JSON.parse(output.slice('export default '.length, -1))
      if (Array.isArray(shown)) {
        // A source that exposes its controller is shown with its host, the component that binds the toolbar to it.
        const host = filename.replace(/\.vue$/, '.host.vue')
        assert.deepEqual(shown.map(file => file.path), ['Host.vue', basename(filename)], module)
        const hostSource = await readFile(host, 'utf8')
        checkCopyableVue(host, hostSource)
        assert.doesNotMatch(hostSource, /<InternalExample\b|\bInternal[A-Z]\w*/, host)
        for (const [file, text, name] of [[shown[0], hostSource, host], [shown[1], source, filename]] as const) {
          assert.equal(parseHTML(file.html).document.querySelector('pre code')?.textContent, await formatVueExample(text, name), module)
        }
      } else {
        assert.equal(parseHTML(shown).document.querySelector('pre code')?.textContent,
          await formatVueExample(source, filename), module)
      }
      assert.doesNotMatch(source, /<InternalExample\b|\bas UI\w+\b[^}]*\}\s*from\s*["']@sectile\/opus["']/, module)
      assert.doesNotMatch(source, /\bfrom\s*["']#components["']/, module)
    }
    if (module.endsWith('?example-source&raw')) {
      const { code, html } = JSON.parse(output.slice('export default '.length, -1))
      assert.match(html, /--shiki-light:/, module)
      assert.match(html, /--shiki-dark:/, module)
      assert.doesNotMatch(html, /internal-code-gutter/, module)
      if (/\.(?:css|vue)\?/.test(module)) {
        const filename = module.slice(0, module.indexOf('?'))
        const source = await readFile(filename, 'utf8')
        assert.equal(code, filename.endsWith('.vue') ? await formatVueExample(source, filename) : source, module)
        if (filename.endsWith('.vue')) checkCopyableVue(filename, source)
      }
    }
    if (module.endsWith('?example-files&raw')) {
      const files: ExampleSourceFile[] = JSON.parse(output.slice('export default '.length, -1))
      const styles = files.filter(file => file.path.endsWith('.css')).map(file => file.path)
      for (const file of files.filter(file => file.path.endsWith('.vue'))) {
        const bundledStyles = new Set(styles.map(style => {
          const relative = posix.relative(posix.dirname(file.path), style)
          return relative.startsWith('.') ? relative : `./${relative}`
        }))
        checkCopyableVue(`${module.slice(0, module.indexOf('?'))} (${file.path})`, file.code, bundledStyles)
      }
    }
  }
  assert.deepEqual(problems.sort(), [])
  context.diagnostic(`Checked ${modules.size} source modules and ${checkedVue.size} copyable Vue files, including multi-file examples.`)
})

test('the copyable Form example retains the form bindings and public API', async () => {
  const url = new URL('../app/components/form/FormSubmitExampleDemo.vue', import.meta.url)
  const code = await copiedVue(url)
  assert.match(code, /const\s*\{\s*schema\s*,\s*bindings:\s*form\s*\}\s*=\s*defineFormHandlers\(/)
  assert.match(code, /<UIForm\s+v-bind="form"\s+:schema/)
  assert.doesNotMatch(code, /InternalExample|example-code&raw/)
})

test('single-line types and shell commands keep syntax colors without a gutter', async () => {
  const html = await highlightExampleCode('string | undefined\r\n  \r\n', 'typescript', true)
  assert.match(html, /--shiki-light:/)
  assert.match(html, /--shiki-dark:/)
  assert.doesNotMatch(html, /internal-code-gutter/)
  assert.equal(html.match(/<code>(.*)<\/code>/)?.[1]?.replace(/<[^>]*>/g, ''), 'string | undefined')

  const shell = await highlightExampleCode('npm install @sectile/opus\nnpm run dev', 'shellscript', true)
  assert.match(shell, /--shiki-light:/)
  assert.doesNotMatch(shell, /internal-code-gutter/)
})

test('code highlights are reused for the same source, language, and gutter setting', async () => {
  const code = '[\n  "ready"\n]'
  const first = prepareInternalCodeHighlight(code, 'json')
  assert.equal(prepareInternalCodeHighlight(code, 'json'), first)
  const highlighted = await first
  assert.equal(await prepareInternalCodeHighlight(code, 'json'), highlighted)
  assert.doesNotMatch(highlighted.html, /internal-code-gutter|internal-code-fold/)
  const numbered = await prepareInternalCodeHighlight(code, 'json', true)
  assert.match(numbered.html, /internal-code-gutter/)
  assert.equal(await prepareInternalCodeHighlight(code, 'json', true), numbered)
  assert.notEqual(await prepareInternalCodeHighlight(code, 'typescript'), highlighted)
  assert.notEqual(await prepareInternalCodeHighlight('["changed"]', 'json'), highlighted)

  const serverCode = 'npm run docs'
  const serverHighlight = { code: serverCode, language: 'shellscript' as const, gutter: false, html: await highlightExampleCode(serverCode, 'shellscript') }
  rememberInternalCodeHighlight(serverHighlight)
  assert.equal(await prepareInternalCodeHighlight(serverCode, 'shellscript'), serverHighlight)
})

test('numbered Vue code preserves source lines and nested folds while trimming trailing blank lines', async () => {
  const source = [
    '<script setup lang="ts">',
    'const save = () => {',
    '  return {',
    '    ok: true,',
    '  };',
    '};',
    '</script>',
    '',
    '<template>',
    '  <button>Save</button>',
    '</template>',
  ]
  const html = await highlightExampleCode([...source, '  ', ''].join('\r\n'), 'vue', true)
  assert.deepEqual([...html.matchAll(/data-line-number="(\d+)"/g)].map(([, number]) => Number(number)),
    source.map((_, index) => index + 1))
  const foldRanges = [...html.matchAll(/<[a-z][^>]*\sdata-fold-start="\d+"[^>]*>/g)].map(([tag]) => [
    Number(/\sdata-fold-start="(\d+)"/.exec(tag)?.[1]),
    Number(/\sdata-fold-end="(\d+)"/.exec(tag)?.[1]),
  ])
  assert.deepEqual(foldRanges, [[1, 6], [2, 5], [3, 4], [9, 10]])
  assert.deepEqual([...html.matchAll(/data-label="(\d+)줄 접힘"/g)].map(([, count]) => Number(count)), [5, 3, 1, 1])
  const text = html.match(/<code>([\s\S]*)<\/code>/)?.[1]?.replace(/<[^>]*>/g, '')
    .replaceAll('&#x3C;', '<').replaceAll('&lt;', '<').replaceAll('&gt;', '>')
  assert.equal(text?.replaceAll('\r\n', '\n'), source.join('\n'))
})

test('tabular and component event examples simulate latency with the preview harness, not with ad hoc timers', async () => {
  const catalog = new URL('../app/components/catalog/', import.meta.url)
  const timed = new Set<string>()
  for (const folder of ['examples', 'sources']) {
    for (const file of await readdir(new URL(`${folder}/`, catalog))) {
      if (!/^(?:data-table|data-grid|data-tree-grid|grid|tree-grid)-.*\.vue$/.test(file)) continue
      const source = await readFile(new URL(`${folder}/${file}`, catalog), 'utf8')
      if (/\b(?:setTimeout|setInterval)\s*\(/.test(source)) timed.add(`${folder}/${file}`)
    }
  }
  const events = new URL('../examples/component-events/', import.meta.url)
  for (const file of await readdir(events)) {
    const source = await readFile(new URL(file, events), 'utf8')
    if (/\b(?:setTimeout|setInterval)\s*\(/.test(source)) timed.add(`component-events/${file}`)
  }
  assert.deepEqual([...timed].sort(), [],
    'Give the preview a createInternalPreviewHarness instead of a timer (see the opus-docs-examples rules).')
})

test('tabular examples name the factory components after the component', async () => {
  const catalog = new URL('../app/components/catalog/', import.meta.url)
  const short: string[] = []
  for (const folder of ['examples', 'sources']) {
    for (const file of await readdir(new URL(`${folder}/`, catalog))) {
      if (!file.endsWith('.vue')) continue
      const source = await readFile(new URL(`${folder}/${file}`, catalog), 'utf8')
      if (/\bconst (?:Table|Grid|Tree) = createData(?:Table|Grid|TreeGrid)Components\(/.test(source)) short.push(`${folder}/${file}`)
    }
  }
  assert.deepEqual(short, [], 'Name the constant DataTable, DataGrid or DataTreeGrid (see the opus-docs-examples rules).')
})

test('the preview harness stays out of copyable sources', async () => {
  const harness = /internal-preview-harness|InternalPreviewControls|createInternalPreviewHarness/
  const sources = new URL('../app/components/catalog/sources/', import.meta.url)
  for (const file of await readdir(sources)) {
    assert.doesNotMatch(await readFile(new URL(file, sources), 'utf8'), harness, `sources/${file}`)
  }
})
