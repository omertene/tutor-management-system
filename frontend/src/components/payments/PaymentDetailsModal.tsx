import { useState } from "react";
import Modal from "../Modal";
import { formatMoney } from "../../utils/money";
import type { PaymentDetails } from "../../types/payment";

type PaymentDetailsModalProps = {
    details: PaymentDetails;
    /* Amount the student still owes; the banner is hidden when it's zero or less */
    debt: number;
    onClose: () => void;
};

/* One "label: value [copy]" line */
function DetailRow({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
    const [copied, setCopied] = useState(false);

    /* Copies the value; if the browser blocks clipboard access nothing happens (the value is still readable) */
    async function handleCopy() {
        try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {
            /* clipboard unavailable (e.g. insecure context) - the student can still select the text */
        }
    }

    return (
        <div className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-sm text-slate-500">{label}</span>
            <span className="flex items-center gap-3">
                <span dir={ltr ? "ltr" : undefined} className="font-semibold text-slate-900 select-all">{value}</span>
                <button
                    onClick={handleCopy}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 transition-colors"
                >
                    {copied ? "הועתק ✓" : "העתק"}
                </button>
            </span>
        </div>
    );
}

type Tab = "APPS" | "BANK";

/* The teacher's payment details, shown only for the methods the teacher filled in.
   With both kinds available the student switches between Bit/Paybox and bank transfer. */
export default function PaymentDetailsModal({ details, debt, onClose }: PaymentDetailsModalProps) {
    const hasApps = Boolean(details.bitPhone || details.payboxPhone);
    const hasBank = Boolean(details.bankAccount);
    const [tab, setTab] = useState<Tab>(hasApps ? "APPS" : "BANK");

    return (
        <Modal title="פרטי העברה לתשלום" onClose={onClose}>
            {debt > 0 && (
                <div className="mb-4 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                    <span className="text-sm font-medium text-amber-800">יתרה לתשלום</span>
                    <span className="text-lg font-bold text-amber-800">{formatMoney(debt)}</span>
                </div>
            )}

            {hasApps && hasBank && (
                <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
                    {([["APPS", "ביט / פייבוקס"], ["BANK", "העברה בנקאית"]] as [Tab, string][]).map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => setTab(key)}
                            className={`rounded-lg py-2 text-sm font-medium transition-colors ${
                                tab === key ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600 hover:text-slate-900"
                            }`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-slate-50 px-4">
                {details.payeeName && <DetailRow label="שם המוטב" value={details.payeeName} />}

                {tab === "APPS" && hasApps && (
                    <>
                        {details.bitPhone && <DetailRow label="ביט" value={details.bitPhone} ltr />}
                        {details.payboxPhone && <DetailRow label="פייבוקס" value={details.payboxPhone} ltr />}
                    </>
                )}

                {tab === "BANK" && hasBank && (
                    <>
                        {details.bankName && <DetailRow label="בנק" value={details.bankName} />}
                        {details.bankBranch && <DetailRow label="סניף" value={details.bankBranch} ltr />}
                        {details.bankAccount && <DetailRow label="מספר חשבון" value={details.bankAccount} ltr />}
                    </>
                )}
            </div>

            <div className="mt-5 flex justify-start">
                <button
                    onClick={onClose}
                    className="rounded-full bg-slate-100 px-5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 transition-colors"
                >
                    סגור
                </button>
            </div>
        </Modal>
    );
}
