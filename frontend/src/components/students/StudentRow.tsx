import { formatMoney } from "../../utils/money";
import { useEffect, useRef, useState } from "react";
import { apiFetch, readErrorMessage } from "../../utils/api";
import { validatePhoneField, validateHourlyRateField } from "../../utils/fieldValidation";
import { whatsappDigits } from "../../utils/contact";
import type { Student } from "../../types";

const editInputClass = "rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#3249b0]";
const rowButtonClass = "px-3.5 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors";

type StudentRowProps = {
    student: Student;
    debt: number;
    onSaved: (updated: Student) => void;
    onError: (message: string) => void;
    onOpenCredentials: (student: Student) => void;
    onToggleActive: (student: Student) => void;
};

/* One row of the roster that doubles as its own inline edit form. Draft
   values live here (not on the page) so only this row re-renders while
   editing, and opening a second row can't inherit half-typed values. */
export default function StudentRow({
    student, debt, onSaved, onError, onOpenCredentials, onToggleActive,
}: StudentRowProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [firstName, setFirstName] = useState(student.firstName);
    const [lastName, setLastName] = useState(student.lastName);
    const [phone, setPhone] = useState(student.phone ?? "");
    const [hourlyRate, setHourlyRate] = useState(String(student.hourlyRate));
    const [educationLevel, setEducationLevel] = useState(student.educationLevel ?? "");
    const [notes, setNotes] = useState(student.notes ?? "");

    /* Resets the draft fields back to the student's current values and opens the edit form */
    function startEdit() {
        setFirstName(student.firstName);
        setLastName(student.lastName);
        setPhone(student.phone ?? "");
        setHourlyRate(String(student.hourlyRate));
        setEducationLevel(student.educationLevel ?? "");
        setNotes(student.notes ?? "");
        setIsEditing(true);
    }

    /* Validates the form and saves the student's updated info */
    async function handleSave() {
        onError("");

        if (!firstName.trim() || !lastName.trim()) {
            onError("שם פרטי ושם משפחה הם שדות חובה");
            return;
        }

        const fieldError = validatePhoneField(phone) || validateHourlyRateField(hourlyRate);
        if (fieldError) {
            onError(fieldError);
            return;
        }

        try {
            const response = await apiFetch(`/teacher/students/${student.id}`, {
                method: "PUT",
                body: JSON.stringify({
                    firstName, lastName, phone,
                    hourlyRate: Number(hourlyRate),
                    educationLevel, notes,
                }),
            });

            if (!response.ok) {
                onError(await readErrorMessage(response, "עדכון התלמיד נכשל"));
                return;
            }

            onSaved((await response.json()) as Student);
            setIsEditing(false);
        } catch {
            onError("אין חיבור לשרת. נסו שוב.");
        }
    }

    if (isEditing) {
        return (
            <div className="bg-slate-50 px-5 py-4">
                <div className="flex flex-wrap gap-2 items-center">
                    <input placeholder="שם פרטי" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={`${editInputClass} w-32`} />
                    <input placeholder="שם משפחה" value={lastName} onChange={(e) => setLastName(e.target.value)} className={`${editInputClass} w-32`} />
                    <input placeholder="טלפון" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${editInputClass} w-32`} />
                    <input placeholder="מחיר לשעה" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} className={`${editInputClass} w-24`} />
                    <input placeholder="רמת לימוד" value={educationLevel} onChange={(e) => setEducationLevel(e.target.value)} className={`${editInputClass} w-32`} />
                    <input placeholder="הערות" value={notes} onChange={(e) => setNotes(e.target.value)} className={`${editInputClass} w-40`} />
                    <button
                        onClick={handleSave}
                        className="px-3 py-1.5 rounded-lg bg-[#1e2a66] text-white text-sm font-medium hover:bg-[#18214f] transition-colors"
                    >
                        שמירה
                    </button>
                    <button onClick={() => setIsEditing(false)} className={rowButtonClass}>
                        ביטול
                    </button>
                </div>
            </div>
        );
    }

    const whatsappHref = student.phone ? `https://wa.me/${whatsappDigits(student.phone)}` : null;

    return (
        <div className={`grid grid-cols-1 gap-3 px-5 py-4 md:grid-cols-[1.2fr_1.4fr_auto] md:items-center md:gap-6 ${student.active ? "" : "opacity-70"}`}>
            {/* student + notes */}
            <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15px] font-extrabold text-slate-900">
                        {student.firstName} {student.lastName}
                    </span>
                    {student.educationLevel && (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                            {student.educationLevel}
                        </span>
                    )}
                </div>
                {student.notes && <p className="mt-0.5 truncate text-xs text-slate-500">{student.notes}</p>}
            </div>

            {/* account state + contact */}
            <div className="flex flex-col items-start gap-1.5 md:items-end">
                <div className="flex flex-wrap items-center gap-1.5">
                    {debt > 0 && (
                        <span className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-700">
                            חוב: {formatMoney(debt)}
                        </span>
                    )}
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {formatMoney(student.hourlyRate)} לשעה
                    </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    <span dir="ltr" className="inline-block">{student.email}</span>
                    {student.phone && (
                        <span className="flex items-center gap-1.5">
                            {whatsappHref && (
                                <a
                                    href={whatsappHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    aria-label="שליחת הודעה בוואטסאפ"
                                    className="flex h-6 w-6 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                >
                                    <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="currentColor"><path d="M4 4h16v12H8l-4 4V4Z" /></svg>
                                </a>
                            )}
                            <span dir="ltr" className="inline-block">{student.phone}</span>
                        </span>
                    )}
                </div>
            </div>

            {/* actions */}
            <div className="flex items-center gap-1 md:justify-end">
                <button onClick={startEdit} className={rowButtonClass}>עריכה</button>
                <RowMenu
                    items={[
                        { label: "פרטי התחברות", onClick: () => onOpenCredentials(student) },
                        { label: student.active ? "השבתה" : "הפעלה מחדש", onClick: () => onToggleActive(student) },
                    ]}
                />
            </div>
        </div>
    );
}

/* The "⋮" overflow menu for the rarely used row actions */
function RowMenu({ items }: { items: { label: string; onClick: () => void }[] }) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;
        function onDown(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
        }
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [open]);

    return (
        <div ref={ref} className="relative">
            <button
                onClick={() => setOpen((v) => !v)}
                aria-label="פעולות נוספות"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-slate-500 hover:bg-slate-100"
            >
                &#8942;
            </button>
            {open && (
                <div className="absolute end-0 top-9 z-20 min-w-36 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                    {items.map((item) => (
                        <button
                            key={item.label}
                            onClick={() => { setOpen(false); item.onClick(); }}
                            className="block w-full px-4 py-2 text-start text-sm text-slate-700 hover:bg-slate-50"
                        >
                            {item.label}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
