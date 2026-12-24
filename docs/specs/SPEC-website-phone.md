# SPEC: the kabiye website works on a phone and leads somewhere

Website only (`website/`). No change to the app, the admin or the database.
Base: `integration/round-2` (`62c69bf`). Closes audit rows K-G1.1, K-G2.5, K-G2.6, K-G2.7, K-G4.17 and K-G4.18 of 22 Dec 2026. Each fault was read again in the code of the base on 24 Dec: all six are still there.

## Files

- `website/src/pages/Home.tsx`: header, pad, sizes, contact, copy in both languages.
- `website/src/components/`: new kebab-case files `mobile-menu.tsx` and `contact-email.tsx`.
- `website/src/kabiye-letters.css` (new), imported in `website/src/main.tsx` next to the fontsource files. Read the note there: a font URL inside `index.css` is not rewritten and gives a 404.
- `website/src/index.css`: the font lists.
- `website/scripts/check-phone.mjs` (new) with a `check:phone` package script, and `playwright-core` as a development dependency of `website/`. Pick a published version whose Chromium build is already in `~/Library/Caches/ms-playwright`. Do not download a browser.

## Faults and fixes

1. **No menu below 768 px.** Add a menu button to the header, shown only below `md`. It opens a panel under the header with Alphabet, Lessons, Contribute and "The app".
   - The button has a translated name, `aria-expanded` and `aria-controls`, and is at least 44 px high. Each link is too.
   - The panel closes on Escape, on a choice, on a press outside, and when the window becomes 768 px wide or more.
   - Escape and a press outside give the focus back to the button, except when the press lands on another control: that control keeps the focus. A choice follows its link, and the section title is not hidden under the sticky header.
   - The panel scrolls inside itself when the screen is too low for it.
   - Copy the behaviour from `admin/src/components/header.tsx` where it fits. It is a plain disclosure, not a `role="menu"`.
2. **Tapping a letter shows nothing on a phone.** Below 768 px, while the pad holds text, the pad stays at the bottom of the screen as long as the alphabet section is in view. `position: sticky; bottom: 0` on the existing pad does this with no jump in the layout and no second copy of the pad.
   - Its ground is opaque. It is compact, and long text scrolls inside it, showing its end, so it never covers the letters.
   - A letter that gets the keyboard focus is not hidden under the pad or the header (`scroll-margin`).
   - An empty pad goes back to its normal place. At 768 px and up nothing changes.
3. **Most of the text ignores the browser's text size.** Every text size is in `rem`, including the minimum and maximum of each `clamp()`. At the default size, each element keeps its exact computed size.
   - At a default text size of 200 %, body text doubles and nothing scrolls sideways at 375, 768 or 1280 px in either language. No text is cut or overlaps.
   - A display heading may stop growing at the width of its column, so that its longest word fits. It is never smaller than at the default size. Side padding may stay in `px`. The logo may shrink to its place in the header.
   - Tailwind breakpoints are in `rem`: at 200 % a 1280 px window gets the phone layout. This is wanted.
4. **Kabiyè letters are drawn in the system font** in two places, and ŋ and ñ in Bricolage. Declare a font family that holds only Ɖɖ Ɛɛ Ɣɣ Ɩɩ Ŋŋ Ɔɔ Ʋʋ Ññ by `unicode-range`, from the Andika files that are already installed (400 and 700, `latin` for Ñ ñ, `latin-ext` for the others). Put it first in `--font-sans` and in the `body` rule. No letter is wrapped by hand. All other characters keep Bricolage.
> **Changed on 24 Dec 2026, by the owner:** no domain is bought, so the address belongs to nobody. Points 5 and 6 below no longer hold where they name an address. Every contact link goes to the project on GitHub, on the website and for "Report a mistake" in the app, and no address or Copy button is shown. The pad keeps its Copy.

5. **The page's only actions are `mailto:` links.** Beside each of the three (hero, Contribute, footer), show the address as selectable text with a Copy button that says "Copied" / "Copié" for a moment.
   - The result is announced to a screen reader. When the clipboard is refused, the page says so, as the pad does today (`padCopyFailed`). Use the same clipboard logic for the pad and the address, not two copies of it.
   - The address stands in one constant.
   - Contrast on the laterite and ink grounds is at least 4.5:1.
6. **"Tell us from inside the app"** while the app is not out. The "Everyone" card says instead to write to the address or to open an issue on GitHub, in both languages, with both as links. Issues: `https://github.com/kabiye-lang/kabiye-en-poche/issues`.

Colours, radii and "no shadows" follow `mobile/DESIGN.md`. Add no Kabiyè word.

## Done means

- `check:phone` runs in Chromium at 375, 768 and 1280 px, in French and English. It fails on the base for each of 1, 2, 3, 5 and 6, and passes on the branch. For 4 it reads the fonts really used (CDP `CSS.getPlatformFontsForNode`), and that check fails on the base too. For 3 it sets the browser's default text size to 32 px (CDP `Page.setFontSizes`), not a CSS size on `html`. It takes the address of a running server as its argument and finishes in about a minute.
- The two checks the visitor would see: on a 375 px phone, the menu leads to each section, and the letter that was tapped is on the screen.
- A comparison of the computed font size of every text element at the default size, base against branch, at the three widths and in both languages: no difference, except in elements this spec adds or rewrites. This is run once and is not committed.
- Screenshots at 375 px in both languages, looked at by the session itself.
- `pnpm check-types` and `pnpm build` of `website/` pass, and `pnpm check-duplicates` at the root. `website/` has no unit tests. Lint cannot run on the base: `typescript-eslint` does not support TypeScript 7.

## Out of scope

The licence and the words "open source", and the two English screenshots on the French page: with the owner. All other rows of the audit: tone marks, buttons, spacing, the letter list.
