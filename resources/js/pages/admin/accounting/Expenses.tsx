import { Head, router, useForm } from "@inertiajs/react";
import { FileText, Pencil, Trash2 } from "lucide-react";
import React, { useEffect, useState } from "react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";
import Pagination from "@/components/admin/pagination";
import StatusBadge from "@/components/admin/status-badge";
import ResponsiveTable, { RowActions } from "@/components/responsive-table";
import { DateRangeFilter, StatCard, fieldClass, methodLabel, naira, ymd } from "@/components/admin/accounting/shared";

type Filters = { from: string; to: string; category: string; q: string };

const blank = () => ({
  category: "other",
  description: "",
  amount: "",
  expense_date: ymd(new Date()),
  vendor_id: "",
  payee: "",
  method: "bank_transfer",
  transaction_ref: "",
  note: "",
  receipt: null as File | null,
  remove_receipt: false,
});

export default function Expenses({
  expenses,
  total,
  filters,
  categories,
  methods,
  vendors,
}: {
  expenses: any;
  total: number;
  filters: Filters;
  categories: Record<string, string>;
  methods: string[];
  vendors: { id: number; name: string }[];
}) {
  const [editing, setEditing] = useState<any | null>(null); // an expense, or {} for a new one
  const [voiding, setVoiding] = useState<any | null>(null);
  const [q, setQ] = useState(filters.q);
  useEffect(() => setQ(filters.q), [filters.q]);

  const form = useForm(blank());
  const isNew = editing !== null && !editing.id;

  function openNew() {
    form.setData(blank());
    form.clearErrors();
    setEditing({});
  }

  function openEdit(e: any) {
    form.setData({
      category: e.category,
      description: e.description,
      amount: String(e.amount),
      expense_date: e.expense_date,
      vendor_id: e.vendor_id ? String(e.vendor_id) : "",
      payee: e.payee ?? "",
      method: e.method,
      transaction_ref: e.transaction_ref ?? "",
      note: e.note ?? "",
      receipt: null,
      remove_receipt: false,
    });
    form.clearErrors();
    setEditing(e);
  }

  function submit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const done = { forceFormData: true, preserveScroll: true, onSuccess: () => setEditing(null) };

    // A receipt file can't ride a real PUT — an edit goes as a multipart POST and Laravel reads
    // _method. transform() sticks to the form, so set it on every submit (a create must not inherit it).
    form.transform((d) => (isNew ? d : { ...d, _method: "put" }));

    if (isNew) {
      form.post(route("admin.accounting.expenses.store"), done);
    } else {
      form.post(route("admin.accounting.expenses.update", editing.id), done);
    }
  }

  function applyFilters(next: Partial<Filters>) {
    const query = Object.fromEntries(Object.entries({ ...filters, ...next }).filter(([, v]) => v !== ""));
    router.get(route("admin.accounting.expenses.index"), query, { preserveState: true, preserveScroll: true, replace: true });
  }

  function confirmVoid() {
    if (!voiding) return;
    router.delete(route("admin.accounting.expenses.destroy", voiding.id), {
      preserveScroll: true,
      onSuccess: () => setVoiding(null),
    });
  }

  const input =
    "rounded-xl border border-[#0A1F1C]/12 bg-white px-2.5 py-1.5 text-[12.5px] text-[#0A1F1C] md:px-3.5 md:py-2 md:text-[13.5px] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";
  const err = (k: string) => (form.errors as Record<string, string>)[k];

  return (
    <>
      <Head title="Expenses" />

      <div className="mb-3 flex flex-wrap items-end justify-between gap-3 md:mb-5">
        <div>
          <h1 className="font-serif text-base font-semibold text-[#0A1F1C] md:text-xl">Expenses</h1>
          <p className="mt-0.5 text-[12px] leading-snug text-[#0A1F1C]/50 md:text-[13px]">
            What the business spends itself — rent, software, ads, salaries. Vendor payouts are recorded on the vendor’s job.
          </p>
        </div>
        <DateRangeFilter routeName="admin.accounting.expenses.index" filters={filters} />
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2 md:mb-5 md:grid-cols-4 md:gap-3">
        <StatCard label="Total in view" value={naira(total)} hint={`${expenses.total} expense${expenses.total === 1 ? "" : "s"}`} />
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select value={filters.category} onChange={(e) => applyFilters({ category: e.target.value })} className={input} aria-label="Category">
          <option value="">All categories</option>
          {Object.entries(categories).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <form onSubmit={(e) => { e.preventDefault(); applyFilters({ q: q.trim() }); }} className="min-w-[10rem] flex-1 md:max-w-xs">
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={() => q.trim() !== filters.q && applyFilters({ q: q.trim() })}
            placeholder="Search description, payee…"
            className={`${input} w-full`}
          />
        </form>
        <button onClick={openNew} className="ml-auto rounded-xl bg-[#373461] px-3 py-1.5 text-[12.5px] font-semibold text-white md:px-4 md:py-2 md:text-[13.5px]">
          Record expense
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#0A1F1C]/8 bg-white">
        <ResponsiveTable>
          <thead className="border-b border-[#0A1F1C]/8 bg-[#0A1F1C]/[0.02] text-[11px] uppercase tracking-wide text-[#0A1F1C]/40">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Expense</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Paid to</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {expenses.data.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-[13px] text-[#0A1F1C]/45">No expenses in this period.</td>
              </tr>
            )}
            {expenses.data.map((e: any) => (
              <tr key={e.id} className="border-b border-[#0A1F1C]/6 last:border-0">
                <td data-cell="meta" data-label="Date" className="whitespace-nowrap px-4 py-3 text-[#0A1F1C]/70">{e.expense_date}</td>
                <td data-cell="title" className="px-4 py-3">
                  <div className="font-medium">{e.description}</div>
                  <div className="text-[12px] text-[#0A1F1C]/55">
                    {e.reference}{e.recorded_by ? ` · by ${e.recorded_by}` : ""}
                  </div>
                </td>
                <td data-cell="status" className="px-4 py-3"><StatusBadge label={e.category_label} tone="gray" /></td>
                <td data-cell="meta" data-label="Paid to" className="px-4 py-3">{e.vendor || e.payee || "—"}</td>
                <td data-cell="meta" data-label="Method" className="px-4 py-3 capitalize">{methodLabel(e.method)}</td>
                <td data-cell="meta" data-label="Amount" className="whitespace-nowrap px-4 py-3 text-right font-medium">{naira(e.amount)}</td>
                <td data-cell="actions" className="px-4 py-3 text-right">
                  <RowActions
                    label={`Actions for ${e.reference}`}
                    actions={[
                      {
                        label: "View receipt",
                        icon: <FileText className="h-4 w-4" />,
                        hidden: !e.has_receipt,
                        onClick: () => window.open(route("admin.accounting.expenses.receipt", e.id), "_blank", "noopener,noreferrer"),
                      },
                      { label: "Edit", icon: <Pencil className="h-4 w-4" />, onClick: () => openEdit(e) },
                      { label: "Void", icon: <Trash2 className="h-4 w-4" />, tone: "danger", onClick: () => setVoiding(e) },
                    ]}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </ResponsiveTable>
      </div>

      <Pagination paginator={expenses} />

      {editing && (
        <Modal title={isNew ? "Record expense" : `Edit ${editing.reference}`} onClose={() => setEditing(null)}>
          <form onSubmit={submit} className="space-y-3">
            <div>
              <input required maxLength={255} placeholder="What was it for?" value={form.data.description} onChange={(e) => form.setData("description", e.target.value)} className={fieldClass} />
              {err("description") && <p className="mt-1 text-[12.5px] text-[#B3401F]">{err("description")}</p>}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <input required type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Amount (₦)" value={form.data.amount} onChange={(e) => form.setData("amount", e.target.value)} className={fieldClass} />
                {err("amount") && <p className="mt-1 text-[12.5px] text-[#B3401F]">{err("amount")}</p>}
              </div>
              <div>
                <input required type="date" max={ymd(new Date())} value={form.data.expense_date} onChange={(e) => form.setData("expense_date", e.target.value)} className={fieldClass} aria-label="Date" />
                {err("expense_date") && <p className="mt-1 text-[12.5px] text-[#B3401F]">{err("expense_date")}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select value={form.data.category} onChange={(e) => form.setData("category", e.target.value)} className={fieldClass} aria-label="Category">
                {Object.entries(categories).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <select value={form.data.method} onChange={(e) => form.setData("method", e.target.value)} className={`${fieldClass} capitalize`} aria-label="Method">
                {methods.map((m) => (
                  <option key={m} value={m}>{methodLabel(m)}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <select value={form.data.vendor_id} onChange={(e) => form.setData("vendor_id", e.target.value)} className={fieldClass} aria-label="Vendor">
                <option value="">Not a vendor</option>
                {vendors.map((v) => (
                  <option key={v.id} value={v.id}>{v.name}</option>
                ))}
              </select>
              <input maxLength={255} placeholder="Or payee name" value={form.data.payee} onChange={(e) => form.setData("payee", e.target.value)} className={fieldClass} />
            </div>

            <input maxLength={120} placeholder="Transfer / cheque reference (optional)" value={form.data.transaction_ref} onChange={(e) => form.setData("transaction_ref", e.target.value)} className={fieldClass} />
            <textarea rows={2} maxLength={2000} placeholder="Note (optional)" value={form.data.note} onChange={(e) => form.setData("note", e.target.value)} className={fieldClass} />

            <div>
              <label className="mb-1 block text-[12px] font-semibold text-[#0A1F1C]/60">Receipt (PDF, JPG or PNG, up to 10 MB)</label>
              <input
                type="file"
                accept=".pdf,.jpg,.jpeg,.png"
                onChange={(e) => form.setData("receipt", e.target.files?.[0] ?? null)}
                className="block w-full text-[12.5px] file:mr-3 file:rounded-lg file:border-0 file:bg-[#EAE9F4] file:px-3 file:py-1.5 file:text-[12.5px] file:font-semibold file:text-[#373461]"
              />
              {err("receipt") && <p className="mt-1 text-[12.5px] text-[#B3401F]">{err("receipt")}</p>}
              {!isNew && editing.has_receipt && !form.data.receipt && (
                <label className="mt-2 flex items-center gap-2 text-[12.5px] text-[#0A1F1C]/70">
                  <input type="checkbox" checked={form.data.remove_receipt} onChange={(e) => form.setData("remove_receipt", e.target.checked)} />
                  Remove the current receipt{editing.receipt_name ? ` (${editing.receipt_name})` : ""}
                </label>
              )}
            </div>

            <button disabled={form.processing} className="w-full rounded-lg bg-[#373461] py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50 md:py-2 md:text-[13.5px]">
              {form.processing ? "Saving…" : isNew ? "Record expense" : "Save changes"}
            </button>
          </form>
        </Modal>
      )}

      {voiding && (
        <Modal title="Void expense" onClose={() => setVoiding(null)}>
          <div className="space-y-4">
            <p className="text-[13.5px] text-[#0A1F1C]/70">
              Void <strong>{voiding.reference}</strong> — {voiding.description} ({naira(voiding.amount)})? It stops counting toward profit and expense totals.
              The record is kept, not erased.
            </p>
            <div className="flex gap-2">
              <button onClick={() => setVoiding(null)} className="flex-1 rounded-lg border border-[#0A1F1C]/12 py-1.5 text-[12.5px] font-semibold md:py-2 md:text-[13.5px]">Cancel</button>
              <button onClick={confirmVoid} className="flex-1 rounded-lg bg-[#B3401F] py-1.5 text-[12.5px] font-semibold text-white md:py-2 md:text-[13.5px]">Void expense</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

Expenses.layout = {
  breadcrumbs: [
    { title: "Accounting", href: "/admin/accounting" },
    { title: "Expenses", href: "/admin/accounting/expenses" },
  ],
};
