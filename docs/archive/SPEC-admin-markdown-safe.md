# SPEC: admin-markdown-safe

Repo: kabiye-en-poche. Closes B2 and R5 (`K-B6.md` row 13, `K-G4` 2).

## The faults

- **B2.** `admin/src/components/inputs/markdown-input.tsx:3` imports the default build of `@uiw/react-md-editor`. Its preview runs `rehype-raw`, so HTML in the Markdown becomes real HTML. A script in a lesson text runs in the browser of the admin who opens the page, and can read the session. Tested on 23 Dec 2026: `<svg><script>…</script></svg>` and `<iframe srcdoc="<script>…">` both ran.
- **R5.** Tab in the editor inserts an indent. A keyboard user cannot leave the field.

## What changes

One file, `admin/src/components/inputs/markdown-input.tsx`:

1. Import `MDEditor` from `@uiw/react-md-editor/nohighlight`. This build of the same package, already installed (4.2.0), does not load `rehype-raw`: `src/index.nohighlight.tsx` uses `@uiw/react-markdown-preview/nohighlight`, whose plugin list is in `src/nohighlight.tsx`. The package stays in the lockfile, because the default build uses it. HTML shows as text in the preview. The regression test below catches a later version that changes this. The package exports its types.
2. Add the prop `defaultTabEnable`. Tab and Shift+Tab then move the focus.
3. Drop the `rehype-attr` plugin of the preview. It turns a comment such as `<!--rehype:style=color:red-->` into attributes, so a text could still restyle the page around it. The package adds it as `[rehypeAttrs, { properties: 'attr' }]`, and `rehype-attr` is not a dependency of the admin, so find it by its options:

```tsx
previewOptions={{
  remarkPlugins: [remarkBreaks],
  pluginsFilter: (type, plugins) =>
    type === 'rehype'
      ? plugins.filter((p) => !(Array.isArray(p) && (p[1] as { properties?: string })?.properties === 'attr'))
      : plugins,
}}
```

Tested in Chromium on a copy with the three changes: headings, bold, links, lists, tables, code and line breaks look the same. The two scripts do not run, and the `rehype:` comment shows as text. Tab goes to the preview, Shift+Tab to the toolbar.

Added on 23 Dec 2026, after the check in Chromium. The `nohighlight` build has no coloured copy of the text behind the input, and two things depended on it:

4. The wrapper gets `w-full`. Without it the editor shrinks to 480 px on every form.
5. The input and the preview scroll together again. The package listens on the area around the input, and now the textarea itself scrolls. The wrapper syncs the two panes with a scroll handler. Only the pane under the pointer leads, as in the package.

Added on 23 Dec 2026, owner's decision after the diff review:

6. The preview keeps the address of a link or an image only when it starts with `http:`, `https:`, `mailto:` or `#`. Any other address is dropped: the link text stays, with no `href`. This goes through `previewOptions.urlTransform`. Today React alone blocks a `javascript:` link, because the package passes every address through unchanged. `#` stays because the preview makes such links itself, for headings and footnotes. Relative addresses are not on the list: no lesson section of the local copy holds a link of any type.

## What is lost

- Code colouring in the preview. Lessons hold no code.
- Markdown colouring in the input. The text there is now plain.
- Tab to indent a list. Spaces do the same.
- Relative links and images, and other address types (`tel:`, `data:`), in the preview. They stay in the text.
- HTML in the preview. No section, CMS page or alphabet letter of the local copy holds any.

## Rejected

- `skipHtml`: it does not stop `rehype-raw` in the default build.
- A sanitizer: a new dependency, and nothing needs HTML.
- A Content-Security-Policy in `admin/public/_headers`: useful as a second wall, but it can break the sign-in or the audio when a host is missing. Suggested to the owner, not built.

## Who can read what

No table, column, policy, view or function changes. No stored text is rewritten.

## Done means

1. Regression test, failing on today's code, in a new `admin/src/components/inputs/markdown-input.test.tsx` (jsdom, helpers as in `audio-review-ui.test.tsx`): render `MarkdownInput` in a form with the text `**keɖe** <svg><script>window.__svg=1</script></svg> <iframe srcdoc="<script>parent.__frame=1</script>"></iframe>`. The preview holds a `<strong>`, no `script`, no `iframe`, and shows `<iframe` as text. A `<!--rehype:style=color:red-->` comment adds no `style` attribute.
2. In the same file, for R5: a dispatched Tab keydown in the textarea is not `defaultPrevented`, and the text does not change. jsdom does not move the focus, so point 3 is the real check.
3. By hand in Chromium: with that text on the section edit page, `window.__svg` and `window.__frame` stay undefined. On `origin/develop` both are 1. Tab goes from the first field of the section form to Save, and Shift+Tab goes back.
4. In Chromium, at 1280 px, the editor is as wide as the other fields. With a long text, the wheel over one pane scrolls the other one too, in both directions.
5. A test that fails before change 6: a `javascript:` link, a `data:` link and a `javascript:` image in the text give no `href` and no `src`, and the link text still shows. `https:`, `mailto:` and `#` links keep their address.
6. `pnpm --filter admin test`, `check-types` and `build` pass.
