export const FormField = ({
  label,
  required,
  children,
  hint,
  error,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
  /** a validation message for this field */
  error?: string;
}) => (
  <label className="field">
    <span>
      {label}
      {required && <i>*</i>}
    </span>
    {children}
    {error ? (
      <small className="field-error" role="alert">
        {error}
      </small>
    ) : (
      hint && <small>{hint}</small>
    )}
  </label>
);
