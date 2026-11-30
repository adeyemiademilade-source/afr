import { useForm } from "@inertiajs/react";
import { Plus, Trash2 } from "lucide-react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";

export type BillingOrder = {
  /** 'bundle' = a case holding several services, paid with one payment. Defaults to a single order. */
  kind?: "order" | "bundle";
  id: number;
  reference: string;
  service_name: string | null;
  status: string;
  amount: number | string | null;
  paid: boolean;
  refunded: boolean;
  due: number | null;
  vat: number | null;
  amount_paid: number;
  remaining: number | null;
  payment_block_reason: string | null;
  invoiceable: boolean;
  invoice_sent_at: string | null;
  invoice_reference: string | null;
  service_names?: string[];
};

export type ServiceOption = { id: number; name: string; price: number | string | null };
export type AdvisorOption = {
  id: number;
  title: string;
  verification_status: string;
  user: { id: number; name: string } | null;
};
export type VatInfo = { enabled: boolean; rate: number };
type BillingClient = { id: number; name: string; email: string };

const ngn = (n: number | string | null | undefined) =>
  n == null ? "—" : `₦${Number(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const INPUT =
  "w-full rounded-lg border border-[#0A1F1C]/12 bg-white px-3 py-2 text-[13px] text-[#0A1F1C] focus:border-[#373461] focus:outline-none focus:ring-1 focus:ring-[#373461]/20";
const LABEL = "mb-1 block text-[11px] font-medium uppercase tracking-wide text-[#0A1F1C]/45";
const PRIMARY =
  "rounded-lg bg-[#373461] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#373461]/90 disabled:opacity-60";
const GHOST =
  "rounded-lg border border-[#0A1F1C]/12 bg-white px-4 py-2 text-[13px] font-semibold text-[#0A1F1C]/70 hover:bg-[#0A1F1C]/[0.03]";

function ErrorText({ children }: { children?: string }) {
  return children ? <p className="mt-1 text-[11.5px] text-[#B3401F]">{children}</p> : null;
}

/* ------------------------------------------------------------------ */
/* Add service(s)                                                      */
/* ------------------------------------------------------------------ */

export function AddServiceModal({
  client,
  services,
  advisors,
  vat,
  onClose,
}: {
  client: BillingClient;
  services: ServiceOption[];
  advisors: AdvisorOption[];
  vat: VatInfo;
  onClose: () => void;
}) {
  const form = useForm<{
    lines: { service_id: string; amount: string }[];
    advisor_id: string;
    notes: string;
    bundle: boolean;
    send_invoice: boolean;
  }>({
    lines: [{ service_id: "", amount: "" }],
    advisor_id: "",
    notes: "",
    bundle: true,
    send_invoice: true,
  });
  const errors = form.errors as Record<string, string>;

  const serviceById = (id: string) => services.find((s) => String(s.id) === id);

  // Price shown / used for a row: the typed override, else the list price.
  const rowPrice = (line: { service_id: string; amount: string }) => {
    if (line.amount !== "") return Number(line.amount) || 0;
    const price = serviceById(line.service_id)?.price;
    return price == null ? 0 : Number(price);
  };
  const subtotal = form.data.lines.reduce((sum, l) => sum + rowPrice(l), 0);
  const vatAmount = vat.enabled ? Math.round(subtotal * vat.rate) / 100 : 0;

  function updateLine(i: number, patch: Partial<{ service_id: string; amount: string }>) {
    form.setData(
      "lines",
      form.data.lines.map((l, idx) => (idx === i ? { ...l, ...patch } : l))
    );
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.clients.orders.store", client.id), {
      preserveScroll: true,
      onSuccess: onClose,
    });
  }

  const verifiedAdvisors = advisors.filter((a) => a.verification_status === "verified");

  return (
    <Modal title={`Add service for ${client.name}`} onClose={onClose} size="wide">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-3">
          {form.data.lines.map((line, i) => {
            const service = serviceById(line.service_id);
            const variable = service && service.price == null;
            return (
              <div key={i} className="rounded-xl border border-[#0A1F1C]/8 p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_11rem_auto]">
                  <div>
                    <label className={LABEL} htmlFor={`svc-${i}`}>Service</label>
                    <select
                      id={`svc-${i}`}
                      value={line.service_id}
                      onChange={(e) => updateLine(i, { service_id: e.target.value, amount: "" })}
                      className={INPUT}
                      required
                    >
                      <option value="">Select a service…</option>
                      {services.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} — {s.price == null ? "price on quote" : ngn(s.price)}
                        </option>
                      ))}
                    </select>
                    <ErrorText>{errors[`lines.${i}.service_id`]}</ErrorText>
                  </div>
                  <div>
                    <label className={LABEL} htmlFor={`amt-${i}`}>Price (₦)</label>
                    <input
                      id={`amt-${i}`}
                      type="number"
                      min={1}
                      step="0.01"
                      value={line.amount}
                      onChange={(e) => updateLine(i, { amount: e.target.value })}
                      placeholder={service?.price != null ? String(Number(service.price)) : variable ? "Required" : "List price"}
                      required={!!variable}
                      className={INPUT}
                    />
                    <ErrorText>{errors[`lines.${i}.amount`]}</ErrorText>
                  </div>
                  <div className="flex items-end">
                    {form.data.lines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => form.setData("lines", form.data.lines.filter((_, idx) => idx !== i))}
                        title="Remove this service"
                        className="rounded-lg border border-[#0A1F1C]/12 p-2.5 text-[#B3401F] hover:bg-[#B3401F]/5"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          <ErrorText>{errors.lines}</ErrorText>

          <button
            type="button"
            onClick={() => form.setData("lines", [...form.data.lines, { service_id: "", amount: "" }])}
            className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline"
          >
            <Plus size={14} /> Add another service
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL} htmlFor="advisor">Handled by (optional)</label>
            <select id="advisor" value={form.data.advisor_id} onChange={(e) => form.setData("advisor_id", e.target.value)} className={INPUT}>
              <option value="">Assign later</option>
              {verifiedAdvisors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.user?.name} — {a.title}
                </option>
              ))}
            </select>
            <ErrorText>{errors.advisor_id}</ErrorText>
          </div>
          <div>
            <label className={LABEL} htmlFor="notes">Note (shown on the order and invoice)</label>
            <input id="notes" value={form.data.notes} onChange={(e) => form.setData("notes", e.target.value)} className={INPUT} maxLength={2000} />
            <ErrorText>{errors.notes}</ErrorText>
          </div>
        </div>

        {form.data.lines.length >= 2 && (
          <label className="flex items-start gap-2.5 rounded-xl border border-[#373461]/25 bg-[#373461]/5 px-3 py-2.5">
            <input
              type="checkbox"
              checked={form.data.bundle}
              onChange={(e) => form.setData("bundle", e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25 accent-[#373461]"
            />
            <span className="text-[13px] text-[#0A1F1C]/85">
              Bundle these services — one invoice, one payment
              <span className="block text-[11.5px] text-[#0A1F1C]/50">
                They are grouped as one case and settled together. Untick to keep them as separate orders paid one by one.
              </span>
            </span>
          </label>
        )}

        <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-2.5 text-[12.5px] text-[#0A1F1C]/70">
          <div className="flex justify-between">
            <span>Subtotal</span>
            <span>{ngn(subtotal)}</span>
          </div>
          {vat.enabled && (
            <div className="flex justify-between">
              <span>VAT ({vat.rate}%)</span>
              <span>{ngn(vatAmount)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-[#0A1F1C]/10 pt-1 text-[13.5px] font-semibold text-[#0A1F1C]">
            <span>Client pays</span>
            <span>{ngn(subtotal + vatAmount)}</span>
          </div>
        </div>

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={form.data.send_invoice}
            onChange={(e) => form.setData("send_invoice", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25 accent-[#373461]"
          />
          <span className="text-[13px] text-[#0A1F1C]/80">
            Email an invoice to {client.email} now
            <span className="block text-[11.5px] text-[#0A1F1C]/45">
              Leave unticked to add the services quietly and send the invoice later.
            </span>
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={GHOST}>Cancel</button>
          <button type="submit" disabled={form.processing} className={PRIMARY}>
            {form.processing ? "Adding…" : form.data.send_invoice ? "Add & send invoice" : "Add service"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Record a payment                                                    */
/* ------------------------------------------------------------------ */

export function RecordPaymentModal({
  client,
  order,
  onClose,
}: {
  client: BillingClient;
  order: BillingOrder;
  onClose: () => void;
}) {
  const isBundle = order.kind === "bundle";
  const hasPaid = order.amount_paid > 0;
  const remaining = order.remaining ?? 0;

  const form = useForm({
    type: hasPaid ? "balance" : "full",
    amount: "",
    provider: "bank_transfer",
    reference: "",
    note: "",
  });
  const errors = form.errors as Record<string, string>;

  const collecting =
    form.data.type === "deposit" ? Number(form.data.amount) || 0 : form.data.type === "balance" ? remaining : (order.due ?? 0);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(
      isBundle
        ? route("admin.clients.bundles.payments.store", [client.id, order.id])
        : route("admin.clients.orders.payments.store", [client.id, order.id]),
      {
      preserveScroll: true,
      onSuccess: onClose,
    }
    );
  }

  const TYPE_OPTIONS = [
    { value: "full", label: "Full payment", hint: `Settles the whole order — ${ngn(order.due)}`, disabled: hasPaid },
    { value: "deposit", label: "Deposit / part payment", hint: "Records money received; the order stays unpaid", disabled: false },
    { value: "balance", label: "Balance", hint: `Settles what is left — ${ngn(remaining)}`, disabled: !hasPaid },
  ];

  return (
    <Modal title={`Record payment — ${order.reference}${isBundle ? " (bundle)" : ""}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-2.5 text-[12.5px] text-[#0A1F1C]/70">
          <div className="mb-1 text-[13px] font-semibold text-[#0A1F1C]">{order.service_name ?? "Service order"}</div>
          {isBundle && order.service_names && order.service_names.length > 0 && (
            <div className="mb-1 text-[11.5px] text-[#0A1F1C]/50">{order.service_names.join(" · ")}</div>
          )}
          <div className="flex justify-between"><span>Price</span><span>{ngn(order.amount)}</span></div>
          {(order.vat ?? 0) > 0 && <div className="flex justify-between"><span>VAT</span><span>{ngn(order.vat)}</span></div>}
          <div className="flex justify-between"><span>Total due</span><span>{ngn(order.due)}</span></div>
          {hasPaid && <div className="flex justify-between"><span>Paid so far</span><span>{ngn(order.amount_paid)}</span></div>}
          <div className="mt-1 flex justify-between border-t border-[#0A1F1C]/10 pt-1 text-[13.5px] font-semibold text-[#0A1F1C]">
            <span>Still to pay</span><span>{ngn(remaining)}</span>
          </div>
        </div>

        <div>
          <div className={LABEL}>What was received</div>
          <div className="space-y-1.5">
            {TYPE_OPTIONS.map((o) => (
              <label
                key={o.value}
                className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 ${
                  o.disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer"
                } ${form.data.type === o.value ? "border-[#373461] bg-[#373461]/5" : "border-[#0A1F1C]/10"}`}
              >
                <input
                  type="radio"
                  name="type"
                  value={o.value}
                  disabled={o.disabled}
                  checked={form.data.type === o.value}
                  onChange={() => form.setData("type", o.value)}
                  className="mt-0.5 accent-[#373461]"
                />
                <span className="text-[13px] text-[#0A1F1C]">
                  {o.label}
                  <span className="block text-[11.5px] text-[#0A1F1C]/45">{o.hint}</span>
                </span>
              </label>
            ))}
          </div>
          <ErrorText>{errors.type}</ErrorText>
        </div>

        {form.data.type === "deposit" && (
          <div>
            <label className={LABEL} htmlFor="pay-amount">Amount received (₦)</label>
            <input
              id="pay-amount"
              type="number"
              min={0.01}
              step="0.01"
              max={Math.max(remaining - 0.01, 0.01)}
              value={form.data.amount}
              onChange={(e) => form.setData("amount", e.target.value)}
              className={INPUT}
              required
            />
            <ErrorText>{errors.amount}</ErrorText>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={LABEL} htmlFor="pay-method">Received via</label>
            <select id="pay-method" value={form.data.provider} onChange={(e) => form.setData("provider", e.target.value)} className={INPUT}>
              <option value="bank_transfer">Bank transfer</option>
              <option value="other">Cash / other</option>
            </select>
            <ErrorText>{errors.provider}</ErrorText>
          </div>
          <div>
            <label className={LABEL} htmlFor="pay-ref">Bank reference (optional)</label>
            <input id="pay-ref" value={form.data.reference} onChange={(e) => form.setData("reference", e.target.value)} className={INPUT} maxLength={255} />
            <ErrorText>{errors.reference}</ErrorText>
          </div>
        </div>
        <div>
          <label className={LABEL} htmlFor="pay-note">Internal note (optional)</label>
          <input id="pay-note" value={form.data.note} onChange={(e) => form.setData("note", e.target.value)} className={INPUT} maxLength={1000} />
          <ErrorText>{errors.note}</ErrorText>
        </div>

        {errors.payment && (
          <div className="rounded-lg border border-[#B3401F]/30 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">{errors.payment}</div>
        )}

        <p className="text-[11.5px] text-[#0A1F1C]/50">
          Recording this logs a successful payment against {order.reference}
          {form.data.type !== "deposit" ? (isBundle ? ", marks every service in the bundle paid and starts work" : ", marks the order paid and starts work") : ""}, and emails {client.name} an invoice receipt.
        </p>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={GHOST}>Cancel</button>
          <button type="submit" disabled={form.processing} className={PRIMARY}>
            {form.processing ? "Recording…" : `Record ${ngn(collecting)}`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Send invoice                                                        */
/* ------------------------------------------------------------------ */

export function SendInvoiceModal({
  client,
  orders,
  onClose,
}: {
  client: BillingClient;
  orders: BillingOrder[];
  onClose: () => void;
}) {
  const invoiceable = orders.filter((o) => o.invoiceable && (o.remaining ?? 0) > 0);
  const key = (o: BillingOrder) => `${o.kind ?? "order"}:${o.id}`;
  const form = useForm<{ order_ids: number[]; engagement_ids: number[]; note: string }>({
    order_ids: invoiceable.filter((o) => o.kind !== "bundle").map((o) => o.id),
    engagement_ids: invoiceable.filter((o) => o.kind === "bundle").map((o) => o.id),
    note: "",
  });
  const isChecked = (o: BillingOrder) => (o.kind === "bundle" ? form.data.engagement_ids : form.data.order_ids).includes(o.id);
  const errors = form.errors as Record<string, string>;

  const selected = invoiceable.filter(isChecked);
  const total = selected.reduce((sum, o) => sum + (o.remaining ?? 0), 0);

  function toggle(o: BillingOrder) {
    const field = o.kind === "bundle" ? "engagement_ids" : "order_ids";
    const current = form.data[field];
    form.setData(field, current.includes(o.id) ? current.filter((x) => x !== o.id) : [...current, o.id]);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.post(route("admin.clients.invoices.send", client.id), {
      preserveScroll: true,
      onSuccess: onClose,
    });
  }

  return (
    <Modal title={`Send invoice to ${client.name}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        {invoiceable.length === 0 ? (
          <p className="text-[13px] text-[#0A1F1C]/60">There is nothing unpaid to invoice for this client.</p>
        ) : (
          <>
            <div className="space-y-1.5">
              <div className={LABEL}>Orders on this invoice</div>
              {invoiceable.map((o) => (
                <label key={key(o)} className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-[#0A1F1C]/10 px-3 py-2">
                  <input
                    type="checkbox"
                    checked={isChecked(o)}
                    onChange={() => toggle(o)}
                    className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25 accent-[#373461]"
                  />
                  <span className="min-w-0 flex-1 text-[13px] text-[#0A1F1C]">
                    {o.kind === "bundle" ? `Bundle · ${(o.service_names ?? []).length} services` : (o.service_name ?? "Service")}
                    <span className="block text-[11.5px] text-[#0A1F1C]/45">
                      {o.kind === "bundle" ? (o.service_names ?? []).join(", ") + " · " : ""}{o.reference}
                      {o.invoice_sent_at ? ` · invoiced ${o.invoice_reference ?? ""}` : ""}
                    </span>
                  </span>
                  <span className="text-[13px] font-medium text-[#0A1F1C]">{ngn(o.remaining)}</span>
                </label>
              ))}
            </div>

            <div>
              <label className={LABEL} htmlFor="inv-note">Note to the client (optional)</label>
              <textarea
                id="inv-note"
                rows={2}
                value={form.data.note}
                onChange={(e) => form.setData("note", e.target.value)}
                className={INPUT}
                maxLength={2000}
              />
              <ErrorText>{errors.note}</ErrorText>
            </div>

            {errors.invoice && (
              <div className="rounded-lg border border-[#B3401F]/30 bg-[#FBEEE9] px-3 py-2 text-[12.5px] text-[#B3401F]">{errors.invoice}</div>
            )}

            <p className="text-[11.5px] text-[#0A1F1C]/50">
              The email lists each service with VAT, the total due, how to pay online from My Orders and the bank transfer details.
            </p>
          </>
        )}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={GHOST}>Cancel</button>
          {invoiceable.length > 0 && (
            <button type="submit" disabled={form.processing || selected.length === 0} className={PRIMARY}>
              {form.processing ? "Sending…" : `Send invoice · ${ngn(total)}`}
            </button>
          )}
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Edit a bundle: adjust prices, add more services                      */
/* ------------------------------------------------------------------ */

export type BundleService = { order_id: number; service_id: number; name: string; reference: string; amount: number | string | null };
export type EditableBundle = { id: number; reference: string; package_name: string | null; services: BundleService[]; amount_paid: number };

export function EditBundleModal({
  client,
  bundle,
  services,
  vat,
  onClose,
}: {
  client: BillingClient;
  bundle: EditableBundle;
  services: ServiceOption[];
  vat: VatInfo;
  onClose: () => void;
}) {
  const form = useForm<{
    orders: { id: number; amount: string }[];
    new: { service_id: string; amount: string }[];
    note: string;
    send_invoice: boolean;
  }>({
    orders: bundle.services.map((s) => ({ id: s.order_id, amount: s.amount == null ? "" : String(Number(s.amount)) })),
    new: [],
    note: "",
    send_invoice: true,
  });
  const errors = form.errors as Record<string, string>;

  const serviceById = (id: string) => services.find((s) => String(s.id) === id);
  // A service already in the bundle (or picked in another new row) can't be added twice.
  const usedIds = new Set<string>([
    ...bundle.services.map((s) => String(s.service_id)),
    ...form.data.new.map((n) => n.service_id).filter(Boolean),
  ]);

  const newPrice = (line: { service_id: string; amount: string }) => {
    if (line.amount !== "") return Number(line.amount) || 0;
    const price = serviceById(line.service_id)?.price;
    return price == null ? 0 : Number(price);
  };
  const subtotal =
    form.data.orders.reduce((sum, o) => sum + (Number(o.amount) || 0), 0) + form.data.new.reduce((sum, n) => sum + newPrice(n), 0);
  const vatAmount = vat.enabled ? Math.round(subtotal * vat.rate) / 100 : 0;
  const total = subtotal + vatAmount;
  const alreadyPaid = Number(bundle.amount_paid) || 0;
  const balance = Math.max(0, total - alreadyPaid);
  const belowPaid = alreadyPaid > 0 && total + 0.005 < alreadyPaid;

  function updateOrder(i: number, amount: string) {
    form.setData("orders", form.data.orders.map((o, idx) => (idx === i ? { ...o, amount } : o)));
  }

  function updateNew(i: number, patch: Partial<{ service_id: string; amount: string }>) {
    form.setData("new", form.data.new.map((n, idx) => (idx === i ? { ...n, ...patch } : n)));
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.put(route("admin.clients.bundles.update", [client.id, bundle.id]), {
      preserveScroll: true,
      onSuccess: onClose,
    });
  }

  return (
    <Modal title={`Edit bundle ${bundle.reference}`} onClose={onClose} size="wide">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-[12.5px] text-[#0A1F1C]/60">
          {bundle.package_name ?? "Service bundle"} for {client.name}. Change any price, or add more services — it stays one bundle with one payment, and the
          invoice lists every service under it with its price.
        </p>
        {alreadyPaid > 0 && (
          <div className="rounded-xl border border-[#C9A227]/40 bg-[#FBF3E1] px-3 py-2.5 text-[12.5px] text-[#8A6D1D]">
            {ngn(alreadyPaid)} has already been received for this bundle. Adding services or raising a price creates a balance for the client to pay —
            record it afterwards with Record payment (balance), or email the updated invoice.
          </div>
        )}
        <ErrorText>{errors.bundle}</ErrorText>

        <div className="space-y-2">
          <div className={LABEL}>Services in this bundle</div>
          {bundle.services.map((s, i) => (
            <div key={s.order_id} className="grid items-end gap-3 rounded-xl border border-[#0A1F1C]/8 p-3 sm:grid-cols-[1fr_11rem]">
              <div>
                <div className="text-[13px] font-medium text-[#0A1F1C]">{s.name}</div>
                <div className="text-[11px] text-[#0A1F1C]/45">{s.reference}</div>
              </div>
              <div>
                <label className={LABEL} htmlFor={`bundle-amt-${i}`}>Price (₦)</label>
                <input
                  id={`bundle-amt-${i}`}
                  type="number"
                  min={1}
                  step="0.01"
                  value={form.data.orders[i]?.amount ?? ""}
                  onChange={(e) => updateOrder(i, e.target.value)}
                  required
                  className={INPUT}
                />
                <ErrorText>{errors[`orders.${i}.amount`] ?? errors[`orders.${i}.id`]}</ErrorText>
              </div>
            </div>
          ))}
        </div>

        {form.data.new.length > 0 && (
          <div className="space-y-2">
            <div className={LABEL}>Services to add</div>
            {form.data.new.map((line, i) => {
              const service = serviceById(line.service_id);
              const variable = service && service.price == null;
              return (
                <div key={i} className="rounded-xl border border-[#373461]/25 bg-[#373461]/[0.03] p-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_11rem_auto]">
                    <div>
                      <label className={LABEL} htmlFor={`new-svc-${i}`}>Service</label>
                      <select
                        id={`new-svc-${i}`}
                        value={line.service_id}
                        onChange={(e) => updateNew(i, { service_id: e.target.value, amount: "" })}
                        className={INPUT}
                        required
                      >
                        <option value="">Select a service…</option>
                        {services
                          .filter((s) => String(s.id) === line.service_id || !usedIds.has(String(s.id)))
                          .map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name} — {s.price == null ? "price on quote" : ngn(s.price)}
                            </option>
                          ))}
                      </select>
                      <ErrorText>{errors[`new.${i}.service_id`]}</ErrorText>
                    </div>
                    <div>
                      <label className={LABEL} htmlFor={`new-amt-${i}`}>Price (₦)</label>
                      <input
                        id={`new-amt-${i}`}
                        type="number"
                        min={1}
                        step="0.01"
                        value={line.amount}
                        onChange={(e) => updateNew(i, { amount: e.target.value })}
                        placeholder={service?.price != null ? String(Number(service.price)) : variable ? "Required" : "List price"}
                        required={!!variable}
                        className={INPUT}
                      />
                      <ErrorText>{errors[`new.${i}.amount`]}</ErrorText>
                    </div>
                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={() => form.setData("new", form.data.new.filter((_, idx) => idx !== i))}
                        title="Remove this row"
                        className="rounded-lg border border-[#0A1F1C]/12 p-2.5 text-[#B3401F] hover:bg-[#B3401F]/5"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          onClick={() => form.setData("new", [...form.data.new, { service_id: "", amount: "" }])}
          className="flex items-center gap-1.5 text-[12.5px] font-semibold text-[#373461] hover:underline"
        >
          <Plus size={14} /> Add a service to this bundle
        </button>

        <div>
          <label className={LABEL} htmlFor="bundle-note">Note (shown on the invoice)</label>
          <input id="bundle-note" value={form.data.note} onChange={(e) => form.setData("note", e.target.value)} className={INPUT} maxLength={2000} />
          <ErrorText>{errors.note}</ErrorText>
        </div>

        <div className="rounded-xl bg-[#0A1F1C]/[0.03] px-3 py-2.5 text-[12.5px] text-[#0A1F1C]/70">
          <div className="flex justify-between">
            <span>Bundle subtotal</span>
            <span>{ngn(subtotal)}</span>
          </div>
          {vat.enabled && (
            <div className="flex justify-between">
              <span>VAT ({vat.rate}%)</span>
              <span>{ngn(vatAmount)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between border-t border-[#0A1F1C]/10 pt-1 text-[13.5px] font-semibold text-[#0A1F1C]">
            <span>{alreadyPaid > 0 ? "New bundle total" : "Client pays"}</span>
            <span>{ngn(total)}</span>
          </div>
          {alreadyPaid > 0 && (
            <>
              <div className="flex justify-between">
                <span>Already paid</span>
                <span>− {ngn(alreadyPaid)}</span>
              </div>
              <div className="flex justify-between text-[13.5px] font-semibold text-[#0A1F1C]">
                <span>Balance due</span>
                <span>{ngn(balance)}</span>
              </div>
            </>
          )}
        </div>
        {belowPaid && (
          <p className="text-[12px] text-[#B3401F]">
            This total is below what the client has already paid. Keep it at or above {ngn(alreadyPaid)}, or refund the difference under Payments first.
          </p>
        )}

        <label className="flex items-start gap-2.5">
          <input
            type="checkbox"
            checked={form.data.send_invoice}
            onChange={(e) => form.setData("send_invoice", e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-[#0A1F1C]/25 accent-[#373461]"
          />
          <span className="text-[13px] text-[#0A1F1C]/80">
            Email the updated invoice to {client.email}
            <span className="block text-[11.5px] text-[#0A1F1C]/45">Lists every service in the bundle with its price. Leave unticked to save quietly.</span>
          </span>
        </label>

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={GHOST}>Cancel</button>
          <button type="submit" disabled={form.processing || belowPaid} className={PRIMARY}>
            {form.processing ? "Saving…" : form.data.send_invoice ? "Save & send invoice" : "Save bundle"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
