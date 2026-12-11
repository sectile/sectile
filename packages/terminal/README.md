# @sectile/terminal

[![npm](https://img.shields.io/npm/v/@sectile/terminal)](https://www.npmjs.com/package/@sectile/terminal)
[![license](https://img.shields.io/npm/l/@sectile/terminal)](https://github.com/sectile/sectile/blob/main/packages/terminal/LICENSE)

Terminal input, Unicode layout, and TTY integration for Sectile semantics.

```sh
npm install @sectile/terminal
```

## Highlights

- **Same behavior as the browser**: selection, navigation, and editing follow the rules of the other hosts.
- **Bring your renderer**: connect an existing TUI, or render directly with the screen and Node helpers.
- **Unicode-safe editing**: text is measured by grapheme cluster and rendered cell width.
- **Terminal capabilities**: text and color output adapt to what the terminal supports.

## Entry points

| Area | Entries |
| --- | --- |
| Components | `listbox`, `select`, `menu`, `tabs`, `date-picker`, `tree-view`, and more |
| Terminal | `keyboard`, `screen`, `layout`, `appearance`, `text` |
| Node | `node` |

## Learn more

- [Documentation](https://github.com/sectile/sectile/blob/main/docs/packages/terminal.md)
- [Changelog](https://github.com/sectile/sectile/blob/main/packages/terminal/CHANGELOG.md)
