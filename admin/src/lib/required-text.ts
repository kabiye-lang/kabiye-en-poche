const validator = Object.assign(
  (value: unknown) =>
    value === null || value === undefined || (typeof value === 'string' && value.trim() === '')
      ? 'ra.validation.required'
      : undefined,
  // React-admin reads this to put the star on the label.
  { isRequired: true }
)

/** React-admin's `required()` for text: spaces only count as empty. The typed text is not changed. */
export const requiredText = () => validator
