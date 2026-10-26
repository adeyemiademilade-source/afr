import { useEffect } from "react";
import { X } from "lucide-react";

// Mounted/unmounted by the parent (e.g. {editing && <Modal ...>}) rather than
// gated by an `open` prop — keeps every page's conditional-render pattern
// simple and consistent.
//
// `size="lg"` is the default (max-w-lg, capped at 90% of the viewport
// height) used everywhere. `size="xl"` fills 95% of both the viewport
// width and height — for modals with a lot of content to edit at once,
// like the pages module's create/edit-section forms. `size="wide"` is a
// roomier dialog (max-w-3xl, capped at 90% of the viewport height) for
// settings forms with a grid of fields, like the CAC name search settings.
export default function Modal({
  title,
  onClose,
  children,
  size = "lg",
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  size?: "lg" | "xl" | "wide";
}) {
  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const sizeClasses =
    size === "xl"
      ? "h-[95vh] w-[95vw] max-w-[95vw]"
      : size === "wide"
        ? "max-h-[90vh] w-full max-w-3xl"
        : "max-h-[90vh] w-full max-w-lg";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/50 backdrop-blur-sm" />
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className={`relative overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl ${sizeClasses}`}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-serif text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="text-[#0A1F1C]/40 hover:text-[#0A1F1C]">
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
