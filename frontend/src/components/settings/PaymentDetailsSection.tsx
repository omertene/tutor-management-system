import { useEffect, useState } from "react";
import { apiFetch, readErrorMessage } from "../../utils/api";
import { inputClassFull, labelClass, primaryButtonClass } from "../../constants/formStyles";
import type { PaymentDetails } from "../../types/payment";

const emptyDetails: PaymentDetails = {
    payeeName: "", bankName: "", bankBranch: "", bankAccount: "", bitPhone: "", payboxPhone: "",
};

/* Where students are told to send payments: Bit / Paybox numbers and bank account.
   The teacher fills in only the methods they accept - empty ones are hidden from students. */
export default function PaymentDetailsSection() {
    const [details, setDetails] = useState<PaymentDetails>(emptyDetails);
    const [errorMessage, setErrorMessage] = useState("");
    const [savedMessage, setSavedMessage] = useState("");
    /* the card shows the saved details; the inputs only appear after pressing edit */
    const [editing, setEditing] = useState(false);
    const [saved, setSaved] = useState<PaymentDetails>(emptyDetails);

    /* Loads the saved details once on mount (null fields become empty inputs) */
    useEffect(() => {
        async function load() {
            const response = await apiFetch(`/teacher/payment-details`);
            if (!response.ok) {
                setErrorMessage("טעינת פרטי התשלום נכשלה");
                return;
            }
            const loaded = (await response.json()) as PaymentDetails;
            const clean: PaymentDetails = {
                payeeName: loaded.payeeName ?? "", bankName: loaded.bankName ?? "",
                bankBranch: loaded.bankBranch ?? "", bankAccount: loaded.bankAccount ?? "",
                bitPhone: loaded.bitPhone ?? "", payboxPhone: loaded.payboxPhone ?? "",
            };
            setDetails(clean);
            setSaved(clean);
        }
        load();
    }, []);

    /* the "saved" notice goes away by itself */
    useEffect(() => {
        if (!savedMessage) return;
        const timer = setTimeout(() => setSavedMessage(""), 4000);
        return () => clearTimeout(timer);
    }, [savedMessage]);

    function setField(field: keyof PaymentDetails, value: string) {
        setSavedMessage("");
        setDetails((current) => ({ ...current, [field]: value }));
    }

    /* Saves everything in one request */
    async function handleSave() {
        setErrorMessage("");
        setSavedMessage("");

        const response = await apiFetch(`/teacher/payment-details`, {
            method: "PUT",
            body: JSON.stringify(details),
        });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "שמירת פרטי התשלום נכשלה"));
            return;
        }
        setSaved(details);
        setEditing(false);
        setSavedMessage("הפרטים נשמרו");
    }

    function startEditing() {
        setSavedMessage("");
        setErrorMessage("");
        setDetails(saved);
        setEditing(true);
    }

    function cancelEditing() {
        setErrorMessage("");
        setDetails(saved);
        setEditing(false);
    }

    /* one read-only row of the saved details; empty values read "not set" */
    function viewRow(label: string, value: string | null | undefined, ltr = false) {
        return (
            <div className="rounded-xl bg-slate-50 px-4 py-3">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                {value
                    ? <p dir={ltr ? "ltr" : undefined} className="mt-0.5 text-start text-sm font-semibold text-slate-900">{value}</p>
                    : <p className="mt-0.5 text-sm text-slate-400">לא הוגדר</p>}
            </div>
        );
    }

    /* numbers (phones, branch, account) are always typed left to right, but sit on the start side */
    function field(label: string, key: keyof PaymentDetails, ltr = false, extra?: React.ReactNode) {
        return (
            <div>
                <div className="flex min-h-5 items-center justify-between gap-2">
                    <label className={labelClass}>{label}</label>
                    {extra}
                </div>
                <input
                    value={details[key] ?? ""}
                    onChange={(e) => setField(key, e.target.value)}
                    dir={ltr ? "ltr" : undefined}
                    inputMode={ltr ? "numeric" : undefined}
                    className={`${inputClassFull} mt-1 ${ltr ? "text-end" : ""}`}
                />
            </div>
        );
    }

    /* Paybox and Bit are almost always the same phone number */
    const canCopyBit = details.bitPhone && details.bitPhone !== details.payboxPhone;

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">פרטי תשלום לתלמידים</h2>
            <p className="mt-1 text-sm text-slate-500">
                הפרטים שהתלמידים רואים במסך התשלומים כשהם רוצים להעביר כסף. אפשר למלא רק את השיטות שאתה מקבל, והשאר לא יוצגו.
            </p>

            {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

            {!editing ? (
                <>
                    <div className="mt-5 space-y-3">
                        {viewRow("שם המוטב", saved.payeeName)}
                        <div className="grid gap-3 sm:grid-cols-2">
                            {viewRow("מספר ביט", saved.bitPhone, true)}
                            {viewRow("מספר פייבוקס", saved.payboxPhone, true)}
                        </div>
                        {viewRow("שם הבנק", saved.bankName)}
                        <div className="grid gap-3 sm:grid-cols-2">
                            {viewRow("מספר סניף", saved.bankBranch, true)}
                            {viewRow("מספר חשבון", saved.bankAccount, true)}
                        </div>
                    </div>

                    <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                        {savedMessage && (
                            <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">&#10003; {savedMessage}</span>
                        )}
                        <button onClick={startEditing} className={primaryButtonClass}>עריכה</button>
                    </div>
                </>
            ) : (
                <>
                    <div className="mt-5 space-y-4">
                        {field("שם המוטב", "payeeName")}

                        <div className="grid gap-4 sm:grid-cols-2">
                            {field("מספר ביט", "bitPhone", true)}
                            {field("מספר פייבוקס", "payboxPhone", true, canCopyBit ? (
                                <button
                                    type="button"
                                    onClick={() => setField("payboxPhone", details.bitPhone ?? "")}
                                    className="text-xs font-semibold text-[#3249b0] hover:underline"
                                >
                                    זהה לביט
                                </button>
                            ) : undefined)}
                        </div>

                        {field("שם הבנק (למשל בנק הפועלים (12))", "bankName")}

                        <div className="grid gap-4 sm:grid-cols-2">
                            {field("מספר סניף", "bankBranch", true)}
                            {field("מספר חשבון", "bankAccount", true)}
                        </div>
                    </div>

                    <div className="mt-5 flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
                        <button
                            onClick={cancelEditing}
                            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                        >
                            ביטול
                        </button>
                        <button onClick={handleSave} className={`${primaryButtonClass} flex items-center gap-2`}>
                            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                                <path d="M17 21v-8H7v8M7 3v5h8" />
                            </svg>
                            שמירה
                        </button>
                    </div>
                </>
            )}
        </section>
    );
}
