# @sectile/opus

[![npm](https://img.shields.io/npm/v/@sectile/opus)](https://www.npmjs.com/package/@sectile/opus)
[![license](https://img.shields.io/npm/l/@sectile/opus)](https://github.com/sectile/sectile/blob/main/packages/opus/LICENSE)

Styled Vue components for any kind of service, built on `@sectile/vue`.

```sh
npm install @sectile/opus vue
```

The stylesheet supports Chrome and Edge 111, Firefox 114, and Safari and iOS 16.4 or later.

## Highlights

- **Ready to use**: styled components on top of Sectile's accessible behavior.
- **Design tokens**: `--opus-*` properties, `opus-*` classes, and custom themes with `defineTheme`, which derives hover, soft and selected colors from a base color and ships light, dark and system schemes.
- **Icons**: replace the icons Opus draws, by purpose, with `AppProvider`'s `icons`.
- **Framework integrations**: a Nuxt module, a Vite plugin, and a Vue plugin.
- **Localization**: English by default, with a Korean locale included.

## Links in a Vue application

Components with a destination, such as `UIButton`, `UIAnchor` and `UIMenuItem`, follow it through the link component of
your router. The Nuxt module registers `NuxtLink`. In a Vue application, pass `RouterLink` to the plugin:

```ts
import sectileOpus from '@sectile/opus/vue'
import { createApp } from 'vue'
import { RouterLink } from 'vue-router'

createApp(App).use(router).use(sectileOpus, { link: RouterLink }).mount('#app')
```

A destination on another site, one with `external`, and one that opens in another window are plain links. Without `link`,
every destination is a plain link that loads the page. The plugin adds the whole library to the bundle, also with
`components: false`.

## Entry points

| Area | Entries |
| --- | --- |
| Actions and display | `button`, `badge`, `card`, `image`, `lightbox`, `progress`, `status-bar` |
| Input | `form`, `text-input`, `select`, `selection`, `slider`, `tags-input`, `color-picker`, `file`, `temporal` |
| Data | `collection`, `hierarchical`, `reorder`, `tabular`, `chart`, `description-list`, `virtual` |
| Navigation and overlays | `navigation`, `menu`, `overlay`, `disclosure` |
| Layout | `dashboard`, `workspace`, `splitter`, `scroll`, `canvas` |
| Setup | `providers`, `theme`, `locale`, `nuxt`, `vite`, `vue`, `styles.css` |

## Learn more

- [Documentation](https://sectile.github.io)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/opus/CHANGELOG.md)
