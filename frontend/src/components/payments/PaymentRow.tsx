import { formatMoney } from "../../utils/money";
import { useEffect, useRef, useState } from "react";
import { inputClass, labelClass, primaryButtonClass, smallSecondaryButtonClass } from "../../constants/formStyles";
import { formatDateTimeString, formatShortDateString, todayDateString } from "../../utils/time";
import { methodLabels } from "../../types/payment";
import type { Payment, PaymentMethod } from "../../types/payment";
import type { Student } from "../../types";

/* One row of the teacher's payment history: amount, student, method, date, note and the actions.
   Editing opens an inline panel under the row, and cancelling asks for an explained confirmation.
   Draft values live here (not on the page) so editing one row doesn't affect another. */

type PaymentRowProps = {
    payment: Payment;
    students: Student[];
    onSave: (paymentId: number, body: {
        studentId: number; amount: number; method: string; notes: string; paymentDate: string;
    }) => Promise<string | null>;
    onCancel: (payment: Payment) => void;
};

export default function PaymentRow({ payment, students, onSave, onCancel }: PaymentRowProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [studentId, setStudentId] = useState(String(payment.studentId));
    const [amount, setAmount] = useState(String(payment.amount));
    const [method, setMethod] = useState<PaymentMethod>(payment.method);
    const [notes, setNotes] = useState(payment.notes ?? "");
    const [paymentDate, setPaymentDate] = useState(payment.paymentDate ?? todayDateString());
    const [errorMessage, setErrorMessage] = useState("");
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirmingCancel, setConfirmingCancel] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    /* closes the "..." menu on a click anywhere outside it */
    useEffect(() => {
        if (!menuOpen) return;
        function onDown(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [menuOpen]);

    /* Resets the draft fields back to the payment's current values and opens the edit panel */
    function startEdit() {
        setStudentId(String(payment.studentId));
        setAmount(String(payment.amount));
        setMethod(payment.method);
        setNotes(payment.notes ?? "");
        setPaymentDate(payment.paymentDate ?? todayDateString());
        setErrorMessage("");
        setConfirmingCancel(false);
        setIsEditing(true);
    }

    /* Sends the edited fields and closes the panel if it worked */
    async function handleSave() {
        setErrorMessage("");
        const error = await onSave(payment.id, {
            studentId: Number(studentId),
            amount: Number(amount),
            method,
            notes,
            paymentDate,
        });

        if (error) {
            setErrorMessage(error);
            return;
        }
        setIsEditing(false);
    }

    /* True if the payment's student got deactivated since, so isn't in the list */
    const studentMissingFromList = Boolean(studentId) && !students.some((s) => String(s.id) === studentId);

    return (
        <div className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-3.5 md:grid-cols-[1fr_1.3fr_1.1fr_1fr_1.4fr_auto]">
            <span className="text-[15px] font-extrabold text-slate-900">{formatMoney(payment.amount)}</span>
            <span className="text-sm font-semibold text-slate-800">
                {payment.studentFirstName} {payment.studentLastName}
            </span>
            <span>
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                    {methodLabels[payment.method] ?? payment.method}
                </span>
            </span>
            <span className="text-sm text-slate-500">
                {payment.paymentDate ? formatShortDateString(payment.paymentDate) : formatDateTimeString(payment.createdAt)}
            </span>
            <span className="min-w-0 truncate text-xs text-slate-500" title={payment.notes || undefined}>
                {payment.notes || "—"}
            </span>
            <div className="flex items-center justify-end gap-1">
                <button onClick={startEdit} className={smallSecondaryButtonClass}>עריכה</button>
                <div ref={menuRef} className="relative">
                    <button
                        onClick={() => setMenuOpen((v) => !v)}
                        aria-label="פעולות נוספות"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-slate-500 hover:bg-slate-100"
                    >
                        &#8942;
                    </button>
                    {menuOpen && (
                        <div className="absolute end-0 top-9 z-10 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                            <button
                                onClick={() => { setMenuOpen(false); setIsEditing(false); setConfirmingCancel(true); }}
                                className="block w-full px-4 py-2 text-start text-sm text-rose-600 hover:bg-rose-50"
                            >
                                ביטול תשלום
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {confirmingCancel && (
                <div className="col-span-full flex flex-wrap items-center gap-2 text-sm text-rose-700">
                    <span className="w-full">
                        <b className="font-bold">לבטל את התשלום?</b> הביטול ישנה גם את היתרה של {payment.studentFirstName} וגם את סך מה שהתקבל החודש.
                    </span>
                    <button
                        onClick={() => { setConfirmingCancel(false); onCancel(payment); }}
                        className="rounded-full border border-rose-300 bg-rose-50 px-3.5 py-1 font-semibold hover:bg-rose-100"
                    >
                        כן, לבטל תשלום
                    </button>
                    <button
                        onClick={() => setConfirmingCancel(false)}
                        className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50"
                    >
                        חזרה
                    </button>
                </div>
            )}

            {isEditing && (
                <div className="col-span-full flex flex-wrap items-end gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    {errorMessage && <p className="w-full text-sm text-red-600">{errorMessage}</p>}

                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>תלמיד</label>
                        <select value={studentId} onChange={(e) => setStudentId(e.target.value)} className={inputClass}>
                            {/* disabled - just shows who the payment belongs to */}
                            {studentMissingFromList && (
                                <option value={studentId} disabled>
                                    {payment.studentFirstName} {payment.studentLastName} (לא פעיל)
                                </option>
                            )}
                            {students.map((student) => (
                                <option key={student.id} value={student.id}>
                                    {student.firstName} {student.lastName}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>סכום</label>
                        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${inputClass} w-28`} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>תאריך קבלה</label>
                        <input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={inputClass} />
                    </div>

                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>אמצעי תשלום</label>
                        <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className={inputClass}>
                            {Object.entries(methodLabels).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex min-w-[160px] flex-1 flex-col gap-1">
                        <label className={labelClass}>הערות</label>
                        <input value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} w-full`} />
                    </div>

                    <button
                        onClick={handleSave}
                        disabled={!studentId || !amount || !paymentDate}
                        className={primaryButtonClass}
                    >
                        שמירת שינויים
                    </button>
                    <button onClick={() => setIsEditing(false)} className={smallSecondaryButtonClass}>
                        ביטול
                    </button>
                </div>
            )}
        </div>
    );
}
