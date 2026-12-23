import type { InputProps } from 'ra-core'

// The default build renders HTML from the text as real HTML, scripts included. This one shows it as text.
import MDEditor from '@uiw/react-md-editor/nohighlight'
import { useInput } from 'ra-core'
import remarkBreaks from 'remark-breaks'

import '@uiw/react-md-editor/markdown-editor.css'

import { FormError } from '@/components/form-error'

export function MarkdownInput(props: InputProps) {
  const { field, fieldState } = useInput(props)

  return (
    <div className="space-y-2" data-color-mode="light">
      {props.label && <label className="text-sm leading-none font-medium">{props.label}</label>}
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
        }}
      />
      {props.helperText && <p className="text-muted-foreground text-sm">{props.helperText}</p>}
      <FormError fieldState={fieldState} />
    </div>
  )
}
