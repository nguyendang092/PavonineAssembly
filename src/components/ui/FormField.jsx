import { cloneElement, isValidElement, useId } from "react";
import { errorTextClass, hintClass, labelClass } from "./uiClasses";

/**
 * Nhãn + ô nhập + gợi ý / lỗi, nối sẵn `htmlFor`, `aria-describedby`, `aria-invalid`.
 * Ô bên trong dùng `Input` / `Select` / `Textarea` (hoặc thẻ có `inputClass`).
 *
 * @param {{ label: import("react").ReactNode, hint?: import("react").ReactNode, error?: import("react").ReactNode, required?: boolean, className?: string, children: import("react").ReactElement }} props
 */
export default function FormField({
  label,
  hint,
  error,
  required = false,
  className = "",
  children,
}) {
  const autoId = useId();
  const control = isValidElement(children) ? children : null;
  const id = control?.props.id ?? `field-${autoId}`;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;

  return (
    <div className={className}>
      <label htmlFor={id} className={labelClass}>
        {label}
        {required ? (
          <span className="ml-0.5 text-red-600 dark:text-red-400" aria-hidden>
            *
          </span>
        ) : null}
      </label>
      {control
        ? cloneElement(control, {
            id,
            "aria-describedby": describedBy,
            "aria-invalid": error ? true : undefined,
            required: control.props.required ?? (required || undefined),
          })
        : children}
      {error ? (
        <p id={`${id}-error`} className={errorTextClass}>
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className={hintClass}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}
