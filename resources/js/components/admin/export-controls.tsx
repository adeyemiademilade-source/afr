import { useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { ChevronDown, Sheet, Printer, FileText } from "lucide-react";

export interface ExportColumn {
  label: string;
  key: string;
  // Optional formatter, e.g. to render a nested field or format currency.
  format?: (row: any) => string;
}

interface ExportControlsProps {
  data: any[];
  columns: ExportColumn[];
  filename: string;
  title: string;
}

function cellValue(row: any, column: ExportColumn): string {
  if (column.format) return column.format(row);
  const value = row[column.key];
  return value === null || value === undefined ? "" : String(value);
}

export default function ExportControls({ data, columns, filename, title }: ExportControlsProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [open]);

  function exportCsv() {
    const header = columns.map((c) => `"${c.label.replace(/"/g, '""')}"`).join(",");
    const rows = data.map((row) =>
      columns.map((c) => `"${cellValue(row, c).replace(/"/g, '""')}"`).join(",")
    );
    const csv = [header, ...rows].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${filename}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function exportPdf() {
    const doc = new jsPDF();
    doc.setFontSize(14);
    doc.text(title, 14, 16);
    doc.setFontSize(9);
    doc.setTextColor(120);
    doc.text(new Date().toLocaleDateString(), 14, 22);

    autoTable(doc, {
      startY: 27,
      head: [columns.map((c) => c.label)],
      body: data.map((row) => columns.map((c) => cellValue(row, c))),
      styles: { fontSize: 8.5, cellPadding: 3 },
      headStyles: { fillColor: [15, 61, 46], textColor: 255 }, // forest green
      alternateRowStyles: { fillColor: [250, 247, 240] }, // warm cream
    });

    doc.save(`${filename}.pdf`);
  }

  function printTable() {
    const win = window.open("", "_blank", "width=1000,height=720");
    if (!win) return;

    const rowsHtml = data
      .map(
        (row) =>
          `<tr>${columns.map((c) => `<td>${escapeHtml(cellValue(row, c))}</td>`).join("")}</tr>`
      )
      .join("");

    win.document.write(`
      <html>
        <head>
          <title>${escapeHtml(title)}</title>
          <style>
            * { box-sizing: border-box; }
            body { font-family: -apple-system, "Segoe UI", sans-serif; padding: 32px; color: #0A1F1C; }
            h1 { font-size: 16px; margin: 0 0 4px; }
            p.meta { margin: 0 0 20px; font-size: 11px; color: rgba(10,31,28,0.5); }
            table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
            th, td { border: 1px solid rgba(10,31,28,0.12); padding: 6px 10px; text-align: left; }
            th { background: rgba(10,31,28,0.04); text-transform: uppercase; font-size: 9.5px; letter-spacing: .04em; color: rgba(10,31,28,0.55); }
            tr:nth-child(even) td { background: rgba(250,247,240,0.6); }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <h1>${escapeHtml(title)}</h1>
          <p class="meta">${new Date().toLocaleString()} · ${data.length} record${data.length === 1 ? "" : "s"}</p>
          <table>
            <thead><tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr></thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  }

  const options = [
    { label: "Export CSV", icon: Sheet, action: exportCsv },
    { label: "Print", icon: Printer, action: printTable },
    { label: "Export PDF", icon: FileText, action: exportPdf },
  ];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Export or print this table"
        className="flex items-center gap-1.5 rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[12.5px] font-semibold text-[#0A1F1C]/65 transition hover:bg-[#0A1F1C]/[0.03]"
      >
        Export
        <ChevronDown size={14} className="transition-transform duration-150" style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }} />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1.5 w-44 overflow-hidden rounded-lg border border-[#0A1F1C]/10 bg-white py-1 shadow-lg shadow-[#0A1F1C]/10"
        >
          {options.map(({ label, icon: Icon, action }) => (
            <button
              key={label}
              type="button"
              role="menuitem"
              title={label}
              onClick={() => {
                action();
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13px] font-medium text-[#0A1F1C]/70 transition hover:bg-[#0A1F1C]/[0.04]"
            >
              <Icon size={14} className="text-[#0A1F1C]/40" />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}