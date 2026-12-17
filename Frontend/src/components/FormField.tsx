export const FormField = ({
  label,
  required,
  children,
  hint,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  hint?: string;
}) => (
  <label className="field">
    <span>
      {label}
      {required && <i>*</i>}
    </span>
    {children}
    {hint && <small>{hint}</small>}
  </label>
);
