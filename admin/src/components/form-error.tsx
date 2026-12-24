import type { ControllerFieldState } from 'react-hook-form'

import { useFormState } from 'react-hook-form'

import { ValidationError } from 'ra-core'

export const FormError = (props: { fieldState: ControllerFieldState }) => {
  // The Markdown editor reports no blur, so its field is never touched.
  const { isSubmitted } = useFormState()
  const shown = props.fieldState.isTouched || isSubmitted
  if (!props.fieldState.invalid || !shown || !props.fieldState.error?.message) {
    return null
  }

  return (
    <p className="text-destructive text-sm font-medium">
      <ValidationError error={props.fieldState.error?.message} />
    </p>
  )
}
