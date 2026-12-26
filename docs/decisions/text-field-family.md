---
title: Text field family
description: Research, layer ownership, API shapes, accessibility, form, bundle and migration decisions for PasswordField, EmailField, UrlField, TelField and SearchField, and the removal of the Input type prop.
---

# Text field family

Status: Accepted. Core, DOM, Vue (unit U2), Opus with its documentation (units U3 and U4) and the last `type="search"` sites (the Tabular filter control and three documentation examples) are implemented. Every open item is either answered with its evidence or closed as a deliberate non-goal below. What an agent cannot produce (a real IME session, a screen reader, Firefox and WebKit, a real password manager, a mobile keyboard) is recorded as outside this plan, and the Chromium evidence stands as the answer.
Date: 2026-12-13
Code snapshot: `main` at `b737e096294c51f6a31db9cd977c0bacf84c300e`
Workstream: devtools `sectile` profile, "Opus text-like fields" (the record is created by the coordinating session; this unit edits no devtools state)

## Context

`UIInput` wraps `TextField` from `@sectile/vue/text` and forwards a `type` prop. A previous change made it accept text-like types only (`text`, `search`, `email`, `url`, `tel`, `password`) and warn on every other value (`packages/opus/src/components/text-input/text-input.contracts.ts`, `UIInput.vue`). That keeps native controls such as the number spinner out of Opus, but it leaves one component answering six different questions. A password input needs a reveal control and password-specific accessibility. A telephone input needs formats that differ by country. A search input appears in many places and needs submit, clear and loading behavior. An email input and a URL input each carry their own validation and mobile-keyboard contract.

The approved direction is one dedicated field per purpose, in the text-input family beside `NumberField` and `PinInput`: `PasswordField`, `EmailField`, `UrlField`, `TelField` and `SearchField`, with `Input` becoming a plain text input. The user approved these answers to the open choices of the plan, and this record keeps them:

- Q1: `TelField` v1 is region-agnostic with a pluggable `format` and `parse` policy. No country metadata is bundled into the default field. A separate optional subpath for country metadata was deferred until its size is measured; the South Korean one now exists as `@sectile/core/tel-format` (see T5 and T6), measured at 1201 bytes gzip with its `tel-text` dependency. No other region ships: each needs its own measured subpath and a source better than a secondary one (Open item 4).
- Q2: `Input` loses its `type` prop entirely.
- Q3: `EmailField` does not support `multiple` unless the survey finds concrete demand. It did not (see F23 and the peer survey).
- Q4 (naming, decided after U4): the plain text control is renamed from `Input` to `TextField`, because every dedicated field ends with `Field` (`PasswordField`, `EmailField`, `UrlField`, `TelField`, `SearchField`, `NumberField`) and the headless parts it composes are already `TextField` in `@sectile/dom` and `@sectile/vue`. The Opus export `Input` becomes `TextField` (`UIInput` becomes `UITextField`, `UIInput.vue` becomes `UITextField.vue`, `InputExpose` becomes `TextFieldExpose`), the docs page slug `input` becomes `text-field`, and no alias or deprecation shim is kept (compatibility is not a constraint). `InputFieldExpose` and `ClearableInputFieldExpose` describe the dedicated fields and keep their names; `UIFileInput`, `UIPinInput`, `UITagsInput` and the temporal inputs are different controls and are unchanged. Sections below that record measurements or decisions taken before this rename keep the name `Input` for that component.

The seven plan defaults D1 to D7 stay revisable only with evidence. [Changes to the plan defaults](#changes-to-the-plan-defaults) lists the two that this record changes and the evidence for each.

## Principles

1. **One semantic owner.** A portable transition belongs to Core or one domain owner. DOM translates platform input, projects attributes and owns platform resources. Vue composes DOM connections into components. Opus composes Vue parts, styles and messages and decides no state (root `AGENTS.md`, `docs/agents/rules/architecture.md`, `packages/opus/AGENTS.md`).
2. **The platform is the oracle for what the platform already defines.** Value sanitization, email and URL grammar, selection support and keyboard choice are defined by the HTML Standard. Sectile reads the browser's own `ValidityState` instead of implementing a second copy of those grammars.
3. **Reuse before adding.** Section [Reuse and new code](#reuse-and-new-code) names each existing owner searched, what is reused and why anything new is new.
4. **Smallest design that meets the behavior.** A subpath, a Core module or a timer exists only when a current requirement needs it. Section [What is deliberately not built](#what-is-deliberately-not-built) lists the rest.
5. **Public functions and callbacks take at most three parameters;** additions extend a details object. Public names never carry `Internal`, `Playground` or `Docs`.
6. **Compatibility is not a constraint.** Opus has not had its first release (see [Opus style prefix consumer cost](opus-prefix-bundle-cost.md)), so removing `Input` `type` breaks no published consumer. The migration table records consequences only.
7. **Messages are Korean and English.** Opus ships both. The documentation site is Korean only.

Rigor: strict for the consumer-bundle and long-lived-resource signals (five new Vue subpaths, document-level listeners and one timer), standard for everything else.

## Research

Every fact carries a source id (`S` for external, `R` for repository). The [Sources](#sources) table gives the URL, the access date (all 2026-12-13) and a verification status. Status `V` means the page was fetched and read in this session (the fetch tool summarized long pages, so quoted wording is as returned by that summary), `S` means only a search-result snippet was read, and `U` means not verified.

### Repository inventory

`enterkeyhint` is used nowhere. The other three attributes appear as follows (searched `packages/*/src`, `packages/opus/docs`, `apps/docs/app`, `docs`; generated `.verification-dist` and `.tmp-ssr-probe` output excluded).

| Attribute | Use | Location |
| --- | --- | --- |
| `type` (text-like, as a prop or attribute) | `Input` forwards it | `packages/opus/src/components/text-input/UIInput.vue`, `text-input.contracts.ts` (`InputType`, `resolveInputType`), `packages/vue/src/text.ts` (`type?: string`, default `'text'`) |
| | Tabular text filter uses `type="search"` | `packages/opus/src/components/tabular/UITabularFilterControl.vue:108` |
| | Stylesheet rules for search inputs | `packages/opus/src/styles/native-controls.css:16` (`input[type="search"]` gets `appearance: none`); `UIInput.vue` scoped rule hides `::-webkit-search-cancel-button` when `data-clearable` |
| | Docs examples | `apps/docs/app/components/catalog/sources/data-table-states.vue:63` and `virtual-list-filter.vue:27` (`type="search"`), `apps/docs/app/components/form/FormLayoutExampleDemo.vue:114` (`type="email"`) |
| | Headless package docs | `docs/packages/form.md:79`, `form/vue/index.md:59`, `form/vue/validation.md:21`, `form/vue/ssr.md:33`, `form/vue/fields.md:50` and `tabular/vue.md:165` use `<TextField type="email|search">`; `docs/packages/form.md:111` and `form/dom/index.md:23` use a native `<input type="email">`; the `docs/ko` pages mirror them |
| | `password` in the repository | `packages/vue/src/pin-input.ts:244` masks a PIN cell with `type="password"`; `packages/dom/src/text/caret.ts:20` refuses to measure a caret in a `type="password"` input |
| | Other hosts hard-code `text` | `dom/src/number-field.ts:206`, `quantity-field.ts:264`, `temporal/internal/range-field.ts:216`, `vue/src/input/native-field.ts:306` |
| | URL sanitization already special-cased | `packages/dom/src/text/element-binding.ts:113` (`acceptsReplacement` rejects text that the `url` sanitization would trim) |
| `autocomplete` | Pass-through prop | `vue/src/text.ts:42,116,451`, `opus/src/components/text-input/editable.ts:26,44` |
| | Set to `off` | `UICommandPalette.vue:168`, `FileListTextPreview.vue:72`, `UITabularNumberEditor.vue:64`, `UITabularDateEditor.vue:88` |
| | `one-time-code` | `vue/src/pin-input.ts:245` (first cell of an OTP pin) |
| | Docs examples | `given-name`, `family-name` (`FormFieldGroupExampleDemo.vue:21-22`), `nickname` (`FormLayoutExampleDemo.vue:98`), `email` (`:114`) |
| | Prose | `packages/opus/docs/form-control-contract.md:14`, `docs/packages/vue.md:277`, `apps/docs/app/data/api-member-notes.ts:74` |
| `inputmode` | `decimal` | `dom/src/number-field.ts:207`, `quantity-field.ts:265`, `vue/src/spin-button.ts:275`, `UITabularNumberEditor.vue:64` |
| | `numeric` | `dom/src/pin-input.ts:71`, temporal fields (`date-field.ts`, `time-field.ts`, range fields, `native-range-field.ts`), `UITabularDateEditor.vue:88` |
| | `text`, `url` | `dom/src/color-picker.ts:51`; docs `InputLeadingExample.vue:8` (`inputmode="url"`), `FormFieldGroupModelsExampleDemo.vue:20-21`, `FormSchemaExampleDemo.vue:25`, `WorkspaceExample.vue:149` |

`<UIInput` appears in 46 files across `apps/docs/app` and `packages/opus/src`. Only the three docs files above and the Tabular filter pass a non-text `type`. `UICommandPalette` and `FileListTextPreview` use `Input` for a combobox or a plain search box; the first stays an `Input`, the second becomes a `SearchField`.

### Platform findings

| Id | Finding | Source |
| --- | --- | --- |
| F1 | `password`: the user agent "should obscure" the value (a `should`); line breaks are stripped by value sanitization; the HTML Standard defines no accessibility or password-manager text for the type, only the `autocomplete` hook. Applicable: `autocomplete`, `maxlength`, `minlength`, `pattern`, `placeholder`, `readonly`, `required`, `size`; `list` does not apply. | S1 |
| F2 | `email`: sanitization strips newlines, then strips leading and trailing ASCII whitespace (for `multiple`, each comma-separated token). Type mismatch when the value is neither empty nor a valid email address, defined by an ABNF and a regular expression that the Standard calls a "willful violation of RFC 5322". User agents "should convert punycode in the domain labels of the value to IDN in the display and vice versa". | S2 |
| F3 | `url`: sanitization strips newlines and then leading and trailing ASCII whitespace. Type mismatch when the value is not empty and not a valid absolute URL. The Standard names no scheme restriction. | S3 |
| F4 | `tel`: sanitization strips newlines only. "Unlike the URL and Email types, the Telephone type does not enforce a particular syntax"; systems that need one are "encouraged to use the pattern attribute or the setCustomValidity() method". | S3 |
| F5 | `search`: sanitization strips newlines; the difference from `text` is "primarily stylistic" (a platform search-control appearance). The Standard defines no `search` event. | S3 |
| F6 | Changing `type` between two text-like states keeps the value (all use value mode) and runs only the new state's sanitization; the cursor is repositioned to the start only when `setRangeText()` did not apply before and applies now, so between `password` and `text` the cursor and selection are left alone. | S4 |
| F7 | The selection members (`selectionStart`, `selectionEnd`, `selectionDirection`, `setSelectionRange()`) apply to `text`, `search`, `tel`, `url` and `password` and do not apply to `email`. The throwing behavior of `setSelectionRange()` on `email` was not confirmed in this session. | S5 |
| F8 | Autofill tokens: `username`, `email`, `current-password`, `new-password`, `one-time-code`, `url`, `tel`, `tel-national`, `tel-country-code`, `tel-area-code`, `tel-local`, `tel-extension`. `email` belongs to the Username control group (text, search and email inputs, not multiline); `tel` to the group of text, search and tel inputs; `current-password` and `new-password` to the group of text, search and password inputs; `url` to the group of text, search and url inputs. `on` and `off` are expectation hints, an omitted attribute follows the form owner. | S6 |
| F9 | `inputmode` keywords `none`, `text`, `tel`, `url`, `email`, `numeric`, `decimal`, `search`; when absent "the user agent should determine the default virtual keyboard", informed by `type` and `pattern`. `enterkeyhint` keywords `enter`, `done`, `go`, `next`, `previous`, `search`, `send`; when absent the default is also informed by `type` and `inputmode`. MDN advises `type` over `inputmode` for data that must be validated. | S7, S16 |
| F10 | `autocapitalize` "never causes autocapitalization to be enabled" for `url`, `email` and `password` inputs; `autocorrect` (`on`/`off`) is defined. | S8 |
| F11 | WCAG 2.2 SC 1.3.5 (AA) applies to fields that collect information about the user and are in the Input Purposes list, which includes `username`, `new-password`, `current-password`, `email`, `tel` and `url` (but not `one-time-code`). The technique is the HTML `autocomplete` attribute. | S9, S10 |
| F12 | WCAG 2.2 SC 3.3.8 (AA) allows a cognitive test in authentication only with a mechanism that helps, such as password-manager support or copy and paste; blocking paste or autofill fails unless another method exists. A reveal control is not required but recommended for creating passwords. | S11 |
| F13 | WCAG 2.2 SC 3.3.7 (A) requires information entered earlier in the same process to be auto-populated or selectable, with an exception for "required to ensure the security of the content"; re-entering a hidden new password to confirm it falls under that exception, a visible or copyable one does not clearly do. | S12 |
| F14 | APG: a toggle button is marked with `aria-pressed` and "it is critical the label on a toggle does not change when its state changes"; Space and Enter activate it. | S13 |
| F15 | APG search landmark: the landmark (`<search>` or `role="search"` on a form) is a container around the input and its submit button; the example input is `type="search"` labeled with `aria-label`. | S14 |
| F16 | HTML-AAM maps `input type=password` to "No corresponding role" and `type=email` to the `textbox` role. The rows for `search`, `tel` and `url` were not read (truncated). A `password` input therefore becomes a `textbox` when the type is toggled. | S15 |
| F17 | Edge shows a native reveal button in `type=password` inputs. It is removed by `::-ms-reveal { display: none }`, hides on blur and when scripts modify the field, is unavailable after password-manager autofill, and Edge 87 and later let users or enterprises disable it. The CSS Working Group named the standard counterpart `::reveal-icon` on 2025-09-17 without settling default behavior; Chromium tried a `::reveal` for `search` inputs in 2020 and reverted it after compatibility bugs from sites with their own reveal button. | S19, S20 |
| F18 | WebKit and Blink render a non-standard `::-webkit-search-cancel-button` in `type=search`; it is hidden with `display: none` or `appearance: none`. A WebKit report notes the native button is unavailable to screen reader users and keyboard-only users, so hiding it needs a real replacement. | S26 |
| F19 | GOV.UK Design System: the toggle is a button with visible text "Show" and accessible name "Show password" linked by `aria-controls`; passwords are hidden by default; two password fields need distinct toggle labels; the input type must return to `password` on form submit so browsers do not remember the value as autofill for other inputs; `spellcheck="false"` and `autocapitalize="off"` guard against "spell-jacking"; never block paste; do not set `maxlength`; omit a confirm-password field because research found it unhelpful when show/hide exists. USWDS discussion 5799 records the same direction and a user-test finding that a password shown by default made participants suspect a bug or a hack. | S21, S23 |
| F20 | Password managers: heuristics are not standardized and vary by platform; Chromium asks for one form per task, correct `autocomplete` values and a clear submission signal (navigation, `pushState`/`replaceState` plus removing the form); Safari suggests strong passwords for `new-password`. The Chromium page says nothing about type toggling. | S17, S18 |
| F21 | IME: composition and input event ordering differs between engines; Safari is reported to fire `compositionend` before the `keydown` of the Enter that confirms the composition, which makes `isComposing` unreliable. The Tabular record already cites WebKit bugs 165004 and 274700 (no composition events for Korean in Safari) and Mozilla bug 1978792 (rewriting a focused value breaks Android jamo commits). The interaction of IME composition with the sanitization of `email`, `url` and `tel` was not found in any source. | S42, R1 |
| F22 | Reports of the caret jumping when toggling `password` and `text` exist for frameworks (a Material UI issue, a React Native issue) and a recipe saves `selectionStart` and `selectionEnd`, then sets them again after the change. No source states per-browser behavior of the web case, so F6 is the specification and browser behavior stays unverified. | S43 |
| F23 | No peer ships `multiple` email entry as a field mode; email lists appear as tags inputs. No repository file uses `multiple`. | S34 to S40, R2 |

### Phone number survey

| Id | Finding | Source |
| --- | --- | --- |
| P1 | ITU-T E.164 (edition 02/26, "In force", page updated 2026-04-30) is the international numbering plan. The ITU page itself carries no technical text; the recommendation's PDF editions do (S44, read in a later pass). Clause 6.1 "International E.164-number length" in the 02/2005 edition reads "The ITU-T recommends that the maximum number of digits for the international geographic, global services, Network and Groups of Countries applications should be 15 (excluding the international prefix)"; the 05/1997 edition has the same sentence, and the 02/2026 edition repeats it and adds Annex A.3.1.1 "International E.164 numbers for Geographic Areas have a maximum length of 15 digits" and A.3.1.2 "The maximum length of national (significant) numbers is 15 digits minus the length of the country code". The country code is 1 to 3 digits. The limit counts digits only, so the leading plus and the international prefix are outside it. | S29, S30, S44 |
| P2 | E.123 recommends writing an international number with a leading plus and grouping with spaces only (secondary source; the ITU text of E.123 was not read). | S30 |
| P3 | Google libphonenumber (Apache-2.0) offers parse, format, validate, `AsYouTypeFormatter`, number-type detection, geocoding and carrier data. `isPossibleNumber` checks length only, `isValidNumber` checks length and prefix data per region. It does not provide the current carrier. The repository page gives no metadata size. | S28 |
| P4 | `libphonenumber-js` (MIT per a search snippet of its LICENSE page) is a rewrite generated from Google's `PhoneNumberMetadata.xml`. Its README gives about 80 kB for `min` (type detection and strict validation mostly unavailable), 95 kB for `mobile`, 145 kB for `max`, and a `core` mode that bundles no metadata and takes the metadata as the last argument of each function. It states about 145 kB for the full library against about 550 kB for Google's JavaScript build (a maintainer's claim, not independently measured). `AsYouType` was designed for a numeric keypad, ignores most punctuation except a leading `+`, and does not support extensions. The author prefers `isPossible()` over `isValid()` because strict checks go stale as numbering plans change. | S27, S33 |
| P5 | Install-size figures for `awesome-phonenumber` (a compiled Google build) conflict between versions in the one comparison found, and no minified bundle figure was found for it or for any other lighter alternative. | S41 |
| P6 | South Korea: country code +82, trunk prefix 0 dropped in international form (02-312-3456 becomes +82-2-312-3456); mobile prefix 010 since 2004-01-01 with the legacy 011, 016, 017, 018, 019 retired; 02 Seoul, 031 to 033, 041 to 044, 051 to 055, 061 to 064 regional; 070 internet phone, 080 toll-free, 050 personal number, and 1566, 1577, 1588 style service numbers; national groupings 0XX-XXX-XXXX and 0XX-XXXX-XXXX (examples in the source are 02-312-3456 and 051-212-3456). National-number lengths are 8 to 10 digits after the 0 per the source, which does not state the mobile length explicitly. The ministry's numbering rules (번호관리 세칙) were not found, so every Korean fact here is from a secondary source. | S31, S32 |
| P7 | libphonenumber (Apache-2.0), read in the repository at commit 733ac30 (2026-12-11): `PhoneNumberUtil.java` sets `MIN_LENGTH_FOR_NSN = 2` and `MAX_LENGTH_FOR_NSN = 17` with the comment "The ITU says the maximum length should be 15, but we have found longer numbers in Germany", and `MAX_INPUT_STRING_LENGTH = 250`. Its `VALID_PHONE_NUMBER` pattern accepts exactly two digits only when there is no punctuation and otherwise needs at least three digits (`(?:[punctuation]*\p{Nd}){3,}`). Digits are `\p{Nd}`, and `normalizeDigitsOnly` maps every Unicode decimal digit with `Character.digit` (its Javadoc: "converts wide-ascii and arabic-indic numerals to European numerals"), while `normalizeDiallableCharsOnly` strips non-ASCII digits. In `PhoneNumberMetadata.xml` at the same commit, 242 territories, the shortest national number length of any number type is 4 (AT, fixed line) and the longest is 17 (JP and ID, toll free). Counting the country code, 235 territories keep every dialable type within 15 digits; the other seven (DE, ID, JP, KR, NG, NZ, UY) have at least one type above 15, and only DE does so for fixed-line or mobile numbers (national length up to 15, 17 digits with `+49`). | S45, S46 |

Consequence: a complete per-country validator ships 80 kB or more of metadata (the maintainer's figure, whether before or after compression was not stated) and needs recurring metadata updates, and its maintainer recommends length-level checks for validation. A form field that accepts "any country" needs normalization and a plug point, not a bundled validator. That is the Q1 decision, and [Open items](#open-items) records the evidence for revisiting it.

### Peer survey

| Library | Password | Search | Phone, URL, email | State it owns |
| --- | --- | --- | --- | --- |
| React Aria Components (S34) | No dedicated field: `TextField type="password"` | `SearchField`: `onSubmit` on Enter, `onClear`, `type` defaults to `search`, `inputMode`, `enterKeyHint`; the docs name no landmark role and no clear-button label | None: `TextField` takes `type` (`email`, `password`, `search`, `tel`, `text`, `url`), `inputMode`, `autoComplete`, `validationBehavior` (`native` default or `aria`), `validate` and `FieldError` | Headless; text value, validity display |
| Ark UI (S35) | `PasswordInput`: parts Root, Label, Control, Input, VisibilityTrigger, Indicator; `visible`, `defaultVisible`, `onVisibilityChange`, `autoComplete` limited to `current-password` or `new-password`, `ignorePasswordManagers` (works for five named managers); `data-state` `visible` or `hidden` | Not in the page | None | Headless (inferred from data attributes and `asChild`); owns `visible` |
| Zag.js (S35) | `password-input` machine: `visible`, `translations.visibilityTrigger`, focus restored to the input, visibility resets to hidden on form submit, no mention of `pagehide` | | | Headless; owns `visible` |
| Radix Primitives (S36) | `PasswordToggleField` (Root, Input, Toggle, Slot, Icon): default `autoComplete` `current-password`; pointer toggle returns focus to the input, keyboard toggle keeps focus on the button; "Resets to hidden after form submission to prevent accidental storage of the value" | | | Headless; owns `visible` |
| Ant Design (S37) | `Input.Password`: `visibilityToggle`, `visible` and `onVisibleChange`, `iconRender`; `Input.OTP` | `Input.Search`: `enterButton`, `loading`, `onSearch(value, event, { source })` with source `input` or `clear`; `allowClear` with an accessible `label` since 6.7.0 | None; `type` documented only as a pass-through | Styled; no IME note for Enter |
| Element Plus (S38) | `show-password` prop and `password-icon` slot on `el-input` | No dedicated component | None; `formatter` and `parser` props work only for `type="text"`; exposes `isComposing` and composition events | Styled |
| MUI TextField (S39) | No component; `InputAdornment` pattern for a toggle; the page warns against `type="number"` | A "Search field" demo | None | Styled |
| Carbon (S40) | Password variant of text input with a visibility toggle; Enter or Space activates it | A separate Search component (not read) | No guidance on search, email or phone fields | Styled |
| Material Design 3 (S41) | Not verified: the page returned only its title | | | |

Summary: password reveal is the only purpose most peers model as its own component or sub-variant, and every one of them owns just the visible state; the headless ones (Ark, Zag, Radix) conceal on form submit. Search is its own component in React Aria, Ant and Carbon. No peer models email, URL or phone as a field; they pass `type` through. A Sectile field family for these purposes goes beyond the peers, which is why the sections below keep each field thin.

## Decisions

### Cross-cutting

**X1. Fields compose `TextField`; none reimplements text editing.** Each new field renders the existing text connection (`@sectile/vue/text` over `connectText` and `createTextController`), so selection, composition, controlled-value synchronization and form participation (`useNativeInputFormControl`) stay in one place. The only exception is `TelField`, whose displayed text and submitted value differ (see T2).

**X2. `type` is fixed per field and never a prop.** `PasswordField` renders `password` (or `text` while revealed), `EmailField` `email`, `UrlField` `url`, `TelField` `tel`, `SearchField` `search`. `TextField` declares no `type` prop and renders the `TextField` default `type="text"`. Native browser keyboard selection follows `type` (F9), so no field sets `inputmode`. A consumer can still pass `inputmode` and `enterkeyhint` as attributes. `SearchField` sets `enterkeyhint="search"`, because the Standard lets the default derive from `type` but does not require it.

**X3. Validity is read from the platform and localized once.** A single DOM connection, `connectTextValidity`, reads `ValidityState` of the field's element, maps it to a Sectile issue code, asks the caller for a message, and writes it with `setCustomValidity`, so Form's existing native-issue collection (`dom/src/form/validation.ts` reads `validationMessage`) and the browser's own bubble both show the localized text. It also adds the one rule the platform lacks: a URL scheme allow-list. See V1. Every other control, `TextField` included, plants no text: a wrapper provides its messages (`provideFormControlMessages`), Form asks for the text when it reads the issue, and only the bubble of a control outside a `FormField` puts it on the element, until the next interaction. A planted text keeps an element invalid after its value is right, so a control without its own validity connection must not hold one.

**X4. Display of an error is not the field's job.** A field exposes `issue-change` (the issue code or `null`) and accepts `invalid`. `FormField` and `FormMessage` already place the message and set `aria-invalid` and `aria-describedby`; the validity connection sets neither, to keep one owner of those attributes.

**X5. Autofill tokens follow F8 and F11.** Defaults: `EmailField` `email`, `TelField` `tel`, `SearchField` `off`, `UrlField` none (the field is rarely the user's own homepage, so the user agent keeps its default and WCAG 1.3.5 does not apply). `PasswordField` has no default (see PW3).

**X6. Not available in Terminal.** None of the five fields gets a Terminal projection. They are browser form fields; the component completeness checker classifies them as composition support (see [Owners per layer](#owners-per-layer)).

### PasswordField

**PW1. Reveal state is a boolean owned by DOM.** There is no portable transition: the state is one boolean and everything else is platform (the `type` attribute, form events, the page lifecycle). This differs from D7, which placed it in Core; see [Changes to the plan defaults](#changes-to-the-plan-defaults). `@sectile/dom/password-field` exports `connectPasswordField`, which owns the element `type`, the conceal triggers and the selection handling.

**PW2. Toggling the type preserves value, caret and selection.** The connection reads `selectionStart`, `selectionEnd` and `selectionDirection` before assigning `input.type`, assigns it, and sets the selection again with `setSelectionRange` only when the values differ (F6 says they should not change; F22 says implementations are not verified). If a composition is active (the input between `compositionstart` and `compositionend`), the change is deferred to the composition end, so an IME session is never cut. A pointer press on the toggle calls `preventDefault` on `mousedown` so a focused input keeps focus and selection; a keyboard activation keeps focus on the button. This is Radix's behavior (S36) and keeps a screen reader user on the control they pressed.

**PW3. `autocomplete` is required and explicit.** The prop type is `'current-password' | 'new-password'`. A missing value in a JavaScript caller warns in development and falls back to `current-password`. Browsers fill and suggest from this value (F8, F20); WCAG 3.3.8 needs the fill to work (F12). Nothing sets `ignorePasswordManagers`-style attributes.

**PW4. Paste, autofill and `maxlength` are never restricted.** No `paste`, `copy` or `beforeinput` handler may call `preventDefault`; no default `maxlength` (F12, F19). `spellcheck="false"`, `autocapitalize="off"` and `autocorrect="off"` are set (F10 says `autocapitalize` is a no-op for password, and the GOV.UK rationale applies to the revealed `text` state).

**PW5. Concealing.** The state starts concealed. The connection conceals on `submit` and `reset` events of the input's form and on `pagehide` of its window, by default. `blur` is an opt-in trigger (`concealOn`), because Edge's native control hides on blur but the loss of the visible value on every focus change harms people checking a long password. Triggers: one `submit` and one `reset` capture listener on the owner document, which test `event.target === input.form` (so a changed `form` attribute still works), and one `pagehide` listener on the window. These are the only resources; `disconnect` removes all three. Concealing on `submit` is the Radix and Zag behavior (S35, S36) and the GOV.UK requirement (F19); concealing on `pagehide` keeps a page restored from the back-forward cache from showing a revealed password.

**PW6. The toggle is a real button with a fixed label and `aria-pressed`.** Pressed means the password is shown. The label does not change with state (F14). `aria-controls` points to the input (F19, the only peer evidence, so low weight). The toggle is `type="button"`. It is out of scope to announce the state through a live region: the pressed state is announced on activation. Two password fields on one page need distinct labels, so the message takes the field's label (see Messages). Opus passes its own `label` prop or, without one, the `label` text of the enclosing `UIFormField`, which provides it to the controls inside (`components/shared/field-label.ts`; Vue's `FormLabel` holds slot content, not a string, so the string is owned where the prop is). A field label given as a slot has no text and keeps the generic name. A disabled field conceals, and a field that becomes disabled while revealed reports `update:revealed(false, { trigger: 'disabled' })`; it stays concealed when enabled again, in the controlled and the uncontrolled case alike (a controlled owner receives the proposal and decides).

**PW7. A role change is documented, not hidden.** The input has no ARIA role while concealed and a `textbox` role while revealed (F16). Opus keeps the input focused and the accessible name stable across the change. Whether screen readers re-announce is a human check.

**PW8. Edge's native reveal is hidden only while the Sectile toggle exists.** Opus marks the control `data-revealable` and hides `::-ms-reveal` for it, to avoid two eyes (F17). A field with `revealable: false` keeps the native control, because the browser or the enterprise policy owns it then.

**PW9. Rejected alternative: masking with CSS on a `text` input.** It would avoid the type change and the role change, but it also removes the browser's copy and cut protection of `type=password` and its password-manager recognition. Browser support of the property was not verified (inference).

### EmailField

**EM1.** Renders `type="email"` with `autocomplete` default `email`. `autocomplete="username"` is available for sign-in forms (F8). The value is the sanitized string: leading and trailing ASCII whitespace stripped by the platform (F2). `multiple` is not supported (Q3, F23).

**EM2. The text binding admits email sanitization.** `acceptsReplacement` in `dom/src/text/element-binding.ts` already refuses a replacement that `url` sanitization would trim. `email` has the same trimming rule (F2, F3), so the check extends from `url` to `email`. This is a change to an existing owner, not new logic.

**EM3. Selection does not apply to `email`** (F7). The text binding already skips selection writes when `selectionStart` is `null` (`render()` and `synchronizeFieldInputSelection`); EmailField relies on this and adds no selection logic. The field must work with a caret the browser controls.

**EM4. IDN.** The value is not converted. A user may type or paste a Unicode domain; the browser may convert it for display (F2). The record states this explicitly so servers apply IDNA. Whether `input.value` returns the Unicode or the punycode form is an open browser question (Open item 5).

### UrlField

**UR1.** Renders `type="url"` with no default `autocomplete`. The platform requires an absolute URL (F3). The Sectile rule adds `schemes`, an allow-list of lower-case schemes, default `['http', 'https']`; the scheme is read by scanning `element.value` up to the first `:` (no `URL` parse, no allocation). A value that is absolute but has another scheme (`javascript:`, `data:`, `ftp:`) yields issue `scheme-not-allowed`. Rationale: the value is routinely rendered as an `href`.

**UR2.** No normalization: no scheme insertion, no trailing-slash change, no IDN or punycode conversion. A user who types `example.com` gets `type-mismatch`, whose message shows the full form (V1).

### TelField

**T1. Region-agnostic normalization (Q1).** `@sectile/core/tel-text` is a pure support module in the style of `@sectile/core/color-text`. Its `normalizeTelText(text, options?)` returns a `Result<string>` with the canonical value:

- Accepted characters: ASCII digits, fullwidth digits U+FF10 to U+FF19 (typed in a Japanese or Chinese IME), Arabic-Indic digits U+0660 to U+0669 and Extended Arabic-Indic digits U+06F0 to U+06F9 (Arabic, Persian and Urdu keyboards), a leading `+` or fullwidth `＋` U+FF0B, and tolerated separators: space, no-break space, hyphen-minus, U+2010 to U+2015, `.`, `(`, `)`, `/`, and the forms a Japanese or Chinese IME types for them: ideographic space U+3000, fullwidth hyphen-minus U+FF0D, fullwidth full stop U+FF0E, fullwidth solidus U+FF0F, fullwidth parentheses U+FF08 and U+FF09, and the katakana prolonged sound mark U+30FC (Japanese IMEs produce it for the hyphen). A number copied from a page or a contact list also carries characters that nobody typed: the thin space U+2009, the narrow no-break space U+202F, the minus sign U+2212 and the invisible direction marks U+061C, U+200E, U+200F, U+202A to U+202E and U+2066 to U+2069. They count as separators, as in the number field; otherwise a number that looks right is reported as invalid. Every accepted digit maps to its ASCII digit in the canonical value. The digits of other scripts are rejected (Open item 15).
- Canonical form: `+` followed by digits when the text starts with a plus, otherwise the digits as typed (leading zeros kept). A plus anywhere else, a second plus, or any other character fails with `invalid-characters`.
- Bounds: at most `maxDigits` digits (default 15, the maximum of ITU-T E.164 clause 6.1, P1) and at least `minDigits` (default 3, the floor of libphonenumber's own phone-number pattern, P7). Both defaults are confirmed with evidence (Open item 6). The DOM and Vue fields set no `minlength` or `maxlength`; a consumer who needs other bounds passes a `policies.parse` that calls `normalizeTelText(text, { minDigits, maxDigits })`. Input longer than `maxCodeUnits` (default 64) is rejected before scanning. One pass, no regular expression, so there is no backtracking.
- The module does not know country calling codes, trunk prefixes or national grouping. `+44 (0)20 7946 0000` therefore normalizes to `+4402079460000`, which is not E.164; a region-aware `parse` must handle trunk prefixes. This is a documented limit.

**T2. Value model.** `modelValue` is `string | null`: the canonical value, `null` when empty or invalid (as `NumberField` uses `string | null`). The displayed text is `format(value)`. The submitted value is the canonical value (see T3). A draft is committed on `Enter`, `change` and blur, never per keystroke: formatting while typing moves the caret and fights IME composition, and `AsYouType` in libphonenumber-js ignores most punctuation and extensions (P4).

**T3. Submission.** The visible input has no `name`; a hidden input carries the canonical value under `name`, as `PinInput` already does (`hiddenValueSubmissionCapabilities`, `useCompositeFormControl`). `required` and the custom validity sit on the visible input, so a missing or invalid value blocks submission natively and through Form. Whether Vue reuses `createNativeFieldComponent` (whose visible input is the named submission element) with an extra submission-value hook, or composes `TextField` and a hidden input directly, is decided by a spike in the implementation unit (Open item 7).

**T4. An invalid draft is kept, not reverted.** `NumberField` reverts an invalid draft on blur, consistent with `settleDraftOnBlur` and the Tabular editors. A phone number is an identifier copied from elsewhere, so reverting it would silently lose data (the Tabular record calls silent data loss a correctness defect). The field keeps the draft, sets `modelValue` to `null`, reports issue `invalid-format` and leaves the visible input invalid. This deliberately differs from `NumberField`; the hidden input stays empty so a stale earlier value is never submitted.

**T5. Pluggable policy.** `policies.parse(text)` returns the canonical string or `null`; `policies.format(value)` returns the display text. Both default to the Core normalization (identity display). A consumer plugs `libphonenumber-js` or a regional function without Sectile bundling either, or imports a ready-made policy object from a region subpath (T6). Callbacks take one parameter each.

**T6. Korean policies are an opt-in subpath, not default metadata.** Hand-writing `parse` and `format` with regular expressions for the most common case (010-1234-5678 stored as +821012345678) in every consumer is poor, so `@sectile/core/tel-format` exports one named constant, `koreaTelPolicies: Required<TelFieldPolicies>`, with the `parse(text) -> string | null` and `format(value) -> string` pair the `policies` prop accepts. `TelFieldPolicies` is defined once, in Core `@sectile/core/tel-text` next to the parsing it overrides, as every other field family defines its `Policies` interface in Core (`NumberFieldPolicies`, `QuantityFieldPolicies`, `EditablePolicies`); `@sectile/dom/tel-field` and `@sectile/vue/tel-field` re-export that type, and there is no separate Korean policies interface. The same two subpaths also re-export `koreaTelPolicies`, the one object owned by Core, so a consumer imports a field and its preset from one subpath (the Opus `text-input` subpath re-exports it too). A named constant per region rather than a function taking a region string lets a bundler drop every region the application does not import, and the default `TelField` never imports it, so its closure is unchanged. Naming rule for presets: a preset that takes arguments is a factory named `create<Standard>…Policies(args)` (`createStandardQuantityPolicies(canonicalUnit, unitSystem)`), and a parameterless preset is a constant named `<region><Field>Policies` (`koreaTelPolicies`); a factory with no parameters would add nothing over a constant and could not be dropped by a bundler as one export. Rules, derived from P6:

- Canonical form is `+82` plus the national digits without the trunk 0 (`+821012345678`). Typed text is read by `normalizeTelText` (digits, fullwidth digits, separators, one scan, rejected unread above 64 code units); the text must then start with the trunk 0 or `+82`, and a 0 written after `+82` (`+82 (0)10`) is dropped.
- Accepted classes: mobile 010, Seoul 02, regional 031 to 033, 041 to 044, 051 to 055 and 061 to 064, and internet phone 070. The area code of every class except Seoul has two digits after the trunk 0; the subscriber part has 7 or 8 digits and does not start with 0 (which keeps `020-...` from reading as Seoul). Mobile 010 therefore accepts 10 and 11 digits (010-234-5678 and 010-1234-5678), a deliberate leniency over the 11 digit rule of the earlier documentation example, because P6 gives both groupings for 0XX numbers and does not state the mobile length.
- Not supported, and parsed to `null` so the field reports `invalid-format`: the legacy mobile prefixes 011 and 016 to 019 (P6 calls them retired; numbers that still exist under them are rejected rather than formatted wrongly), 050, 080 and the service numbers 1566, 1577 and 1588, which have no area code and a different grouping. They can be added in the same module when a requirement and a primary source (the ministry's 번호관리 세칙 was not found) exist.
- `format` shows the national display with hyphens (010-1234-5678, 02-312-3456, 031-123-4567, 070-1234-5678): area code, middle block, last four digits. A value that is not a `+82` number of a supported class is returned unchanged, and a value being typed never throws. `format(parse(x))` parses back to the same canonical value.

The module adds 1188 bytes of minified JavaScript to Core (557 gzip, about 1075 gzip together with `tel-text` in the recorded consumer bundle fixture) and 1230 bytes of declarations. It is a composition support subpath of `tel-field`, like `tel-text`. Usage: `import { koreaTelPolicies } from '@sectile/core/tel-format'`, then `<TelField :policies="koreaTelPolicies" />`.

**T7. `type="tel"` is used.** `tel` does not enforce syntax (F4) and strips newlines only, so it never fights the typed text. It selects the telephone keyboard (F9). Autofill tokens `tel`, `tel-national` and so on are accepted (F8).

### SearchField

**SE1. The field is the input, not the results.** `type="search"`, `enterkeyhint="search"`, default `autocomplete="off"` (F8, F9). The `search` landmark (`<search>` or `role="search"` on a form) belongs to the form or region around the field (F15); no landmark component is built.

**SE2. Search requests are events with a reason.** The field emits `search` with `{ query, reason }`, `reason` being `'enter'`, `'debounce'` or `'clear'`. Enter submits when the field is not composing; the event is emitted even for an unchanged query (a deliberate re-run). A debounced request is emitted only when `debounce` is set and the settled text differs from the last emitted query. Clear emits the empty query only when the last emitted query was not empty. `Escape` clears a non-empty field and yields to the enclosing layer when empty, through the existing `cancelDraftOnEscape` (the same rule other editable fields use). Enter does not call `preventDefault`, so implicit submission of an enclosing form still happens (a Tabular filter outside a form is unaffected).

**SE3. Composition.** While a composition is active no `search` event of any reason is emitted and the debounce timer restarts when it ends. The text value comes from the text connection (`getTextSnapshot()` is `null` while composing or unsettled; the text field emits no `update:modelValue` during composition). Whether this is enough in Safari for Korean and Japanese is Open item 3, closed as outside this plan.

**SE4. Clear.** The native `::-webkit-search-cancel-button` is hidden (F18) and replaced by Opus's `UIClearButton`, which is a real button. `clearable` defaults to true for `SearchField` only.

**SE5. Loading.** `loading` is presentation: Opus shows `UISpinner` in the trailing position and sets `data-loading`. The field sets no `aria-busy`, which belongs to the results region the application owns.

**SE6. Debounce resources.** One timer at most; cleared on `disconnect`, on Enter, on clear and on composition start. The native non-standard `search` event is not used for behavior (it already feeds the text binding's reconciliation and stays there).

## Owners per layer

| Concern | Owner | Why |
| --- | --- | --- |
| Normalization of a typed phone number to a canonical string | Core `tel-text` (support subpath) | Pure string algebra, testable without DOM, reusable by servers; the `color-text` module is the precedent |
| Ready-made South Korean `parse` and `format` policies | Core `tel-format` (support subpath, opt-in) | Same pure string algebra over `tel-text`; a separate subpath keeps the default field region-agnostic (T6) |
| Password reveal state, `type` swap, conceal triggers, selection and IME deferral | DOM `password-field` | Only platform operations remain; no portable transition (PW1) |
| Search submit, debounce and Escape rules, composition guard | DOM `search-field` | Timers and key events are DOM resources; the rule set is a handful of conditions on one host |
| Mapping `ValidityState` to issue codes, URL scheme allow-list, `setCustomValidity` | DOM `text` (new `connectTextValidity`) | The platform is the oracle (principle 2) |
| Draft and commit lifecycle of a tel field | DOM `tel-field` | Follows `createNumberField`; text editing state is Core `text` |
| Components, props, events, SSR attributes, form participation | Vue: `PasswordField*`, `EmailField`, `UrlField`, `TelField`, `SearchField` | Component composition and hydration are Vue's |
| Layout, parts, icons, clear button, spinner, styles, messages (ko and en) | Opus `UIPasswordField`, `UIEmailField`, `UIUrlField`, `UITelField`, `UISearchField` | Presentation only; every state comes from Vue |

Verification manifest changes belong to the implementation units: `scripts/check-component-completeness.mjs` gains `compositionSupportSubpaths` entries (`password-field`: dom and vue; `search-field`: dom and vue; `tel-field`: core `tel-text`, dom, vue; `email-field` and `url-field`: vue) and `tel-text` in `supportSubpaths`, which keeps the five fields out of the Terminal parity rule that every renderer-neutral Core component obeys (61 components, each with `dom` and `terminal` scenarios in `verification/component-completeness.json`). The `time-picker` entry already declares a composition without a DOM subpath. Whether the checker accepts Vue-only entries is verified in the first implementation unit (Open item 11). `verification/semantic-authority.json`, `verification/complexity-contracts`, `verification/algorithm-reuse` and the Core module DAG check take entries for `tel-text`.

### Reuse and new code

| Searched owner | Reused | New, and why a nearby API was not enough |
| --- | --- | --- |
| Core `text` (`TextEditingState`, composition, selection) | All text state; `TextField` stays the only text editor | none |
| Core `number-field` | Pattern only: the `{ value, inputState }` split and the `Result` policy shape | A Tel reducer is not added to Core (no portable transition beyond a pure function); the draft and commit skeleton that DOM `tel-field` shares with `createNumberField` is recorded in Open item 9 |
| Core `pin-input`, DOM `pin-input`, Vue `PinInput*` | The hidden value input and composite form registration pattern, the Root and part layout | none |
| Core `color-text` | The shape of a pure parse and format support module | `tel-text` is the new one (no phone logic exists anywhere: searched `email`, `punycode`, `E.164`, `libphonenumber` in core, form, dom, vue, tabular and temporal sources) |
| Core `text-match` | none | not related to input format |
| DOM `text` (`connectText`, `createTextController`, `DOMTextElementBinding`) | Composition tracking, selection reconciliation, controlled sync | Extended: `acceptsReplacement` admits email; new `connectTextValidity` |
| DOM `text/draft-settlement.ts` (`cancelDraftOnEscape`, `settleDraftOnBlur`) | Escape rule for `SearchField`; blur settlement for `TelField` | none |
| DOM `form/validation.ts`, `interaction.attributes.ts` `setFieldValidity` | The convention of writing the issue through `setCustomValidity` so native collection sees it | `setFieldValidity` also writes `aria-invalid`, which X4 leaves to Form, so it is not called |
| Vue `text.ts` `TextField` | Rendered by every field; `useNativeInputFormControl`, `useFormControlFlags`, SSR value rendering | none |
| Vue `input/native-field.ts` | Candidate base for `TelField` (Open item 7) | `type` is hard-coded to `text` there, and `inputMode` is limited to `decimal`, `numeric` and `text`; reuse needs a small extension |
| Vue `form/control.ts` (`useCompositeFormControl`, `hiddenValueSubmissionCapabilities`) | Hidden submission input for `TelField` | none |
| Opus `fieldRecipe`, `UIClearButton`, `UIItemIcon`, `UISpinner`, `useMessages('textInput', ...)`, `defineComponentHandlers`, `useInputState`, `definedProps` | All presentation; messages join the existing `textInput` area | An Opus-internal frame component that holds the leading and trailing slots and the clear button, factored out of `UIInput.vue`, so five fields do not copy it (U3) |

## API shapes

All callbacks and functions below take at most three parameters. Code follows the repository style (single quotes, no statement semicolons).

### Core

```ts
// @sectile/core/tel-text
export interface TelTextOptions {
  readonly minDigits?: number      // default 3
  readonly maxDigits?: number      // default 15
  readonly maxCodeUnits?: number   // default 64
}
export type TelTextIssue = 'empty' | 'invalid-characters' | 'too-short' | 'too-long'
export function normalizeTelText(text: string, options?: TelTextOptions): Result<string>
```

`normalizeTelText('')` fails with `empty`; the field treats empty as `null` before calling it. Failures use the shared `Result` error with `code` equal to the issue.

### DOM

```ts
// @sectile/dom/password-field
export type PasswordConcealTrigger = 'submit' | 'reset' | 'pagehide' | 'blur'
export interface PasswordFieldOptions {
  readonly input: HTMLInputElement
  readonly revealed?: boolean            // controlled
  readonly defaultRevealed?: boolean
  readonly concealOn?: readonly PasswordConcealTrigger[]   // default ['submit', 'reset', 'pagehide']
  readonly disabled?: boolean
  readonly onRevealedChange?: (revealed: boolean, details: { readonly trigger: 'toggle' | PasswordConcealTrigger | 'controlled' }) => void
}
export interface PasswordFieldConnection {
  getRevealed(): boolean
  setRevealed(revealed: boolean): boolean   // false when the field is disabled; a change during composition is queued and still returns true
  configure(configuration: { readonly disabled?: boolean; readonly concealOn?: readonly PasswordConcealTrigger[] }): void   // keys present replace; no reconnect, so a composition is never cut
  toggle(): boolean
  syncControlledValues(values: { readonly revealed: boolean }): void
  disconnect(): void
}
export function connectPasswordField(options: PasswordFieldOptions): PasswordFieldConnection
```

```ts
// @sectile/dom/text (addition)
export type TextFieldIssue =
  | 'missing' | 'type-mismatch' | 'scheme-not-allowed' | 'too-short' | 'too-long' | 'pattern-mismatch' | 'invalid-format'
export interface TextIssueDetails {
  readonly minLength?: number
  readonly maxLength?: number
  readonly schemes?: readonly string[]
}
export interface TextValidityOptions {
  readonly element: HTMLInputElement
  readonly schemes?: readonly string[]                     // url only
  readonly message: (issue: TextFieldIssue, details: TextIssueDetails) => string
  readonly onIssueChange?: (issue: TextFieldIssue | null) => void
}
export interface TextValidityConnection {
  getIssue(): TextFieldIssue | null
  refresh(): void
  disconnect(): void
}
export function connectTextValidity(options: TextValidityOptions): TextValidityConnection
```

Precedence of one reported issue: `missing`, `type-mismatch`, `scheme-not-allowed`, `too-short`, `too-long`, `pattern-mismatch`. The connection listens to `input` and `change` on the element (two listeners, no timer), refreshes on `connect` and on `refresh()` (called when `required`, length or `pattern` attributes change), and clears the custom message whenever the value becomes valid so a stale message never blocks submission. `invalid-format` is for a host-supplied issue (the tel policy), set through `refresh()`.

```ts
// @sectile/dom/search-field
export type SearchReason = 'enter' | 'debounce' | 'clear'
export interface SearchFieldOptions {
  readonly element: HTMLInputElement
  readonly getText: () => string | null     // null while composing or unsettled
  readonly debounce?: number                // milliseconds; none when absent
  readonly onSearch: (query: string, details: { readonly reason: SearchReason }) => void
}
export interface SearchFieldConnection {
  submit(): boolean
  clear(): boolean
  disconnect(): void
}
export function connectSearchField(options: SearchFieldOptions): SearchFieldConnection
```

```ts
// @sectile/core/tel-text, re-exported by @sectile/dom/tel-field and @sectile/vue/tel-field
export interface TelFieldPolicies {
  readonly parse?: (text: string) => string | null
  readonly format?: (value: string) => string
}
// @sectile/core/tel-format, re-exported by @sectile/dom/tel-field and @sectile/vue/tel-field
export const koreaTelPolicies: Required<TelFieldPolicies>
// @sectile/dom/tel-field
// connectTelField composes the text owner instead of creating a text connection: element, getText, setText,
// policies, value, defaultValue, message, onValueChange, onIssueChange, onFormReset. `disabled`, `readOnly` and
// `required` belong to the text owner (Vue's TextField), which projects them on the element; the connection reads
// `required` through the platform validity. The connection exposes getValue, getIssue, commit, cancel,
// syncControlledValues, prepareSubmission, refresh, configure and disconnect.
```

### Vue

```ts
// @sectile/vue/password-field        (parts, like PinInput)
//   PasswordFieldRoot   props: revealed?, defaultRevealed?, concealOn?, disabled?, readonly?, as?, asChild?
//                       emits: update:revealed
//   PasswordFieldInput  props: modelValue?, defaultValue?, autocomplete ('current-password' | 'new-password'),
//                       name?, form?, required?, placeholder?   emits: update:modelValue
//   PasswordFieldToggle props: label (required), as?, asChild?   renders a button type=button with aria-pressed
// @sectile/vue/search-field
//   SearchField   props: modelValue?, defaultValue?, debounce?, disabled?, readonly?, name?, form?, placeholder?
//                 emits: update:modelValue, search (details: { query, reason })   expose: clear(), focus()
// @sectile/vue/tel-field
//   TelField      props: modelValue? (string | null), defaultValue?, policies?, autocomplete?, disabled?,
//                 readonly?, required?, name?, form?, placeholder?
//                 emits: update:modelValue (string | null), issue-change (TelFieldIssue | null)
// @sectile/vue/email-field, @sectile/vue/url-field
//   EmailField, UrlField   props: modelValue?, defaultValue?, autocomplete?, disabled?, readonly?, required?,
//                 name?, form?, placeholder?; UrlField also schemes?; both take a messages function
//                 emits: update:modelValue, issue-change
```

Vue has no message catalog (Opus owns text), so `EmailField` and `UrlField` take a `messages` prop: `(issue: TextFieldIssue, details: TextIssueDetails) => string`. Without it the connection writes an empty custom message and the browser's own message stands. The exported props types (`EmailFieldProps`, `UrlFieldProps`, `SearchFieldProps`, `PasswordFieldInputProps`) list `disabled`, `readonly`, `required`, `name` and `form` for typing a consumer's props, but the components do not declare them as props, so `$props` omits them: they fall through to the inner `TextField` only when written, which lets Form tell an authored value from an inherited default. Each exported type carries this note. The Vue `TextField` keeps its `type` prop; the headless docs examples that use it (`<TextField type="email">`) stay valid.

### Opus

All exported from `@sectile/opus/text-input` as `PasswordField`, `EmailField`, `UrlField`, `TelField` and `SearchField` (D2).

| Component | Props beyond the shared `FormControlProps`, `size`, `variant`, `label`, `placeholder`, `icon` | Events | Slots |
| --- | --- | --- | --- |
| `UIPasswordField` | `autocomplete` (required), `revealed` (`v-model:revealed`), `defaultRevealed`, `revealable` (default true), `concealOn` | `update:modelValue`, `update:revealed` | `leading` |
| `UIEmailField` | `autocomplete`, `clearable`, `clearLabel` | `update:modelValue`, `issueChange` | `leading`, `trailing` |
| `UIUrlField` | `autocomplete`, `schemes`, `clearable`, `clearLabel` | `update:modelValue`, `issueChange` | `leading`, `trailing` |
| `UITelField` | `policies`, `autocomplete`, `clearable`, `clearLabel` | `update:modelValue` (`string \| null`), `issueChange` | `leading`, `trailing` |
| `UISearchField` | `debounce`, `loading`, `clearable` (default true), `clearLabel` | `update:modelValue`, `search` | `leading` (default search icon), `trailing` |

`UITextField` keeps `modelValue`, `defaultValue`, `multiline`, `rows`, `clearable`, slots and attribute pass-through (`autocomplete`, `inputmode`, `enterkeyhint`, `maxlength`).

## Value models, validation and messages

| Field | `modelValue` | Empty | Submitted | Draft behavior |
| --- | --- | --- | --- | --- |
| Password | `string` | `''` | The text, on the visible input's `name` | Every edit; the reveal state is separate and never submitted or persisted |
| Email | `string` (sanitized by the platform) | `''` | The text | Every edit; validity refreshed on `input` |
| Url | `string` | `''` | The text | Every edit; validity refreshed on `input` |
| Tel | `string \| null` (canonical) | `null` | The canonical value, in a hidden input | Committed on Enter, change and blur; invalid draft kept (T4) |
| Search | `string` | `''` | The text, only when `name` is set | Every edit; `search` events by reason |

Messages join `TextInputMessages` in `text-input.messages.ts`, with Korean in `textInputMessagesKo`, so `useMessages('textInput', textInputMessages)` resolves them. A function takes at most three parameters.

| Key | Korean | English |
| --- | --- | --- |
| `showPassword(label?)` | `${label} 표시` or `비밀번호 표시` | `Show ${label}` or `Show password` |
| `searching` | `검색하는 중` | `Searching` |
| `issueMissing` | `값을 입력하세요.` | `Enter a value.` |
| `issueEmail` | `이메일 주소 형식으로 입력하세요. 예: name@example.com` | `Enter an email address, for example name@example.com.` |
| `issueUrl` | `https://로 시작하는 전체 주소를 입력하세요. 예: https://example.com` | `Enter a full web address, for example https://example.com.` |
| `issueScheme(schemes)` | `${schemes.join(', ')} 주소만 입력할 수 있습니다.` | `Only ${schemes.join(', ')} addresses are accepted.` |
| `issueTel` | `전화번호 형식이 올바르지 않습니다.` | `Enter a valid phone number.` |
| `issueTooShort(min)` | `${min}자 이상 입력하세요.` | `Enter at least ${min} characters.` |
| `issueTooLong(max)` | `${max}자 이하로 입력하세요.` | `Enter at most ${max} characters.` |
| `issuePattern` | `요청한 형식과 맞지 않습니다.` | `Match the requested format.` (followed by the `title` of the input) |

The URL message names `https://` although the allow-list may differ; the field builds the example from `https` when it is allowed and otherwise from the first allowed scheme (details carry `schemes`). A scheme with an authority (`http`, `https`, `ftp`, `ftps`, `sftp`, `ws`, `wss`, `ssh`) gets an example address such as `https://example.com`; any other scheme, such as `mailto`, is named in the form `mailto:` only, because `mailto://example.com` is not an address that exists. `UIPasswordField` and `SearchField` reuse the existing `clear` messages for the clear button and add no key beyond the table. The clear button of `UIPasswordField` is not offered (see [not built](#what-is-deliberately-not-built)).

Validation timing is Form's: `validateOn` and `revalidateOn` apply as for any native control. Standalone, the application reads `issue-change` or sets `invalid`.

## Accessibility contracts

| Field | Contract |
| --- | --- |
| Password | Real `<button type="button">`, fixed label, `aria-pressed` true while shown, `aria-controls` the input, reachable by Tab, Space and Enter toggle; input keeps focus on pointer use, the button keeps it on keyboard use; two fields get distinct labels; `autocomplete` explicit; no paste or fill blocking; the input is not wrapped in a live region |
| Email, Url, Tel | Native `type` (role `textbox`); label from `UIFormField`, `label` or `aria-label`; error and `aria-invalid` from Form (X4); autocomplete tokens per F8 so WCAG 1.3.5 is met for fields about the user |
| Search | Native `type="search"`; the clear button is a labeled button (`clear` messages); loading is a visual state; the landmark and its name belong to the surrounding form or region; results announcements belong to the results owner |
| All | Name: `UIFormField` label, `label`, or `aria-label`. Disabled and read-only states follow `useInputState`; a read-only password field keeps its toggle available (revealing does not edit) and a disabled one conceals and disables it |

WCAG 2.2 criteria addressed by the contracts: 1.3.5 (autocomplete tokens), 3.3.7 (the confirm-password example in the docs relies on the security exception and also shows the single-field alternative) and 3.3.8 (paste and autofill unrestricted). Target size and focus appearance of the toggle and clear buttons follow the existing Opus control sizes and focus ring and are not re-decided here. Screen-reader announcements are human checks.

## Form participation

`packages/opus/docs/form-control-contract.md` gains a row per field. In summary:

- Password, Email, Url and Search: `name` on the native input, `form`, `required`, `disabled` and `readonly` as for `TextField`; reset restores `defaultValue`; the reveal state resets to concealed.
- Tel: `name` on a hidden input holding the canonical value; `required` and custom validity on the visible input; reset restores the default canonical value and its formatted text.
- The reveal state and the `search` events are not form data.
- Native `novalidate` and `formnovalidate` keep their meaning; custom validity is still set so Form's own collection finds the localized message.

## SSR and hydration

- Password renders `type="password"` on the server (or `text` when `defaultRevealed` is true) and registers no document or window listener before mount; `connectPasswordField` runs in `onMounted` only. The toggle renders on the server with `aria-pressed="false"` and is inert until hydration; whether it should instead stay `hidden` until mount (GOV.UK hides it without scripts, S21) is Open item 8, answered by the existing hydration fixture.
- Email, Url and Search render the server value like `TextField` (`renderServerValue`). Tel renders the formatted text for `defaultValue` and the hidden input with the canonical value.
- `aria-controls` ids use `useId` so they match across server and client.

## Right to left

Direction follows the page. The toggle and clear button use logical placement, as the existing `TextField` slots do (`padding-inline`, `[data-size]`). Email, URL and phone text are left-to-right data; Opus sets `dir="ltr"` on those three native inputs and keeps their alignment at the logical start of the field. The alignment CSS and the toggle and clear button placement were measured in a Chromium RTL pass (Open item 10), including the limit that the alignment rule follows an RTL `lang` rather than the direction.

## IME

- Composition is owned by the text connection; the new connections only read its state and defer their own actions (type swap, debounce, Enter) while composing.
- Tel normalizes fullwidth digits and the fullwidth forms of its separators (T1 lists them, including the prolonged sound mark that a Japanese IME produces for the hyphen) at commit, not per keystroke, so a Japanese or Chinese IME session is never rewritten.
- Whether the sanitization of `email`, `url` and `tel` interferes with a Korean or Japanese composition in each engine was not found in any source (F21). That is a human-only check (Open item 1), and the DOM binding's `acceptsReplacement` gate is the existing mitigation.

## Bundle budget targets

These are targets, not measurements. They apply the packaging rule: no increase is accepted without the old ceiling, the measured delta, the contributors and the alternatives. The existing references, from `verification/consumer-bundles/baseline.json` (esbuild, raw / gzip / Brotli bytes): `vue:./number-field:named` 40448 / 12338 / 11178, `dom:./number-field:named` 29751 / 8630 / 7753, `opus:./button:named` 9239 / 3497 / 3077, `opus:.:namespace` 2736725 / 798728 / 619259, `opus:./styles.css` 440370 / 54537 / 41996. The `./text` and `./text-input` surfaces had only side-effect fixtures (0 bytes), so no `TextField` or `Input` named baseline existed. The first implementation unit (U2, 2026-12-13, before any new code) recorded the named baselines below for the unchanged code, with `connectText`, `TextField` and `Input` as the representative exports (`scripts/consumer-bundles/surfaces.mjs` and `bundle.mjs`). Raw / gzip / Brotli bytes:

| Fixture | esbuild | Vite | Status |
| --- | --- | --- | --- |
| `dom:./text:named` | 8351 / 2733 / 2471 | 8423 / 2733 / 2472 | recorded in `baseline.json` |
| `vue:./text:named` | 34289 / 10395 / 9362 | 34417 / 10381 / 9341 | recorded in `baseline.json` |
| `opus:./text-input:named` (`Input`) | 53679 / 17301 / 15567 | 51864 / 16602 / 14981 | measured with the repository bundler; `run.mjs record opus` and `check opus` then stopped at `esbuild:opus:./chart:root-named: root named closure differs from direct subpath` on the `main` snapshot, independent of this work (cause and fix: [Tabular date range loads statically](tabular-async-first-budgets.md#tabular-date-range-loads-statically)); recorded in U3 (see [Measured after U3](#measured-after-u3)) |

Recording `dom` and `vue` also absorbed small drifts of existing fixtures that the earlier Tabular commits had caused and that stayed inside the 5 percent budget (for example `vue:./data-table:named` esbuild gzip 41740 to 42080 and `vue:.:namespace` 218407 to 218452).

Measurement method: the repository's `scripts/consumer-bundles/run.mjs` (both esbuild and Vite, minified). Each new subpath gets a named fixture by adding it to the representative list in `scripts/consumer-bundles/surfaces.mjs` and, for part-based `password-field`, mapping its root owner (`PasswordFieldRoot`) beside `TooltipRoot`; the fixture imports one export and its closure includes everything that export needs. The Opus fields share one subpath (`./text-input`), so a per-component fixture needs the surface derivation extended to declare several named exports for one subpath; that extension, owned by the root script, is part of the Opus unit (Open item 12).

Targets, gzip bytes, esbuild and Vite, as the delta over the named closure of `TextField` (Vue) or `Input` (Opus):

| Surface | Target | Notes |
| --- | --- | --- |
| `core:./tel-text` named | at most 1.2 KiB | pure scan; includes default bounds |
| `dom:./password-field` named | at most 1.5 KiB | |
| `dom:./search-field` named | at most 1.0 KiB | |
| `dom:./text` (validity added) | at most 1.2 KiB for an importer of `connectTextValidity`; 0 for importers of `connectText` only | tree-shaken named export |
| `dom:./tel-field` named | at most 2.5 KiB over `dom:./text`, excluding `core:./tel-text` | `dom:./number-field:named` is 8630 for comparison |
| `vue:./password-field` root named | at most 2.5 KiB | includes the DOM connection |
| `vue:./search-field` | at most 1.5 KiB | |
| `vue:./email-field` and `vue:./url-field` | at most 1.5 KiB each, 2.5 KiB together | share the DOM validity module |
| `vue:./tel-field` | at most 4.0 KiB | `vue:./number-field:named` is 12338 for comparison |
| `opus:./text-input` consumers that import only `Input` | no growth, aim for a decrease (the `type` handling and its dev warning leave) | esbuild and Vite |
| One Opus field over the `Input` closure | at most 2.0 KiB (Password 3.0 KiB with its icons) | frame component shared, not copied |
| `opus:./styles.css` | at most +0.8 KiB gzip | toggle, loading, native-control hiding |
| `opus:.:namespace` | at most +40 KB raw and +11 KB gzip | five SFCs and five Vue modules |
| Install closure | no new dependency or peer; `scripts/consumer-install/run.mjs check` unchanged in dependency lists; packed size growth reported per package | verify skips this gate on affected runs, so run it after the Opus surface change |

Measured after the U2 implementation (gzip bytes; esbuild, Vite in parentheses; fixtures recorded in `baseline.json`; deltas are over the `TextField` closure of 10404 (10388) unless stated):

| Surface | Measured | Target | Result |
| --- | --- | --- | --- |
| `core:./tel-text` named | 739 (741) | 1.2 KiB | within |
| `dom:./password-field` named | 870 (869) | 1.5 KiB | within |
| `dom:./search-field` named | 581 (579) | 1.0 KiB | within |
| `dom:./text` importer of `connectTextValidity` only | 734 (738) | 1.2 KiB | within |
| `dom:./text:named` (`connectText`) | 2742 (2744), baseline 2733 (2733) | 0 growth | +9 bytes, from the `email` check in `acceptsReplacement` |
| `dom:./tel-field` named | 1868 (1873), of which Core `tel-text` 739 | 2.5 KiB excluding `tel-text` | within (1129 excluding it) |
| `vue:./password-field` root named | 13646 (13494), delta 3242 (3106) | 2.5 KiB | **over by about 0.6 KiB** |
| `vue:./search-field` | 11088 (11015), delta 684 (627) | 1.5 KiB | within |
| `vue:./email-field` | 11282 (11217), delta 878 (829) | 1.5 KiB | within |
| `vue:./url-field` | 11294 (11229), delta 890 (841) | 1.5 KiB | within |
| `vue:./tel-field` | 12822 (12729), delta 2418 (2341) | 4.0 KiB | within |

`vue:./password-field` is over its target. Contributors measured separately: `Primitive` alone is 1713 (the `as` and `asChild` of Root and Toggle, which this decision lists in the Vue API), the DOM connection is 870, and the three parts add about 660. The target did not count `Primitive`. Dropping `as` and `asChild` would remove most of the excess but departs from the part contract every other Vue part follows, so the target is the item revised: the measured delta is the new reference. The Opus consumers that already import another part pay for `Primitive` once.

Core footprint ceiling (`packages/core/scripts/check-package-footprint.mjs`, `javascriptBytes`): the `main` snapshot measured 480364 bytes against a 481000 ceiling. `dist/editing/tel-text.js` adds 1868 bytes (minified; most of it the failure messages), giving 482232, so the ceiling moves from 481000 to 483000. Contributor: `normalizeTelText` alone. Alternatives: cutting the messages cannot recover the 1232 bytes above the headroom; placing the module outside Core would duplicate the pure scan that a server needs and breaks the `color-text` precedent. The ceiling was raised after the implementation and its test stabilised (U2).

Core footprint ceiling for `tel-format` (2026-12-13): before the module the Core JavaScript measured 482314 bytes against the 483000 ceiling (686 bytes of headroom). `dist/editing/tel-format.js` adds 1188 bytes (minified), giving 483502, so the ceiling moves from 483000 to 484000 (498 bytes of headroom); `declarationBytes` grows by 1230 and has no ceiling. Contributor: `koreaTelPolicies` alone (the area code table, the class lengths and the two functions); no failure messages are involved. Alternatives: dropping the `+82 (0)` leniency, the 0-leading subscriber rule or the 7 or 8 digit class check would save a small part of the 1188 bytes (not measured separately) and make valid numbers or invalid shapes behave wrongly, so none was cut; a region string parameter would pull every region into one closure and was rejected (T6); placing the policies in `@sectile/dom` would hide a pure function from servers and Node consumers and break the `tel-text` precedent. The ceiling was raised after the module and its tests stabilised.

### Measured after U3

Opus fixtures (U3, 2026-12-13). One subpath now declares several named exports: `perExportNamed` in `scripts/consumer-bundles/surfaces.mjs` lists `EmailField`, `Input`, `PasswordField`, `SearchField`, `TelField` and `UrlField` for `opus:./text-input`, `surfaces.json` records them as `namedExports`, and `bundle.mjs` derives one `opus:./text-input:named:<Export>` fixture per name beside the representative `:named` (`Input`). A family subpath has no root-equivalent fixture, because its single root-equivalent export would pair with the wrong member. Raw / gzip / Brotli bytes, esbuild first and Vite in parentheses; the deltas are over the `Input` fixture:

| Fixture | Raw / gzip / Brotli | Delta gzip (raw) | Target | Result |
| --- | --- | --- | --- | --- |
| `Input` | 54686 / 17474 / 15711 (52713 / 16713 / 15116) | +173 (+1007) over the U2 baseline 53679 / 17301 (Vite +111, +849) | no growth | **over by 173 (111) gzip**, see below |
| `EmailField` | 58712 / 18810 / 16970 (56601 / 18047 / 16285) | 1336 (1334), raw 4026 (3888) | 2.0 KiB | within |
| `UrlField` | 58757 / 18819 / 16988 (56646 / 18062 / 16327) | 1345 (1349), raw 4071 (3933) | 2.0 KiB | within |
| `SearchField` | 58081 / 18579 / 16761 (55921 / 17798 / 16023) | 1105 (1085), raw 3395 (3208) | 2.0 KiB | within |
| `TelField` | 63890 / 20470 / 18250 (61800 / 19627 / 17598) | 2996 (2914), raw 9204 (9087) | 2.0 KiB | **over by about 0.9 KiB** |
| `PasswordField` | 65932 / 21110 / 18898 (63441 / 20175 / 18100) | 3636 (3462), raw 11246 (10728) | 3.0 KiB | **over by about 0.55 KiB** |
| `opus:./styles.css` | 472926 / 56494 (472924 / 56491) | the three new rules are about 230 bytes raw | +0.8 KiB | within for this work (see below) |
| `opus:.:namespace` | 2796961 / 817368 (2710729 / 781874) | Vite +35647 raw, +11215 gzip; esbuild +60236 raw, +18640 gzip | +40 KB raw, +11 KB gzip | Vite within on raw and 0.2 KB over on gzip; esbuild over (see below) |

Contributors, esbuild minified raw bytes over `Input`:

- `PasswordField`: `vue/primitive` 3777 (the `as` and `asChild` of the parts, as the U2 note records), `vue/password-field` 3442, `dom/password-field` 2439, `UIPasswordField` 2328, the shared messages 859, `vue/internal/part-contract` 576, and the two Lucide icons 616. The Vue and DOM parts are the U2 cost; the Opus wrapper itself is 2328 plus its share of the messages.
- `TelField`: `vue/tel-field` 2478, `UITelField` 2277, `dom/tel-field` 1735, `dom/text/validity` 1545, Core `tel-text` 1351, messages 859, `vue/form/control` 780. `UITelField` is a field wrapper like the others; the excess over 2.0 KiB is the DOM and Core logic the target set at 1.2 KiB plus 2.5 KiB for the DOM and Vue layers (U2 measured them within), which the Opus target did not count.
- `EmailField`, `UrlField`, `SearchField`: the wrapper itself is about 2.2 to 2.4 KB raw each; the rest is the DOM validity or search connection and the messages. Email and URL share `dom/text/validity` and the messages, so a page that imports both pays for the shared part once.

The Tel and Password targets were set before U2 measured their Vue closures (`vue:./tel-field` 2418 and `vue:./password-field` 3242 over `TextField`); the Opus wrapper then adds about 1.1 KB for the shared frame, messages and icons. A target of 3.2 KiB for Tel and 3.6 KiB for Password is the measured reference. Alternatives: a smaller Tel needs the policy plug point to drop the default `normalizeTelText` (rejected, since the default must work without configuration), and a smaller Password needs `as` and `asChild` dropped from the parts, as the U2 note already rejects.

`Input` grew 173 gzip bytes (1007 raw) over the U2 baseline, which the target forbids. No other commit changed the `Input` closure between the two measurements (`git log 8dcc33635..HEAD` over the button, shared, clear and progress directories and `style-roles.ts` is empty), so the growth is this work: `UITextFieldFrame` (1603 raw) and `text-field.composition` (550 raw) now hold the markup, the clear-button visibility and the shared helpers that `Input` had inline, and a component boundary costs a render wrapper. The five fields would each duplicate the frame without it, which costs more in total than the 173 bytes. The target was not met; the new number is the reference, and the target for later work is no further growth.

`opus:./styles.css` grew 32556 raw and 1957 gzip bytes over the recorded baseline (esbuild). Only 230 bytes raw of that is this work (three rules in `native-controls.css`: the WebKit cancel button, Edge's reveal control and the right-to-left alignment). The rest is table cell and merged cell styles from other Opus commits since the baseline was recorded (`27a4bb828`, `40343488b`, `62804784e`). The namespace growth also mixes this work with those commits; the esbuild growth is 25 KB raw above the Vite growth. The cause of that gap is the `__esm` wrapping described below: it is 23,454 bytes raw of the 25 KB (measured by making the Tabular date range a static import).

The baseline recorded at U3 was written by a scratch script that reported one assertion instead of throwing it: `run.mjs record opus` aborted on `esbuild:opus:./chart:root-named: root named closure differs from direct subpath`, and the same assertion also failed for `./form`, `./overlay`, `./select` and `./temporal` once the first was passed. The cause, found with `scripts/consumer-bundles/bundle.mjs` on both bundlers: the root `@sectile/opus` import reaches `UITabularFilterControl.vue`, whose `defineAsyncComponent(() => import('./UITabularFilterDateRange.vue'))` makes esbuild wrap the shared modules in lazy `__esm` initializers. A wrapped module is not tree-shaken, so the root bundle kept side-effect-free modules the direct subpath drops. Vite was unaffected. The measurements were valid, but the mismatch was a real cost and not a check defect: [Tabular date range loads statically](tabular-async-first-budgets.md#tabular-date-range-loads-statically) measures it (the esbuild namespace fixture alone was 23,454 bytes raw larger, which is the part of the esbuild-over-Vite gap noted above that this unit could not separate) and removes the dynamic import. The baseline is now written by `run.mjs record opus` itself and `check opus` passes.

A phone-number library as a dependency is rejected by this table: the smallest option documented (`libphonenumber-js` `min`) is about 80 kB (P4), an order of magnitude above the `vue:./tel-field` target even if the unstated compression state is gzip. Evidence needed to reopen Q1: see Open item 4.

### Measured after the review fixes

The review fixes (`configure` on four connections, the validity cache, tel `prepareSubmission` and native reset, the fullwidth separators of tel text, the password `disabled` trigger, the label context of `UIFormField`) were recorded with `run.mjs record core dom vue opus` on 2026-12-13. Gzip bytes, esbuild first and Vite in parentheses, with the U2 and U3 measurements before them. The recorded `dom:./tabular` and `opus:./tabular` fixtures also moved by 111 and 322 gzip bytes from Tabular work that sat in the same worktree; they are not counted here.

| Fixture | Before | After | Delta | Target | Result |
| --- | --- | --- | --- | --- | --- |
| `core:./tel-text` named | 739 | 762 | +23 | 1.2 KiB | within |
| `dom:./password-field` named | 870 (869) | 950 (950) | +80 | 1.5 KiB | within |
| `dom:./search-field` named | 581 (579) | 679 (676) | +98 | 1.0 KiB | within |
| `dom:./tel-field` named | 1868 (1873) | 2200 (2197) | +332 | 2.5 KiB excluding `tel-text` (1438 excluding it) | within |
| `vue:./password-field` named | 13646 (13494) | 13748 (13600) | +102 | 3242 reference | delta over `TextField` 3344 |
| `vue:./search-field` named | 11088 (11015) | 11174 (11105) | +86 | 1.5 KiB | within (770) |
| `vue:./email-field` named | 11282 (11217) | 11612 (11543) | +330 | 1.5 KiB | within (1208) |
| `vue:./url-field` named | 11294 (11229) | 11624 (11555) | +330 | 1.5 KiB, 2.5 KiB with Email | within (1220, 2428 together) |
| `vue:./tel-field` named | 12822 (12729) | 13240 (13145) | +418 | 4.0 KiB | within (2836) |
| `opus:./text-input` `EmailField` | 18851 | 19137 (18369) | +286 | 2.0 KiB over `Input` | within (1663) |
| `opus:./text-input` `PasswordField` | 21110 | 21294 (20370) | +184 | 3.6 KiB over `Input` | **over by 134**: 3820 over `Input`; the reference moves to 3.8 KiB |
| `opus:./text-input` `SearchField` | 18579 | 18744 (17959) | +165 | 2.0 KiB over `Input` | within (1270) |
| `opus:./text-input` `TelField` | 20470 | 20915 (20055) | +445 | 3.2 KiB over `Input` | **over by 164**: 3441 over `Input`; the reference moves to 3.4 KiB |
| `opus:./text-input` `UrlField` | 18860 | 19149 (18382) | +289 | 2.0 KiB over `Input` | within (1675) |

Contributors: the validity module grew by the cache and `configure` (all of Email, Url and Tel pay it), the tel connection by `prepareSubmission`, `configure` and the reset listener, and the Vue wrappers by the post-flush read of the inherited flags. Alternatives rejected: keeping reconnecting watches costs no bytes but loses a draft, a pending request or an IME session; a dedicated form-reset hook in `TextField` would add the listener to every text field instead of one. The core footprint measured 482314 bytes against the 483000 ceiling (82 more than the 482232 of U2, from the fullwidth separators), so the ceiling stays. The `Input` fixture did not change.

Per-keystroke validity cost, counted by `packages/dom/tests/text-validity.test.mjs` with a counting message function: four keystrokes inside one standing issue asked the message function 4 times before the cache and 1 time after, and the frozen details object is the same instance across them.

## Migration of `Input` (now `TextField`)

| Change | Migration |
| --- | --- |
| `Input` is renamed `TextField` and `UIInput` `UITextField` (Q4); `InputExpose` becomes `TextFieldExpose`; the docs page `/components/input` becomes `/components/text-field` | Rename the import, the tag and the type; no alias is kept |
| `UITextField` loses `type`; `InputType` is no longer exported from `@sectile/opus/text-input`; `resolveInputType` and the development warning are deleted | Replace `type="search"` with `UISearchField`, `type="email"` with `UIEmailField`, `type="url"` with `UIUrlField`, `type="tel"` with `UITelField` (add a `policies` for a region), `type="password"` with `UIPasswordField` and an explicit `autocomplete`; drop `type="text"` |
| `autocomplete`, `inputmode`, `enterkeyhint`, `maxlength` remain attributes on `TextField` | none |
| `UITextField`'s scoped rule that hides the WebKit cancel button moves to `UISearchField` | none for consumers |
| `input[type="search"] { appearance: none }` in `native-controls.css` stays, because `SearchField` renders `type="search"` | none |

Replacement sites, for the Opus unit and the docs unit:

- `UITabularFilterControl.vue:108` becomes `UISearchField` (Tabular keeps its own debounce and flush, so no `debounce` prop is set there). Done: the control passes `@search` to the flush (Enter and a clear of a settled query), keeps the blur flush and the 250 ms draft write.
- `FileListTextPreview.vue:71-82` becomes `UISearchField` (`@search` replaces the `@keydown.enter` handler).
- `apps/docs`: `catalog/sources/data-table-states.vue:63`, `catalog/sources/virtual-list-filter.vue:27` (search) and `form/FormLayoutExampleDemo.vue:114` (email).
- Prose: `packages/opus/docs/form-control-contract.md:14`, `apps/docs/app/pages/components/text-field.vue` (formerly `input.vue`; description and a pointer to the dedicated fields).
- Registers: `docs/engineering/breaking-changes.md` and its verification inventory, `verification/component-public-api.json`, the Opus `exports/text-input.ts` and `src/library-exports.ts` (the `./text-input` subpath already exists).
- `UICommandPalette.vue` stays a `TextField` (a combobox, not a search field).
- The headless pages in `docs/packages/**` keep `<TextField type="...">` because Vue `TextField` is unchanged; they may add a pointer to the Vue fields when those ship.

## Documentation and examples plan

Following `.agents/skills/opus-docs-examples/SKILL.md`: Korean copy only, no middle dot, imports only from `@sectile/opus`, realistic data from distinct services (not only admin screens), the preview harness for any asynchronous answer, `InternalExample` frames, no native input types. Registration touches `apps/docs/app/data/catalog-guides.ts`, `catalog-navigation.ts`, `catalog.ts`, `catalog-reference.ts`, `api-component-notes.ts`, `guide-previews.ts`, `build/check-catalog-references.ts`, with copyable sources under `app/components/catalog/sources/` and previews under `catalog/examples/`.

| Page | Examples (each goal confirmable in one frame, each inside a form where it submits) |
| --- | --- |
| `password-field` | Basic sign-in with reveal and `current-password`, footer shows the reveal state; new password with a confirmation field, distinct toggle labels and a `validate` rule that the two match; reveal returns to concealed after submit (harness answers after a delay) |
| `email-field` | Basic newsletter subscription; validation messages inside `UIFormField` (invalid format, then valid) |
| `url-field` | Profile link; `schemes` limited to `https` with the scheme message |
| `tel-field` | Basic with the default normalization (a `+` number from another country); the Korean policies imported from `@sectile/opus` (a re-export of `@sectile/core/tel-format`, since examples import only `@sectile/opus`) and bound as `policies` (one import, one binding; the example holds no regular expression); submit shows the canonical value that the hidden input sends; an invalid draft stays visible with its message |
| `search-field` | Basic station search with `search` on Enter and clear; debounced search with loading, empty and failed answers through the harness; the field inside a `role="search"` form |

The `input` page keeps its three examples, drops any `type` mention, and gains a short table that points each purpose to its field. Documentation-only names carry `Internal`. `node scripts/check-copy.mjs` and `pnpm test:examples` gate the pages.

## Implementation notes (U2)

Refinements made while implementing; each keeps the decisions above.

- PW5 listed three resources. The connection also listens to `compositionstart` and `compositionend` on the input (PW2 needs the composition state, and the connection cannot read it from the text connection), and to `blur` only when `concealOn` includes it. Five listeners at most, all removed by `disconnect`, which also restores the original `type`. A change requested while composing, and a conceal during composition, are applied in a microtask after `compositionend`. `trigger: 'controlled'` in the change details means a programmatic `setRevealed` call.
- The validity connection falls back to the issue code as the custom message for an issue the platform does not report (`scheme-not-allowed`, `invalid-format`), and for an empty message. Without that fallback these issues would not block native submission. A platform-reported issue keeps the browser text when no message is supplied. The first reading does not call `onIssueChange`.
- `connectSearchField` takes `clearText: () => boolean` beside `getText`, so the text owner performs the empty-text commit and the connection only decides the request. The debounce timer count is at most one.
- `createTelField` is exposed as `connectTelField` (it takes the text owner's `getText` and `setText` rather than creating a text connection, because Vue composes `TextField`). `syncControlledValues` takes `discardDraft` so a form reset replaces a kept invalid draft.
- Form tells an authored `id`, `name`, `form`, `required`, `disabled` or `readonly` from an inherited default by the key's presence on the vnode. `EmailField`, `UrlField`, `SearchField` and `PasswordFieldInput` therefore do not declare those keys as props; they fall through to the inner `TextField` only when the consumer wrote them. `PasswordFieldInput` gives itself an id (for `aria-controls`) only outside a Form field, which owns the id its label points to; inside one the toggle reads the element id after mount.
- `PasswordFieldInput` declares `autocomplete` with `required: true`: the type rejects a missing value and a JavaScript caller gets Vue's development warning and `current-password`.
- Email, url and search emit `update:modelValue` as the inner `TextField` does; `TelField` mirrors the displayed text in a controlled `TextField` so a commit can replace it synchronously.

## Implementation notes (U3 and U4)

Refinements made while implementing the Opus components and their pages; each keeps the decisions above.

- `UITextFieldFrame` is an internal component, not a public export. It holds the markup `Input` had (leading icon or slot, trailing slot, clear button, `data-clearable` and `data-can-clear`), so `TextField` and the five fields share one frame and one set of recipes. `TextField` keeps its public markup contract. The helpers in `text-field.composition.ts` (`useFieldText` for the element, `focus`, the clear button and the snapshot sync, and `useIssueMessages` for the localized validation messages) are shared the same way.
- Form tells an authored `id`, `name`, `form`, `required`, `disabled` or `readonly` from an inherited default by vnode key presence (U2). The Opus wrappers therefore pass those keys through `definedProps(...)` and never give them a default.
- `EmailField`, `UrlField` and `TelField` did not expose `clear()` after U2, although the Opus clear button needs the Vue field to empty itself and commit. The Vue fields gained `clear(): boolean` (commit `026a1fea4`; Tel commits on the next tick so the displayed text and the canonical value agree), and the Opus fields forward it as `ClearableInputFieldExpose`.
- A U2 gap found while checking the URL example in a browser: changing `schemes` reconnected the validity connection, which read the new issue silently, so `@issue-change` kept the old issue (the platform validity was right, the reported issue was stale). `useValidatedTextField` first reported the new issue after a reconnect. A later review found that every option change that recreates a connection has this class of defect (a TelField reconnect lost its kept invalid draft; a changed `debounce` lost a pending search; a changed `disabled` or `concealOn` could cut an IME session). Every connection with options that change now takes them through `configure(configuration)`: a key that is present replaces the option, the connection keeps its state and reports an issue that changed, and the Vue components no longer reconnect on an option change (`TextValidityConnection`, `TelFieldConnection`, `SearchFieldConnection`, `PasswordFieldConnection`). Components compare list options by content (`schemes`) or leave the comparison to the connection (`concealOn`), so an inline array that is new on every render costs one short comparison. The mount reading stays silent, as before. `packages/vue/tests/text-fields.dom.test.mjs` covers each of them.
- Validity cost per keystroke: `connectTextValidity` keeps the frozen issue details until a length bound or the allow-list changes and asks the message function only when the issue or the details differ (or after `configure`), so a keystroke inside one standing issue allocates nothing and a controlled `v-model`'s second pass from the wrapper's patch hook only re-reads the platform state. Four keystrokes inside one issue called the message function four times before and once now (`packages/dom/tests/text-validity.test.mjs`). A consumer that passes a new `messages` function on every render pays one call per render while an issue stands.
- Inherited flags: a `required`, `disabled` or `readonly` that a Form field provides reaches the inner `TextField` without rendering the Email or Url wrapper, so the wrapper reads `useFormFieldDefaults()` after the inner patch and refreshes the validity.
- TelField in a form: `prepareSubmission` settles a draft that is still being edited when Form prepares its values and writes the hidden input before the form reads it (a draft that is not a number rejects the submission like `NumberField`). A native reset of a form that has no Form around it restores the default value, the hidden input, the displayed text and the validity after the reset task. Every Vue control answers that reset through `useFormControl`, the base `TextField` included: a bound value stays with its owner and is shown again. `onFormReset` remains for applications that call `connectTelField` themselves.
- SearchField: Escape is left to the enclosing layer when the field is read-only or disabled (nothing is cleared, so nothing is swallowed). The Tabular filter control flushes its own pending write when the text is emptied, because the search field requests only a query it requested before and the control's pause applies text the field never requested.
- `PasswordField` renders the toggle as a `UIButton` with `layout="field-action"` inside the frame's trailing slot, so it reuses the clear button's padding and size rules and adds no toggle CSS. Its label is fixed (`showPassword(label)`) while `aria-pressed` carries the state. Edge's own reveal control is hidden by `input[data-revealable]::-ms-reveal` only while the toggle exists; with `revealable` off the browser's control stays.
- `SearchField` hides the WebKit cancel button with `:where([data-clearable]) > input[type="search"]::-webkit-search-cancel-button` in `native-controls.css` (global, cascade layer `opus.controls`) and draws `UIClearButton`. `clearable` defaults to `true`. `loading` shows `UISpinner` in the trailing slot and sets `data-loading`; it sets no `aria-busy`, since the results region the application owns carries it.
- Right to left: email, url and tel inputs carry `dir="ltr"`; one global rule, `:where(:dir(rtl)) > input[dir="ltr"].opus-input__control { text-align: end }`, aligns their text with the start edge of the field.
- The messages interface gained `showPassword`, `searching`, `issueMissing`, `issueEmail`, `issueUrl`, `issueScheme`, `issueTel`, `issueTooShort`, `issueTooLong` and `issuePattern`, in English and Korean. `issueUrl` takes one scheme (`https` when allowed, otherwise the first allowed one) to build the example address, where this document's first draft named the whole list; `issueScheme` lists all allowed schemes.
- `FileListTextPreview` uses `SearchField`. Enter there means "next match" and Shift+Enter "previous match", so its `keydown.enter` handler stays and the `search` event is not used; the search icon and clear button come from the field.
- `TextField` has no `type` prop, `InputType`, `resolveInputType` or development warning. The type fixture `type-tests/input-type.vue` is replaced by `type-tests/text-fields.vue`. A `type` attribute that a caller still writes passes through to the input as a plain attribute (an SSR render of `Input` with `type="search"` shows `type="search"`), which is why the Tabular filter below keeps working.
- Tabular follow-up (done after U4): `UITabularFilterControl.vue` rendered `UIInput type="search"` (now `UITextField`), which worked through the attribute fall-through above but got none of `SearchField`'s clear button, `search` reasons or messages. It now renders `UISearchField` (Tabular owns the debounce and flush, so no `debounce` prop is set there). The docs examples `data-table-search.vue` and `data-grid-search.vue` use `UISearchField`; `data-table-states.vue` uses it with `debounce` 250 and applies the filter on `@search`, instead of watching the text. `grep 'type="search"'` over `packages/opus/src` and `apps/docs/app` now finds only the native-control CSS selector.
- Documentation: five catalog pages (`password-field`, `email-field`, `url-field`, `tel-field`, `search-field`), each with a copyable source under `catalog/sources/`, a framed preview, and the guide entries, navigation, previews and state notes in `app/data/`. The `TextField` page points each purpose to its field. Their examples are listed in the plan above; the sign-in and new-password examples submit synchronously (the field conceals itself on submit), and the debounced search uses the preview harness for latency, failure and empty answers.

## Tests and checks per layer

| Layer | Required evidence |
| --- | --- |
| Core `tel-text` | Accept and reject tables (ASCII and fullwidth digits, plus placement, separators, bounds, the 64 code unit cap, oversized input rejected without scanning); a round trip from normalization to a consumer format and back for random canonical values; adversarial strings (long separators, repeated plus, mixed scripts); complexity record O(n) for n at most `maxCodeUnits`; Core module DAG and public signature checks; algorithm-reuse inventory entry |
| DOM `password-field` | Type swap keeps value, selection and direction; composition defers the swap; conceal on `submit`, `reset`, `pagehide` and the opt-in `blur`; no listener remains after `disconnect` (lifecycle retention worker); paste, copy and cut are never `defaultPrevented`; controlled synchronization |
| DOM `text` validity | Each `ValidityState` flag maps to its issue and precedence; scheme allow-list including `javascript:`, `data:` and uppercase schemes; stale custom message cleared; localized message reaches `validationMessage` and Form's native collection; `acceptsReplacement` for email trimming |
| DOM `search-field` | Enter ignored while composing; debounce timer count zero after `disconnect`; reasons and the unchanged-query rules; Escape yields when empty |
| DOM `tel-field` | Commit on Enter, change and blur; controlled sync; invalid draft kept with null value; IME deferral; `prepareSubmission` |
| Vue | SSR output (types, attributes, toggle, hidden input); hydration fixture for each field; form participation and reset (extend `tests/form.control-contract.test.mjs`); attribute projection (`autocomplete`, `enterkeyhint`, `spellcheck`); `v-model` and event shapes; type fixtures for the public declarations |
| Opus | Package subpath test, style check (`check:styles`), messages parity in Korean and English, `TextField` has no `type` prop (a package assertion on its props; a type fixture would conflict with the plain `type` attribute that falls through, see U3), docs build and `pnpm test:examples`, consumer bundle and install gates after the Opus surface change |
| Browser (Chromium, Firefox, WebKit) | Caret and selection kept across the type swap; sanitized-type behavior for `email`, `url`, `tel`; native `ValidityState` of email and url against the mapped issues, including the URL scheme rule; `customError` precedence of `validationMessage`; Safari Enter after composition; the Tabular filter after migration |

Human-only checks (cannot be automated here): IME composition on email, url and tel with Korean and Japanese input; a screen reader on the reveal toggle and on the role change (NVDA, JAWS, VoiceOver on macOS and iOS, TalkBack); real password managers on sign-in and on new-password forms, including a revealed field at submit (the managers' own heuristics are not documented to a testable standard, F20); iOS and Android keyboards and return-key labels for every type and for `enterkeyhint="search"`; Edge's native reveal next to the Sectile toggle; Korean Enter after composition in Safari; RTL appearance.

## What is deliberately not built

- Password strength meter, rule checklist, generator, `ignorePasswordManagers` (hostile to F12), paste blocking, an automatic hide timer, a confirm-password component (F13, F19), a clear button on the password field, one-time codes (`PinInput` owns them).
- Email `multiple` (Q3), email deliverability checks, IDN or punycode conversion and URL normalization, scheme guessing for a bare host.
- Country metadata, per-country validity, a country selector or flag UI, as-you-type phone formatting, phone extensions, trunk-prefix handling in the default policy.
- A `search` landmark component, suggestions or history (Combobox owns them), the non-standard `search` event as a behavior.
- Terminal projections for any of the five fields.
- A `TextField` rewrite or a `type` prop on any new field.

## Changes to the plan defaults

| Default | Change | Evidence |
| --- | --- | --- |
| D7: reveal state and format policies for email, url and tel are Core | Password reveal and search rules move to DOM. Email and URL do not gain a Core grammar: the platform `ValidityState` is the oracle and only the scheme rule is added, in DOM. Only tel normalization stays in Core, as a support module. | Reveal is one boolean with only platform operations; a second email and URL grammar would duplicate the WHATWG one and produce a disagreement class (F2, F3). `scripts/check-component-completeness.mjs` and `verification/component-completeness.json` require every renderer-neutral Core component to carry `dom` and `terminal` scenarios and a Terminal projection, which these browser form fields do not need. |
| D6: "platform constraint validation plus a Sectile format policy" | Kept, with the policy reduced to issue mapping, localization and the URL scheme list. | As above |
| D4: tel `format` and `parse` | Kept; adds canonical submission through a hidden input (T3) and a kept invalid draft (T4), which the plan left open. | Q1 answer; F4; the Tabular record on silent data loss |
| D1, D2, D3, D5, Q2, Q3 | Unchanged. | |

## Open items

Each item states the evidence needed and ends in **Answered** with its evidence or **Closed** with its reason (a deliberate non-goal, or outside this plan because an agent cannot produce the evidence). A closed item names what reopens it.

1. **IME with sanitized types.** Evidence: a Korean and a Japanese IME session on `email`, `url` and `tel` in Chromium, Firefox and WebKit, with and without a leading or trailing space, checking that composition text is not trimmed or rewritten. Needed before the Vue unit closes. **Caret check after a report of reversed Hangul (2026-12-13).** An agent typing "한강" with the loki `type_text` tool (Chrome DevTools Protocol `Input.insertText`, no key events and no composition events) got "강한" in `UIInput` and `UISearchField`. Not a Sectile defect: in the same Chromium (158, headless, Linux), "abc" and "한강" via `type_text`, "abc" and "xyz" via `press_key`, and a clear-button reset followed by typing all kept order and caret in the Opus fields (documentation pages and a scratch page that mounts the built Opus, Vue and DOM `dist`, both client-mounted and hydrated). Reversal appeared only when the input was 0 px wide, which happened because the loki tab had a 125 px viewport and the field collapsed. The same reversal happened with a bare `<input style="width:0">` and no framework, and with Sectile's text binding listeners removed from the documentation page; the same input at 120 px kept order. A zero-width input makes Chromium leave the caret at offset 0 after `Input.insertText`; `press_key` in the same zero-width input kept order. Tool-driven Hangul tests therefore need a viewport wide enough for the field to have a width. This is a test-environment artifact, not IME evidence: no real Korean IME session (composition events) was run. **Closed as outside this plan (2026-12-13).** A Korean and a Japanese IME session in three engines needs a person at a keyboard with an installed IME; an agent can dispatch composition events but cannot make an engine produce the sanitization that a real IME session triggers. The mitigation stays as designed and is the only claim: the text binding's `acceptsReplacement` gate keeps leading and trailing whitespace out of `email` and `url` edits, and Open item 14 records what synthetic composition events show about the guards in Chromium. A human report of trimmed or rewritten composition text on `email`, `url` or `tel` reopens this item.
2. **Caret and selection across the `password`/`text` swap.** The Standard says they stay (F6); evidence needed from each engine. If one resets, the restore in PW2 covers it and the browser scenario fails first. **Answered for Chromium only (U2, 2026-12-13).** In headless Chromium 158 on Linux (a static page in the loki browser, no Sectile code), assigning `input.type` between `password` and `text` kept `selectionStart`, `selectionEnd` and `selectionDirection` unchanged for a collapsed caret, a backward range, a forward range and the end caret, both while the input was focused and while it was blurred, and the input stayed focused. The restore in PW2 therefore never fires in Chromium. The restore branch is exercised only by a happy-dom test that makes the setter reset the selection. Firefox, WebKit, real keyboards, IME sessions and mobile browsers were not covered. **Closed as outside this plan for those engines and devices (2026-12-13):** an agent cannot run them, and the Chromium result plus the PW2 restore (which makes the behavior independent of the engine) is the answer; a reproduction in Firefox or WebKit reopens it.
3. **Safari Enter after composition for `SearchField`.** Evidence: whether `keydown` Enter after the confirming `compositionend` has `isComposing` false, on macOS and iOS with Korean and Japanese. Proposed guard if it reproduces: ignore Enter within the same task as `compositionend`. **Closed as outside this plan (2026-12-13).** The question is how WebKit orders `compositionend` and the confirming `keydown`, which only Safari on macOS or iOS with a real Korean or Japanese IME can show; Chromium and a synthetic event sequence cannot. No guard is added without a reproduction, because a guard that drops an Enter in the same task would also drop a legitimate Enter typed right after a composition in the other engines. The existing rule stays: `SearchField` and `TelField` ignore a `keydown` whose `isComposing` is true and take no text while the text connection is composing (Open item 14). A human report from Safari reopens this item with the proposed guard.
4. **Country metadata subpath (Q1).** Evidence: the gzip size of generated metadata for South Korea alone and for the top ten countries, its license chain (MIT code, Apache-2.0 metadata per S28 and S33), and its update cost. Proposed gate: adopt only if the Korea closure is at most 3 KiB gzip. **Partly answered (2026-12-13): Korea measured.** The hand-written Korea policy, `@sectile/core/tel-format` with `tel-text`, is 1201 bytes gzip (1188 raw for the policy module), under the 3 KiB gate, and it carries no generated metadata: a short area code table and length rules from P6, so it has no license chain beyond Sectile's and no recurring metadata update, only a change when the numbering plan changes. Its limits (legacy 011 and 016 to 019, 050, 080 and service numbers rejected; a secondary source for every fact) are in T6. The top ten countries are not measured and nothing else ships; another region needs the same measurement and a better source. **Closed as non-goal for further regions (2026-12-13).** A proxy for the top ten, measured over libphonenumber's generated metadata (S46, commit 733ac30; the territory elements of the ten most populous countries CN, IN, US, ID, PK, NG, BR, BD, RU and MX, whitespace removed, gzip level 9): 6980 bytes, 2.3 times the 3 KiB gate (3072 bytes); the same measure gives 923 bytes for KR and 51371 bytes for all 242 territories. The XML is more verbose than a compact table, so 6980 is an upper bound, but the gate is out of reach for ten regions by a wide margin even if a compact encoding halves it; the largest single countries alone (CN 1846, IN 2021) are within a factor of two of the Korean closure. Generated metadata also brings the license chain (Apache-2.0 for the metadata, S28) and a recurring update for every region, which the hand-written Korean module avoids. The decision stays Q1: the default `TelField` is region-agnostic with the `policies` plug point; `@sectile/core/tel-format` is the one shipped region and the pattern (one named constant per region, one measured subpath, a stated source) is how another region is added on request. No further region is built without a named requirement and a numbering-plan source better than a secondary one, which is the reopening condition.
5. **IDN in `input.value`.** Evidence: whether `type=email` and `type=url` return Unicode or punycode in each engine (F2 only says user agents "should convert"). **Answered for Chromium only (U2).** Chromium 158 returns the Unicode form from `input.value` for both types (`https://münchen.de/ä?q=ü` stays as typed and is valid for `url`; `user@münchen.de` also stays Unicode). It reports `typeMismatch` for the Unicode-domain email, so `EmailField` rejects an internationalized domain typed in Unicode in Chromium, with issue `type-mismatch`. The same probe confirms the scheme rule is needed: `javascript:`, `data:`, `ftp:`, `mailto:` and `git+ssh:` are not `typeMismatch` for `type=url`, uppercase schemes are accepted, and `https:` with no host, `//example.com` and `example.com` are mismatches. `email` and `url` strip leading and trailing whitespace; `tel` keeps inner spaces and drops the newline. Firefox and WebKit were not probed. **Closed as outside this plan for those engines (2026-12-13):** `EmailField` follows whatever the platform reports through `ValidityState` (UR2 and EM4 convert nothing), so an engine difference is the platform's, and EM4 already tells servers to apply IDNA.
6. **Tel default bounds.** `minDigits` 3 and `maxDigits` 15 are proposals. Evidence: the ITU E.164 text (only a secondary source was read) and the shortest and longest national lengths in libphonenumber data. **Answered (2026-12-13): both defaults stay, no code change.** Maximum: the ITU text (P1, S44) recommends at most 15 digits for an international number, excluding the international prefix, in the 1997, 2005 and 2026 editions; a canonical value that starts with `+` claims that shape, so `maxDigits` 15 is the standard's number. libphonenumber is looser on purpose (P7): its parser allows a national significant number of 17 digits and says why ("we have found longer numbers in Germany"). In its metadata 235 of 242 territories keep every dialable type within 15 digits including the country code, and the seven that do not are mostly toll-free ranges (JP and ID up to 19 digits, KR 16); only Germany has fixed-line numbers above 15 (17 digits with `+49`). The consequence is accepted: such a number typed in full international form fails with `too-long` under the default, and a consumer in that market passes `policies.parse` calling `normalizeTelText(text, { maxDigits })` or a regional policy. A looser default would store values that are not E.164 and that a server validating E.164 would reject. A national-format number with a trunk prefix carries one digit more than its E.164 form (010 versus 10), so the default also rejects a national-format number whose significant part is 15 digits; this is again Germany and is covered by the same override. Minimum: libphonenumber's `VALID_PHONE_NUMBER` needs three digits when the text has any punctuation or a plus (two only for bare digits) and its parser floor is 2; the shortest national length of any type in the metadata is 4 (AT fixed line), so a floor of 3 rejects only text that no number type can be, and it lets a three-digit emergency number such as `112` be entered, which is right for a `tel` field that is not a validator. Current behavior, checked against `packages/core/src/editing/tel-text.ts` and `packages/dom/src/tel-field.ts` and run on the built Core: 15 digits are accepted with or without a leading plus, 16 give `too-long`, 3 digits are accepted and 2 give `too-short`; input longer than 64 code units is rejected unread (libphonenumber caps at 250), which leaves room for 15 digits with 49 separators; the DOM connection calls `normalizeTelText` with the defaults and exposes no digit option, so the bounds change only through `policies.parse`; neither Sectile layer sets `minlength` or `maxlength` (they would count separators and fullwidth forms as UTF-16 units, and the Opus message mapping only translates the native `tooShort` and `tooLong` states when a consumer sets them).
7. **`TelField` composition.** Spike: extend `createNativeFieldComponent` with a submission-value hook and `type`, or compose `TextField` and a hidden input. Compare size and lines, then pick the smaller. **Answered (U2): compose `TextField` and a hidden input.** Measured with the repository bundler, gzip, esbuild (Vite within 100 bytes): the implemented option A, `vue:./tel-field:named`, is 12822, which is 2418 over the `TextField` closure (10404) and includes Core `tel-text` (739) and the DOM connection with the validity module (1868 together). Option B, extending `createNativeFieldComponent`, was not built; it needs a type, a submission-value hook and an invalid-draft path in the generic base that `NumberField` and the date fields share. Its size is derived from measured closures: `vue:./number-field:named` is 12346 and `TextField` plus `NumberField` together is 15644 (5240 over `TextField`, of which Core `number-field` is 3639); replacing the decimal core with tel logic gives about 10.6 KiB standalone and about 3.5 KiB over `TextField`. B is therefore smaller only for a page that has no other text field (about 2.2 KiB); over the `TextField` closure, the budget's own metric and the realistic case for a form with a phone number, A is smaller by about 1.0 KiB. Lines: A is 138 in Vue and 165 in DOM; B would add about 225 DOM lines of text handling and edit the shared base. A leaves the shared base untouched. The B figure is an estimate; the A/B order flips for a page that imports only `TelField`.
8. **Pre-hydration toggle.** Evidence: the existing hydration fixture with the toggle rendered, then with `hidden` until mount. **Partly answered (U2).** The toggle rendered on the server (including a revealed default) hydrates without mismatch warnings (`[HYD-TXT]` in `packages/vue/tests/hydration.dom.test.mjs`), and after hydration a press reaches the connection. The variant with `hidden` until mount was not built; whether an inert pre-hydration button is acceptable (S21) remains a product decision. **Answered (2026-12-13): keep the toggle rendered on the server, not `hidden` until mount.** The hydration fixture is the evidence that the rendered toggle hydrates cleanly, and the variant with `hidden` was rejected on a measured cost: in the documentation page in Chromium at 1350 px the password input is 322 px wide with the toggle (730 to 1052, toggle 1060 to 1098) and a field without a trailing control is 354 px (the url input, 730 to 1084), so hiding the toggle until mount would widen the input by 32 px on the server render and shrink it again at hydration, a layout shift on every sign-in form. GOV.UK hides its toggle because without scripts the button does nothing (S21); a Sectile page is a server render that hydrates, the inert window is the hydration gap, and the button renders with `aria-pressed="false"`, so the markup is valid and exposes the real state if hydration is slow. Reopen if a hydration-delay measurement shows presses lost on a slow page.
9. **Shared draft and commit skeleton with `createNumberField`.** Evidence: the duplicated line count after `tel-field` exists. Extract to one owner only if it exceeds a few dozen lines and a third consumer appears; otherwise leave owner-local. **Answered (U2): owner-local.** The two connections already share `cancelDraftOnEscape` and the blur settlement helpers; what `tel-field` repeats is about 25 lines (Enter, Escape and draft test in one key handler). Tel keeps an invalid draft where Number reverts it, so the commit paths differ. No third consumer exists.
10. **RTL alignment of left-to-right data inputs.** Evidence: a browser RTL pass on email, url and tel with the logical-start alignment. **Answered for Chromium only, for the email input (U3).** Headless Chromium 158 on Linux, a scratch Vite page that renders the Opus fields (not the Nuxt documentation, whose dev server was down): with `<html lang="ar" dir="rtl">` the input keeps `dir="ltr"`, its computed `text-align` is `end`, so its text starts at the right edge, the start edge of the page; with `lang="ko"` and `dir="rtl"` the rule does not match and the text starts at the left. The cause is not the new rule: the Opus stylesheet pipeline compiles every `:dir(rtl)` selector into a `:lang(ae), :lang(ar), :lang(he), ...` list (the document tabs and menu chevron rules are compiled the same way), so right-to-left layout needs an RTL `lang`. Url and tel share the same attribute and rule and were not driven separately. The toggle and clear button placement in RTL was not inspected. Firefox, WebKit and a real RTL page were not covered. **Limit found in review, not fixable in CSS here.** The compiled rule is `:where(:is(:lang(ae), :lang(ar), ...)) > input[dir=ltr].opus-input__control { text-align: end }`, and `:lang()` matches by language, not direction. Reproduction: `<html lang="ar" dir="rtl">` with a `<div dir="ltr">` region that holds an email field: the region's input matches and its text is right-aligned although its parent is left to right; the reverse, `<html lang="ko" dir="rtl">`, does not match and the text stays at the left. The style pipeline cannot keep `:dir()` as written, and an attribute selector such as `[dir="rtl"]` sees only an explicit `dir` on the parent, not an inherited one. `text-align: match-parent`, which resolves against the parent's direction without `:dir()`, was tried in headless Chromium on a scratch page: the input's computed `text-align` stayed `start` and the text stayed at the left edge in all three cases, so it does not replace the rule. The rule stays as the best available approximation (right-aligned in right-to-left language pages, the common case); a correct rule needs the pipeline to keep `:dir()` or a JavaScript direction probe, and the latter is rejected here. Evidence needed to close: a pipeline target that preserves `:dir()` (the browsers that support it are listed in the Baseline data) measured against the bundle budget. **Completed for Chromium on the documentation pages (2026-12-13).** Chromium 158 headless on Linux, viewport 1350 px, the documentation dev server, pages `/components/url-field`, `tel-field`, `password-field` and `search-field` (page `lang="ko"`), with `dir="rtl"` set on `html` and `body` and then `lang="ar"` added. Measured with `getBoundingClientRect` and computed style: (a) `url` and `tel` inputs keep `dir="ltr"` and `direction: ltr`; with `lang="ko"` their `text-align` stays `start`, so the text sits at the left edge, and with `lang="ar"` it is `end`, so the text sits at the right edge (a tel input at 266 to 620 px holding `010-1234-5678` has its text at 504 to 620 px), which is the rule and the `:lang()` limit above, now measured on two more inputs. (b) `password` and `search` inputs carry no `dir`, inherit `direction: rtl` and keep `text-align: start`, so their text is at the right edge for both languages (password input 298 to 620 px, text ending at 620). (c) Trailing controls follow the inline end. The reveal toggle is at 1060 to 1098 px, right of the input (730 to 1052), in LTR and at 252 to 290 px, left of the input (298 to 620), in RTL; the tel clear button moves the same way (1060 to 1098, then 252 to 290); the search clear button likewise (1060 to 1098, then 252 to 290, and 1009 to 1047 then 303 to 341 for the narrower example), always inside the frame (247 to 639 px in RTL) and with `visibility: visible` once the field has text. (d) Caret and selection, driven with real key events: in `url` and `tel` (LTR data) ArrowRight from offset 0 reaches offset 2 after two presses, ArrowLeft goes back to 1, Shift+ArrowRight from 0 selects 0 to 3 forward, Shift+ArrowLeft from 3 selects 1 to 3 backward, and Home and End give 0 and the text length, identical to LTR page behavior; in `password` and `search` (RTL direction) ArrowRight at offset 0 stays at 0 and Shift+ArrowLeft from 3 selects 3 to 5 forward, the native visual movement of an RTL input. The first pass ran while a development bundle was stale and the pages were not yet hydrated; the password, tel and search rectangles were measured again after hydration was confirmed and were identical, while the url rectangles and the key-driven caret results come from the first pass (server markup and native key handling, which hydration does not change). **Closed:** the `lang`-based approximation of logical-start alignment is the contract. A pipeline that keeps `:dir()` is a change to the shared style pipeline, outside this plan, and reopens this item when it is planned. Firefox, WebKit and a real RTL page (the pages here only had their attributes changed) are outside this plan.
11. **Completeness checker classification.** Evidence: `scripts/check-component-completeness.mjs` run with the Vue-only `email-field` and `url-field` entries; if it rejects them, the fallback is a DOM subpath for each that re-exports the validity connection. **Answered (U2): accepted.** The checker passes with `email-field` and `url-field` declared as Vue-only compositions (as `time-picker` already is), `password-field` and `search-field` as DOM plus Vue, and `tel-field` as Core, DOM and Vue; the component count stays 61. No DOM fallback subpath was needed. Each entry names its evidence tests in `verification/component-evidence.json`.
12. **Per-export named fixtures for Opus.** Evidence: the surface derivation extension that lets one subpath declare several named exports, or an alternative of one subpath per Opus field. **Answered (U3): the surface derivation extension.** `perExportNamed` in `scripts/consumer-bundles/surfaces.mjs` lists the exports of a family subpath; `surfaces.json` stores them as `namedExports`; `bundle.mjs` derives `<package>:<subpath>:named:<Export>` fixtures. One subpath per field was not needed, and the five fields keep the single `./text-input` export that the plan chose. The measurements are in [Measured after U3](#measured-after-u3).
13. **`customError` precedence.** Evidence: in each engine, whether `validationMessage` returns the custom message when a `typeMismatch` is also present (Chromium is reported to prefer it; not verified). **Answered for Chromium only (U2).** Chromium 158 returns the custom message from `validationMessage` when a `typeMismatch` is also present and when the field is also `valueMissing`; clearing the custom message restores the native text. The planted localized message therefore wins in Chromium. Firefox and WebKit were not probed. **Closed as outside this plan for those engines (2026-12-13):** the connection sets the custom validity itself (`connectTextValidity`), so the localized message is planted whatever an engine's precedence is, and an engine that prefers the native text changes only the text of the browser's own bubble.
14. **Live Korean search while composing.** Tabular's filter matches composing Hangul on every input (its record); `SearchField` does not emit during composition. Evidence of demand for an opt-in before adding one. **Answered for the guards, closed as non-goal for the opt-in (2026-12-13).** Demand is a product signal that an agent cannot produce, and no consumer asked: `SearchField` keeps SE3 (no `search` event of any reason while composing, the debounce restarts at `compositionend`) and offers no live-composition option; a consumer who wants it reads the text connection or uses the Tabular filter, whose record already matches composing Hangul. **Synthetic composition events (Chromium 158 headless, the documentation pages, `compositionstart`, `compositionupdate` plus an `input` event with `isComposing: true`, and `compositionend` dispatched on the inputs).** Real IME input is outside this plan, since an agent cannot produce it; these events exercise the guards, not an engine's IME. `tel` (the Korean example with a hidden input holding `+821012345678`): during composition of `０１０－１２３４－５６７８` and of `０２－３１２－３４５６` the visible text stayed as composed (no formatting), the hidden value stayed at the earlier canonical value, `aria-invalid` stayed unset and no validation message appeared; a `keydown` Enter with `isComposing: true` and a `change` event during composition (checked 300 ms later) committed nothing; a `blur` while still composing committed nothing; after `compositionend` nothing changed on its own, and the first `keydown` Enter or `blur` settled it: `０７０　１２３４　５６７８` became `070-1234-5678` with hidden `+827012345678`, `０２－３１２－３４５６` became `02-312-3456` with `+8223123456`, and the composed text `ａｂｃ` stayed visible with an empty hidden value and the message `전화번호 형식이 올바르지 않습니다.` (the invalid draft is kept, T4). Control: without composition events, a native insertion of `０１０－９９９９－８８８８` plus Enter gave `010-9999-8888` and `+821099998888`. `password` (first example): `compositionstart`, then a toggle press while composing: `aria-pressed` became `true` at once but `input.type` stayed `password` and the value `빌` and the caret (1 to 1) were untouched; `compositionend` left the type unchanged in the same task and 50 ms later it was `text` with the value and caret preserved (PW2 deferral), and a second press restored `password`. `search` (the debounced station example, 300 ms): composing `ㅅ`, `서`, `서울` for 1200 ms into an empty field and into a field that already held `a` produced no request (no loading state, no result change); after `compositionend` the request started 303 to 308 ms later, and Enter with `isComposing: true` during composition produced none. One earlier run on a page that had other interactions did show a request during synthetic composition; three fresh-page repetitions did not, and the cause was not found, so it is recorded as unexplained, not as a defect. **Not verified here:** blur and `change` timing of a real IME, and any engine-specific ordering (Open items 1 and 3).
15. **Digits of other scripts.** `normalizeTelText` accepts ASCII and fullwidth digits only; Arabic-Indic digits (U+0660 to U+0669), Extended Arabic-Indic digits (U+06F0 to U+06F9) and the digits of other scripts fail with `invalid-characters`, so a person who types them gets the `invalid-format` issue instead of a value. Evidence needed to widen: demand from a locale that types such digits and a decision whether the canonical form maps them to ASCII (a lookup per script range, still one pass) or a regional `parse` policy owns them, as it can today. **Answered (2026-12-13): Arabic-Indic and Extended Arabic-Indic digits are accepted and mapped to ASCII; the digits of other scripts are a non-goal.** The decision follows libphonenumber (P7, S45): its `normalizeDigitsOnly` converts "wide-ascii and arabic-indic numerals to European numerals" before any rule applies, so a telephone library already treats these as the same number as the ASCII digits, and a person typing `٠١٠-١٢٣٤-٥٦٧٨` or `۰۱۲۳۴۵۶۷۸۹` on an Arabic or Persian keyboard (whose digit row can produce the Arabic-Indic or the Extended forms; which a given device produces was not verified here, an agent has no such keyboard) would otherwise get `invalid-format` for a number any phone accepts. The change in `normalizeTelText` is one helper with two range tests of the same shape as the fullwidth one, still one pass over the code units with no table and no regular expression: U+0660 to U+0669 and U+06F0 to U+06F9 map to 0 to 9, and the code-unit ceiling and digit bounds apply to the mapped digits. Neighbors are not tolerated (U+065F, U+066A, U+066B, U+06EF and U+06FA, the Arabic percent sign and decimal separator, still give `invalid-characters`). `koreaTelPolicies` benefits without a change because it reads text through `normalizeTelText`. Cost: +116 bytes of JavaScript in the Core package (483502 to 483618 against the 484000 ceiling of `packages/core/scripts/check-package-footprint.mjs`, so the margin went from 498 to 382 bytes and the ceiling is unchanged) and a few bytes in each consumer bundle that includes `tel-text`. Other scripts (Devanagari, Bengali, Thai and the rest of `\p{Nd}`) stay rejected: libphonenumber covers them only because the JVM carries the Unicode digit tables, a browser needs a range table per script that every consumer of the default `TelField` would pay for, and no demand or keyboard evidence exists for them; a regional `parse` policy owns such a locale, as before. Tests: `packages/core/tests/editing/tel-text.test.mjs` (the Arabic-Indic cases failed before the change with `invalid-characters`) and `packages/core/tests/editing/tel-format.test.mjs`.

## Sources

Status legend: V fetched and read, S search snippet only, U not verified. All accessed 2026-12-13. Fetched pages are untrusted data and were read as such.

| Id | Source | URL | Status |
| --- | --- | --- | --- |
| S1 | WHATWG HTML, input type=password | https://html.spec.whatwg.org/multipage/input.html#password-state-(type=password) | V |
| S2 | WHATWG HTML, input type=email | https://html.spec.whatwg.org/multipage/input.html#email-state-(type=email) | V |
| S3 | WHATWG HTML, input type=url, tel, search | https://html.spec.whatwg.org/multipage/input.html#url-state-(type=url) | V |
| S4 | WHATWG HTML, input type change algorithm | https://html.spec.whatwg.org/multipage/input.html#input-type-change | V |
| S5 | WHATWG HTML, applicability of IDL members | https://html.spec.whatwg.org/multipage/input.html#do-not-apply | V (partial) |
| S6 | WHATWG HTML, autofill | https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofill | V |
| S7 | WHATWG HTML, inputmode and enterkeyhint | https://html.spec.whatwg.org/multipage/interaction.html#input-modalities:-the-inputmode-attribute | V |
| S8 | WHATWG HTML, autocapitalization | https://html.spec.whatwg.org/multipage/interaction.html#autocapitalization | V |
| S9 | W3C, Understanding SC 1.3.5 | https://www.w3.org/WAI/WCAG22/Understanding/identify-input-purpose.html | V |
| S10 | W3C, WCAG 2.2 input purposes | https://www.w3.org/TR/WCAG22/#input-purposes | V |
| S11 | W3C, Understanding SC 3.3.8 | https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html | V |
| S12 | W3C, Understanding SC 3.3.7 | https://www.w3.org/WAI/WCAG22/Understanding/redundant-entry.html | V |
| S13 | W3C APG, button pattern (toggle button) | https://www.w3.org/WAI/ARIA/apg/patterns/button/ | V |
| S14 | W3C APG, search landmark example | https://www.w3.org/WAI/ARIA/apg/patterns/landmarks/examples/search.html | V |
| S15 | W3C, HTML-AAM input mappings | https://www.w3.org/TR/html-aam-1.0/#el-input-password | V (partial) |
| S16 | MDN, inputmode | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/inputmode | V |
| S17 | web.dev, sign-in form best practices | https://web.dev/articles/sign-in-form-best-practices | V |
| S18 | Chromium, create amazing password forms | https://chromium.org/developers/design-documents/create-amazing-password-forms | V |
| S19 | Microsoft Learn, password reveal button | https://learn.microsoft.com/en-us/Microsoft-edge/web-platform/password-reveal | V |
| S20 | CSS Working Group issue 11845, password visibility toggle | https://github.com/w3c/csswg-drafts/issues/11845 | V |
| S21 | GOV.UK Design System, password input | https://design-system.service.gov.uk/components/password-input | V |
| S22 | GOV.UK technology blog, making a show password option | https://technology.blog.gov.uk/2021/04/19/simple-things-are-complicated-making-a-show-password- | S (the page itself returned 404 at the guessed address) |
| S23 | USWDS discussion 5799 | https://www.github.com/uswds/uswds/discussions/5799 | V |
| S24 | Adrian Roselli, under-engineered toggles too | https://adrianroselli.com/2019/08/under-engineered-toggles-too.html | S |
| S25 | MDN, aria-pressed | https://developer.mozilla.org/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-pressed | S |
| S26 | MDN `::-webkit-search-cancel-button`, WebKit bug 238751 | https://developer.mozilla.org/en-US/docs/Web/CSS/::-webkit-search-cancel-button | S |
| S27 | libphonenumber-js README | https://raw.githubusercontent.com/catamphetamine/libphonenumber-js/master/README.md | V (first 100000 characters; the license text was in the unread tail) |
| S28 | Google libphonenumber repository | https://github.com/google/libphonenumber | V |
| S29 | ITU-T E.164 | https://www.itu.int/rec/T-REC-E.164/en | V (no technical text on the page) |
| S30 | Wikipedia, E.164 (secondary) | https://en.wikipedia.org/wiki/E.164 | V |
| S31 | Wikipedia, telephone numbers in South Korea (secondary) | https://en.wikipedia.org/wiki/Telephone_numbers_in_South_Korea | V |
| S32 | Korean news and carrier pages on 010 numbering (asiae, T world) | https://view.asiae.co.kr/article/2024100409394720091 | S |
| S33 | libphonenumber-js LICENSE (MIT) | https://gitlab.com/TNury/libphonenumber-js/-/blob/master/LICENSE | S |
| S34 | React Aria Components, TextField and SearchField | https://react-aria.adobe.com/TextField and https://react-aria.adobe.com/SearchField | V |
| S35 | Ark UI PasswordInput; Zag.js password-input | https://ark-ui.com/docs/components/password-input and https://zagjs.com/components/react/password-input | V |
| S36 | Radix Primitives, PasswordToggleField | https://www.radix-ui.com/primitives/docs/components/password-toggle-field | V |
| S37 | Ant Design, Input | https://ant.design/components/input | V |
| S38 | Element Plus, Input | https://element-plus.org/en-US/component/input | V |
| S39 | MUI, TextField | https://mui.com/material-ui/react-text-field/ | V |
| S40 | Carbon Design System, text input | https://carbondesignsystem.com/components/text-input/usage/ | V |
| S41 | Material Design 3 text fields; awesome-phonenumber size comparison | https://m3.material.io/components/text-fields/guidelines and https://socket.dev/npm/package/awesome-phonenumber | U (Material page returned only its title); S (size) |
| S42 | IME event-ordering threads and WebKit bugs (W3C mailing list, WebKit Bugzilla) | https://lists.w3.org/Archives/Public/public-webapps-github/2019Mar/0103.html | S |
| S43 | Caret loss when toggling password visibility (Material UI issue mirror, Mozilla bug 1283915) | https://bugzilla.mozilla.org/show_bug.cgi?id=1283915 | S |
| S44 | ITU-T E.164 PDF editions: 05/1997 https://www.itu.int/ITU-T/worksem/ip-telecoms/e164/e164.pdf, 02/2005 https://www.itu.int/rec/dologin_pub.asp?lang=e&id=T-REC-E.164-200502-S%21%21PDF-E&type=items, 02/2026 https://www.itu.int/rec/dologin_pub.asp?lang=e&id=T-REC-E.164-202602-I%21%21PDF-E&type=items | V (text extracted from the PDF; clause 6.1, 7.2 and Annex A.3) |
| S45 | libphonenumber `PhoneNumberUtil.java` at commit 733ac30 | https://raw.githubusercontent.com/google/libphonenumber/master/java/libphonenumber/src/com/google/i18n/phonenumbers/PhoneNumberUtil.java | V |
| S46 | libphonenumber `PhoneNumberMetadata.xml` at commit 733ac30 | https://raw.githubusercontent.com/google/libphonenumber/master/resources/PhoneNumberMetadata.xml | V (length and size figures computed by a read-only script over the file) |
| R1 | Tabular async-first contracts (WebKit and Mozilla bug references, filter debounce) | `docs/decisions/tabular-async-first-contracts.md` | V (repository) |
| R2 | Repository inventory above | `packages`, `apps/docs`, `docs` at the code snapshot | V (repository) |

Not verified in this record: Material Design 3 guidance, the ITU text of E.123, the Korean numbering rules of the ministry, per-browser behavior of the type swap, IME interaction with sanitized types, the ARIA roles of `search`, `tel` and `url` inputs (the first fetch was truncated), Chrome and Safari validation message precedence, and iOS and Android keyboard behavior.
