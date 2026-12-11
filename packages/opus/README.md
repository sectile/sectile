# Sectile Opus

Styled Vue components for business applications, from operations dashboards to canvas editors.
Opus builds on the headless `@sectile/vue` parts and adds layout, tokens, and themes.

```sh
npm install @sectile/opus
```

- [Documentation site source](https://github.com/sectile/sectile/tree/main/apps/opus-docs)
- [MIT License](LICENSE)

Built-in labels, dates, and numbers default to English (`en-US`), and dates to the UTC time zone.
Set `locale` on `UIAppProvider` for localized dates, times, and numbers,
`temporal.formatting.timeZone` for another time zone, and `messages` for built-in text in another
language: `koMessages` from `@sectile/opus/locale` supplies Korean, and any object of the
`OpusMessageOverrides` shape replaces individual messages.
