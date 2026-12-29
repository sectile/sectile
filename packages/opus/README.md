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
- **Themes from one color**: `createTheme('#f5c518')` gives a theme whose text is readable in light and dark. Other values, such as a surface or a radius, go in its second argument.
- **Design tokens**: `--opus-*` properties, `opus-*` classes, and custom themes with `defineTheme`, which derives hover, soft and selected colors from a base color and ships light, dark and system schemes.
- **Three densities**: `compact` for a tool that a person works in all day, `comfortable` by default, and `spacious` for a page to read or to buy from. A theme sets the heights, the spaces, the corners and the text sizes together, and a nested theme sets them for one area.
- **Icons**: replace the icons Opus draws, by purpose, with `AppProvider`'s `icons`.
- **Framework integrations**: a Nuxt module, a Vite plugin, and Vue plugins.
- **Localization**: English by default, with a Korean locale included.

## Links in a Vue application

Components with a destination, such as `UIButton`, `UIAnchor` and `UIMenuItem`, follow it through the link component of
your router. The Nuxt module registers `NuxtLink`. In a Vue application, with or without the Vite plugin, pass
`RouterLink` to the Vue plugin:

```ts
import sectileOpus from '@sectile/opus/vue'
import { createApp } from 'vue'
import { RouterLink } from 'vue-router'

createApp(App).use(router).use(sectileOpus, { link: RouterLink }).mount('#app')
```

A destination on another site, one with `external`, and one that opens in another window are plain links. Without the
plugin, every destination is a plain link that loads the page. The plugin adds no component to the bundle.

## Pictures in the size they are shown in

`UIImage` takes the names and values of the HTML element: `src`, `alt`, `width`, `height`, `srcset`, `sizes`,
`crossorigin`, `referrerpolicy`. A picture with a `width` or `sizes` can be loaded in that size from a service that
resizes pictures.

A Nuxt application that uses `@nuxt/image` needs no setup: the module connects it, unless `sectile.nuxtImage` is `false`.
In a Vue application, give the plugin a function that returns the address of a picture in a width:

```ts
app.use(sectileOpus, { imageURL: ({ src, width }) => `https://images.example.com/w_${width}${src}` })
```

A picture with a `srcset` of its own keeps it, and an address that the function returns unchanged is used as it is.
Avatars and the thumbnails of a lightbox use the same service.

## Global components in a Vue application

An application without the Vite plugin can register every component by name, which adds the whole library to its bundle:

```ts
import sectileOpusComponents from '@sectile/opus/vue/components'

app.use(sectileOpusComponents, { prefix: 'UI' })
```

`prefix` is `UI` by default. Up to 0.5, `@sectile/opus/vue` registered the components. To upgrade, change that import, and
the module name of a `VueComponentRegistration` augmentation, to `@sectile/opus/vue/components`.

## Entry points

| Area | Entries |
| --- | --- |
| Actions and display | `button`, `kbd`, `badge`, `avatar`, `card`, `image`, `lightbox`, `progress`, `status-bar` |
| Input | `form`, `text-input`, `select`, `selection`, `slider`, `tags-input`, `color-picker`, `file`, `temporal` |
| Data | `collection`, `hierarchical`, `reorder`, `tabular`, `chart`, `description-list`, `virtual` |
| Navigation and overlays | `navigation`, `menu`, `overlay`, `disclosure` |
| Layout | `dashboard`, `workspace`, `splitter`, `scroll`, `canvas` |
| Setup | `providers`, `theme`, `locale`, `nuxt`, `vite`, `vue`, `vue/components`, `styles.css` |

## Learn more

- [Documentation](https://sectile.github.io)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/opus/CHANGELOG.md)
