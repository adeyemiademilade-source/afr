import { useEffect } from "react";
import { X } from "lucide-react";

// Mounted/unmounted by the parent (e.g. {editing && <Modal ...>}) rather than
// gated by an `open` prop — keeps every page's conditional-render pattern
// simple and consistent.
export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    function onKey(e) { if (e.key === "Escape") onClose(); }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-[#0A1F1C]/50 backdrop-blur-sm" />
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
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
