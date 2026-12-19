import { forwardRef } from "react";
import { cx, inputClass, textareaClass } from "./uiClasses";

/** Ô nhập chuẩn (cao 40px). Đặt trong `FormField` để có nhãn. */
export const Input = forwardRef(function Input(
  { className = "", ...rest },
  ref,
) {
  return <input ref={ref} className={cx(inputClass, className)} {...rest} />;
});

/** Ô chọn chuẩn — cùng dáng với `Input`. */
export const Select = forwardRef(function Select(
  { className = "", children, ...rest },
  ref,
) {
  return (
    <select ref={ref} className={cx(inputClass, "pr-8", className)} {...rest}>
      {children}
    </select>
  );
});

/** Ô nhập nhiều dòng. */
export const Textarea = forwardRef(function Textarea(
  { className = "", ...rest },
  ref,
) {
  return (
    <textarea ref={ref} className={cx(textareaClass, className)} {...rest} />
  );
});
