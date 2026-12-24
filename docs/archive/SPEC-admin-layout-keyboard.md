# SPEC: admin-layout-keyboard

Repo: kabiye-en-poche. Closes B3, R1, R2, R3 and R6 (`K-B7.md` row 2, `K-G2` 1 and 2, `K-G3` 1, `K-G4` 3). R2 also closes `K-G4` 14 for the width of the audio address.

## The faults and the changes

### R1. No menu on a phone: `admin/src/components/header.tsx`

The row is 802 px wide in a fixed bar. At 375 px "CMS Pages" and all after it, "Log out" too, cannot be reached.

- From 1024 px (`lg:`) the bar stays as it is. 768 px is too narrow for it.
- Below that: the name "Kabiyè Admin" and a `Menu` button at the right, 44 px high, with `aria-expanded` and `aria-controls`.
- The button opens a panel under the bar with the seven links, one per line, 44 px high, and `UserNav`. The panel scrolls when it is taller than the screen.
- The panel closes on a click on a link, on Escape (the focus goes back to the button), and on a second click.
- No new dependency. `navItems` stays the only list of links. Closed links are not in the page, so Tab does not meet them.
- `UserNav` shows once at each width. One media query (`64rem`, the same as `lg:`) in the code chooses the bar or the button, because CSS alone would leave both in the page. The panel also closes on any other navigation, and when the window becomes 1024 px wide.
- Its "Log out" asks about unsaved work (`admin-unsaved-work`): do not write a second logout.

### R2. Examples too narrow: `lesson-content-create.tsx:53`, `lesson-content-edit.tsx:62`

`<SimpleFormIterator inline>` puts eight fields on one line, 63 px each at 768 px.

- Move the shared `ArrayInput` to a new `admin/src/resources/lesson-contents/examples-input.tsx`, with the label and the default value as props, and use it on both pages.
- Remove `inline`. Give the item a grid: `sx={{ '& .RaSimpleFormIterator-form': { display: 'grid', gap: 1, gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))' } }}`. The builder checks the class name in the installed version (5.15.7).
- The audio field takes the full row: `AudioUrlInput` accepts a `className`, here `col-span-full` (`grid-column: 1 / -1`). A wrapper around the field would take it out of the default values of a new example.

### R3. Focus cannot be seen: the theme in `admin/src/App.tsx:29`

The black and white theme turns the ripple off, which is Material UI's only focus mark.

- `components.MuiButtonBase.styleOverrides.root`: `'&.Mui-focusVisible': { outline: '2px solid #0a0a0a', outlineOffset: '2px' }`.
- `MuiTab`: the same with `outlineOffset: '-2px'`, because the tab bar cuts what is outside. `MuiMenuItem`: the same, because an open menu cuts it at the left and the right.
- `MuiTablePagination.styleOverrides.select`: the same outline on `:focus-visible`. React-admin does not show this control at 375 and 768 px.
- It shows for the keyboard only, not on a mouse click.

### R6. List rows open by mouse only

Add `<EditButton />` as the last column of the lists of units, lessons, lesson-contents, lesson-activities, alphabet-letters, categories, topics and cms-pages. `audio-list.tsx:121` is the pattern. `rowClick="edit"` stays.

### B3. Tone marks beside the letter

The admin has no Kabiyè font. The fallback font draws the mark next to `ɛ ɔ ɩ ʋ`.

- Copy `Andika_400Regular.ttf` (647 KB) and `Andika_700Bold.ttf` (658 KB) of `@expo-google-fonts/andika` 0.4.1 into `admin/src/assets/fonts/`, with the font's licence file (SIL Open Font License). The mobile app installs this package already, in the root `node_modules/.pnpm`. No install and no lockfile change.
- Two `@font-face` rules in `admin/src/index.css`, `font-display: swap`.
- `--font-sans: Andika, Geist, sans-serif` in the `@theme` block, the same family on `body`, and `typography.fontFamily` in the theme of `App.tsx`.
- The Markdown editor sets its own fonts. Give `.w-md-editor-text-input`, `.w-md-editor-text-pre`, `.w-md-editor-text-pre > code` and `.wmde-markdown` the same family. The input and the layer under it must have one font, or the caret drifts.
- Do not use `@fontsource/andika`. It splits the letters and the marks into two files, and Chromium then draws the marks in the wrong place.

Tested on 23 Dec 2026 in Chromium with the complete file: `kéɖè kábɩ̀yɛ́ ɛ́gɔ̀m ñɩ́ɣʋ̀ Ɛ́gɔ̀m` are right.

The whole admin then uses Andika. The owner said yes on 23 Dec 2026.

## Who can read what

No table, column, policy, view or function changes. The font files are public, as the font is.

## Done means

The repo has no tests for layout, so three of the five are checked in a real browser.

1. Regression tests, each failing on today's code, in a new `admin/src/components/header.test.tsx`:
   - R1: a "Menu" button exists with `aria-expanded="false"`. A click shows "Topics" and "Log out", Escape hides them.
   - R6: the units list has a link to `/units/<id>`.
2. By hand in Playwright's Chromium, with screenshots at 375, 768, 1024 and 1440 px: R1 (each link and "Log out" can be reached, and nothing scrolls sideways because of the header), R2 (no example field under 240 px), R3 (Save, Delete, tabs, row Edit and both buttons of the delete question show the outline when reached with Tab, and not after a mouse click).
3. By hand in Chromium and WebKit: `kábɩ̀yɛ́` is right in a list, in a text field, in the Markdown field and in its preview. The caret in the Markdown field stands at the end of the text after 40 typed letters.
4. `pnpm --filter admin test`, `check-types` and `build` pass.

## Found during the build, not changed

- Tab does not leave the Markdown field of the section pages: it types spaces, and Shift+Tab does the same. So Save cannot be reached with the keyboard from the fields above it. The editor has a `defaultTabEnable` option for this.
- At 375 px some list tables are wider than the screen, and the new Edit column makes them 23 to 66 px wider.
