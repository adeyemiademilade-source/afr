import { forwardRef } from "react";

const baseField =
  "peer w-full rounded-lg border bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] placeholder-transparent transition focus:outline-none focus:ring-1";

const baseLabel =
  "pointer-events-none absolute left-3 top-3.5 text-[13.5px] text-[#0A1F1C]/40 transition-all " +
  "peer-focus:top-2 peer-focus:text-[11px] peer-focus:text-[#373461] " +
  "peer-[:not(:placeholder-shown)]:top-2 peer-[:not(:placeholder-shown)]:text-[11px] peer-[:not(:placeholder-shown)]:text-[#0A1F1C]/50";

function borderClasses(error?: string) {
  return error
    ? "border-[#B3401F] focus:border-[#B3401F] focus:ring-[#B3401F]/25"
    : "border-[#0A1F1C]/12 focus:border-[#373461] focus:ring-[#373461]/20";
}

interface FieldWrapperProps {
  error?: string;
}

export const FloatingInput = forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & FieldWrapperProps & { id: string; label: string }
>(({ id, label, error, className, ...rest }, ref) => (
  <div className="relative">
    <input
      id={id}
      ref={ref}
      placeholder=" "
      className={`${baseField} ${borderClasses(error)} ${className ?? ""}`}
      {...rest}
    />
    <label htmlFor={id} className={baseLabel}>
      {label}
    </label>
    {error && <p className="mt-1 text-[11px] text-[#B3401F]">{error}</p>}
  </div>
));
FloatingInput.displayName = "FloatingInput";

export const FloatingTextarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & FieldWrapperProps & { id: string; label: string }
>(({ id, label, error, className, ...rest }, ref) => (
  <div className="relative">
    <textarea
      id={id}
      ref={ref}
      placeholder=" "
      className={`${baseField} ${borderClasses(error)} ${className ?? ""}`}
      {...rest}
    />
    <label htmlFor={id} className={baseLabel}>
      {label}
    </label>
    {error && <p className="mt-1 text-[11px] text-[#B3401F]">{error}</p>}
  </div>
));
FloatingTextarea.displayName = "FloatingTextarea";

// <select> has no :placeholder-shown state, so its label is always shown
// risen — visually consistent with the input/textarea variants above.
export const FloatingSelect = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & FieldWrapperProps & { id: string; label: string }
>(({ id, label, error, className, children, ...rest }, ref) => (
  <div className="relative">
    <select
      id={id}
      ref={ref}
      className={`w-full rounded-lg border bg-white px-3 pb-2 pt-5 text-[13.5px] text-[#0A1F1C] transition focus:outline-none focus:ring-1 ${borderClasses(
        error
      )} ${className ?? ""}`}
      {...rest}
    >
      {children}
    </select>
    <label htmlFor={id} className="pointer-events-none absolute left-3 top-2 text-[11px] text-[#0A1F1C]/50">
      {label}
    </label>
    {error && <p className="mt-1 text-[11px] text-[#B3401F]">{error}</p>}
  </div>
));
FloatingSelect.displayName = "FloatingSelect";
