import type { InputProps } from 'ra-core'
import type { UIEvent } from 'react'

// The default build renders HTML from the text as real HTML, scripts included. This one shows it as text.
import MDEditor from '@uiw/react-md-editor/nohighlight'
import { useInput } from 'ra-core'
import remarkBreaks from 'remark-breaks'

import '@uiw/react-md-editor/markdown-editor.css'

import { FormError } from '@/components/form-error'

// The package syncs the area around the input, but in this build the textarea itself scrolls.
// Only the pane under the pointer leads, so the scroll it causes in the other pane stops there.
function syncScroll(event: UIEvent<HTMLDivElement>) {
  const source = event.target as HTMLElement
  const input = event.currentTarget.querySelector('.w-md-editor-text-input')
  const preview = event.currentTarget.querySelector('.w-md-editor-preview')
  if (!input || !preview || (source !== input && source !== preview) || !source.matches(':hover')) return

  const target = source === input ? preview : input
  const sourceRange = source.scrollHeight - source.clientHeight
  const targetRange = target.scrollHeight - target.clientHeight
  if (sourceRange > 0 && targetRange > 0) target.scrollTop = (source.scrollTop / sourceRange) * targetRange
}

export function MarkdownInput(props: InputProps) {
  const { field, fieldState, isRequired } = useInput(props)

  return (
    <div className="w-full space-y-2" data-color-mode="light" onScrollCapture={syncScroll}>
      {props.label && (
        <label className="text-sm leading-none font-medium">
          {props.label}
          {isRequired && ' *'}
        </label>
      )}
      <MDEditor
        value={field.value ?? ''}
        onChange={(value) => field.onChange(value ?? '')}
        height={200}
        preview="live"
        visibleDragbar={false}
        // Tab moves the focus instead of inserting an indent, so a keyboard user can leave the field.
        defaultTabEnable
        previewOptions={{
          remarkPlugins: [remarkBreaks],
          // Drops rehype-attr, which turns a `<!--rehype:style=…-->` comment into attributes.
          pluginsFilter: (type, plugins) =>
            type === 'rehype'
              ? plugins.filter((p) => !(Array.isArray(p) && (p[1] as { properties?: string })?.properties === 'attr'))
              : plugins,
          // The package passes every address through, so a `javascript:` link would rely on React alone.
          // Only these starts are kept. `#` is for the heading and footnote links of the preview.
          urlTransform: (url) => (/^(https?:|mailto:|#)/i.test(url) ? url : undefined),
        }}
      />
      {props.helperText && <p className="text-muted-foreground text-sm">{props.helperText}</p>}
      <FormError fieldState={fieldState} />
    </div>
  )
}
