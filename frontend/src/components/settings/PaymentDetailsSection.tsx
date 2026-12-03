import { useEffect, useState } from "react";
import { apiFetch, readErrorMessage } from "../../utils/api";
import { inputClassFull, labelClass, primaryButtonClass, cardClass } from "../../constants/formStyles";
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

    /* Loads the saved details once on mount (null fields become empty inputs) */
    useEffect(() => {
        async function load() {
            const response = await apiFetch(`/teacher/payment-details`);
            if (!response.ok) {
                setErrorMessage("טעינת פרטי התשלום נכשלה");
                return;
            }
            const loaded = (await response.json()) as PaymentDetails;
            setDetails({
                payeeName: loaded.payeeName ?? "", bankName: loaded.bankName ?? "",
                bankBranch: loaded.bankBranch ?? "", bankAccount: loaded.bankAccount ?? "",
                bitPhone: loaded.bitPhone ?? "", payboxPhone: loaded.payboxPhone ?? "",
            });
        }
        load();
    }, []);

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
        setSavedMessage("הפרטים נשמרו");
    }

    function field(label: string, key: keyof PaymentDetails, ltr = false) {
        return (
            <div>
                <label className={labelClass}>{label}</label>
                <input
                    value={details[key] ?? ""}
                    onChange={(e) => setField(key, e.target.value)}
                    dir={ltr ? "ltr" : undefined}
                    className={`${inputClassFull} mt-1 ${ltr ? "text-end" : ""}`}
                />
            </div>
        );
    }

    return (
        <div className="mt-8">
            <h2 className="text-lg font-semibold text-slate-900 mb-1">פרטי תשלום לתלמידים</h2>
            <p className="text-sm text-slate-500 mb-4">
                הפרטים שהתלמידים רואים במסך התשלומים כשהם רוצים להעביר כסף. אפשר למלא רק את השיטות שאתה מקבל, והשאר לא יוצגו.
            </p>

            {errorMessage && <p className="text-sm text-red-600 mb-3">{errorMessage}</p>}

            <div className={`${cardClass} space-y-5`}>
                {field("שם המוטב", "payeeName")}

                <div className="grid gap-4 sm:grid-cols-2">
                    {field("מספר ביט", "bitPhone", true)}
                    {field("מספר פייבוקס", "payboxPhone", true)}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                    {field("שם הבנק (למשל בנק הפועלים (12))", "bankName")}
                    {field("מספר סניף", "bankBranch", true)}
                    {field("מספר חשבון", "bankAccount", true)}
                </div>

                <div className="flex items-center gap-3">
                    <button onClick={handleSave} className={primaryButtonClass}>שמירה</button>
                    {savedMessage && <span className="text-sm text-emerald-600">{savedMessage}</span>}
                </div>
            </div>
        </div>
    );
}
