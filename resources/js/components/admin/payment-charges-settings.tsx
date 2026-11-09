import { useForm } from "@inertiajs/react";
import React from "react";
import { route } from "ziggy-js";
import Modal from "@/components/admin/modal";

type Breakdown = { subtotal: number; vat_rate: number; vat: number; fee: number; total: number; fee_passed: boolean };

export type ChargeSettings = {
  vat_enabled: boolean;
  vat_rate: string | number;
  vat_label: string;
  pass_gateway_fee: boolean;
  fee_percent: string | number;
  fee_flat: string | number;
  fee_flat_waived_below: string | number | null;
  fee_cap: string | number | null;
  examples: { price: number; card: Breakdown; transfer: Breakdown }[];
};

const fieldClass = "w-full rounded-lg border border-[#0A1F1C]/12 px-3 py-2 text-[13.5px] outline-none focus:border-blue-500";
const naira = (n: number) => `₦${Number(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[12.5px] font-semibold text-[#0A1F1C]/70">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-[11.5px] leading-snug text-[#0A1F1C]/45">{hint}</span>}
      {error && <span className="mt-1 block text-[12px] text-[#B3401F]">{error}</span>}
    </label>
  );
}

/**
 * VAT percentage and payment-gateway (Paystack) fee policy. What is saved here
 * decides what every customer is charged at payment — see App\Support\PaymentCharges.
 * The examples under the form are computed by the server from the SAVED values.
 */
export default function PaymentChargesSettings({ settings, onClose }: { settings: ChargeSettings; onClose: () => void }) {
  const form = useForm({
    vat_enabled: settings.vat_enabled,
    vat_rate: String(settings.vat_rate ?? "7.5"),
    vat_label: settings.vat_label ?? "VAT",
    pass_gateway_fee: settings.pass_gateway_fee,
    fee_percent: String(settings.fee_percent ?? "1.5"),
    fee_flat: String(settings.fee_flat ?? "100"),
    fee_flat_waived_below: settings.fee_flat_waived_below == null ? "" : String(settings.fee_flat_waived_below),
    fee_cap: settings.fee_cap == null ? "" : String(settings.fee_cap),
  });

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    form.patch(route("admin.payments.update-charges"), { preserveScroll: true });
  }

  const e = form.errors as Record<string, string>;

  return (
    <Modal title="VAT & payment gateway fee" onClose={onClose} size="wide">
      <form onSubmit={submit} className="space-y-5">
        <section className="space-y-3">
          <h3 className="text-[13.5px] font-semibold text-[#0A1F1C]">VAT</h3>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={form.data.vat_enabled} onChange={(ev) => form.setData("vat_enabled", ev.target.checked)} />
            Add VAT to what customers pay
          </label>
          <div className="grid grid-cols-2 gap-3">
            <Field label="VAT rate (%)" error={e.vat_rate} hint="Added on top of the order's price.">
              <input type="number" step="0.01" min="0" max="100" value={form.data.vat_rate} onChange={(ev) => form.setData("vat_rate", ev.target.value)} className={fieldClass} />
            </Field>
            <Field label="Label shown to customers" error={e.vat_label}>
              <input type="text" maxLength={20} value={form.data.vat_label} onChange={(ev) => form.setData("vat_label", ev.target.value)} className={fieldClass} />
            </Field>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-[13.5px] font-semibold text-[#0A1F1C]">Payment gateway (Paystack) fee</h3>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" checked={form.data.pass_gateway_fee} onChange={(ev) => form.setData("pass_gateway_fee", ev.target.checked)} />
            Pass the card processing fee on to the customer
          </label>
          <p className="text-[11.5px] leading-snug text-[#0A1F1C]/50">
            Off: the business absorbs the fee. On: the fee is added to card payments (not bank transfers). Paystack also
            charges its fee on the amount added, so the total is worked out so you still receive the full price.
            Defaults are Paystack's Nigeria policy for local cards — 1.5% + ₦100, the ₦100 waived under ₦2,500, capped at
            ₦2,000. Update them if Paystack's pricing changes.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Percentage (%)" error={e.fee_percent}>
              <input type="number" step="0.01" min="0" max="20" value={form.data.fee_percent} onChange={(ev) => form.setData("fee_percent", ev.target.value)} className={fieldClass} />
            </Field>
            <Field label="Flat fee (₦)" error={e.fee_flat}>
              <input type="number" step="0.01" min="0" value={form.data.fee_flat} onChange={(ev) => form.setData("fee_flat", ev.target.value)} className={fieldClass} />
            </Field>
            <Field label="Flat fee waived below (₦)" error={e.fee_flat_waived_below} hint="Leave blank to always charge the flat fee.">
              <input type="number" step="0.01" min="0" value={form.data.fee_flat_waived_below} onChange={(ev) => form.setData("fee_flat_waived_below", ev.target.value)} className={fieldClass} />
            </Field>
            <Field label="Fee cap (₦)" error={e.fee_cap} hint="Leave blank or 0 for no cap.">
              <input type="number" step="0.01" min="0" value={form.data.fee_cap} onChange={(ev) => form.setData("fee_cap", ev.target.value)} className={fieldClass} />
            </Field>
          </div>
        </section>

        <button disabled={form.processing} className="w-full rounded-lg bg-[#373461] py-2 text-[13.5px] font-semibold text-white disabled:opacity-50">
          {form.processing ? "Saving…" : "Save charges"}
        </button>
      </form>

      <div className="mt-6">
        <h3 className="mb-2 text-[13.5px] font-semibold text-[#0A1F1C]">What customers pay (saved settings)</h3>
        <div className="overflow-x-auto rounded-xl border border-[#0A1F1C]/10">
          <table className="w-full text-left text-[12.5px]">
            <thead className="bg-[#0A1F1C]/[0.03] text-[11px] uppercase tracking-wide text-[#0A1F1C]/45">
              <tr>
                <th className="px-3 py-2">Order price</th>
                <th className="px-3 py-2">{settings.vat_label || "VAT"}</th>
                <th className="px-3 py-2">Card fee</th>
                <th className="px-3 py-2">Card total</th>
                <th className="px-3 py-2">Transfer total</th>
              </tr>
            </thead>
            <tbody>
              {settings.examples.map((x) => (
                <tr key={x.price} className="border-t border-[#0A1F1C]/8">
                  <td className="px-3 py-2">{naira(x.price)}</td>
                  <td className="px-3 py-2">{naira(x.card.vat)}</td>
                  <td className="px-3 py-2">{naira(x.card.fee)}</td>
                  <td className="px-3 py-2 font-semibold">{naira(x.card.total)}</td>
                  <td className="px-3 py-2">{naira(x.transfer.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Modal>
  );
}
