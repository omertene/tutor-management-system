import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import StudentPicker from "../StudentPicker";
import ListPager from "../ListPager";
import PaymentRow from "./PaymentRow";
import { usePagination } from "../../hooks/usePagination";
import { inputClass, labelClass, primaryButtonClass } from "../../constants/formStyles";
import { methodLabels } from "../../types/payment";
import type { Debt, Payment, PaymentMethod } from "../../types/payment";
import type { Student } from "../../types";
import { whatsappDigits } from "../../utils/contact";
import { formatMoney } from "../../utils/money";
import { monthNames, todayDateString } from "../../utils/time";

/* The teacher's payments screen: summary cards, the record-payment form (it shows the chosen
   student's balance and can fill in the whole debt), every student's balance with quick
   actions, and the payment history with filters. */

const PAYMENTS_PER_PAGE = 10;

type Tab = "debts" | "all" | "history";

type TeacherPaymentsViewProps = {
    payments: Payment[];
    students: Student[];
    debts: Debt[];
    onCreate: (body: {
        studentId: number; amount: number; method: string; notes: string; paymentDate: string;
    }) => Promise<string | null>;
    onUpdate: (paymentId: number, body: {
        studentId: number; amount: number; method: string; notes: string; paymentDate: string;
    }) => Promise<string | null>;
    onCancel: (payment: Payment) => void;
    /* a student to start the form on (from the student file) */
    initialStudentId?: string;
    onError: (message: string) => void;
};

/* "2026-08" -> "אוגוסט 2026" */
function monthLabel(key: string): string {
    const [year, month] = key.split("-").map(Number);
    return `${monthNames[month - 1]} ${year}`;
}

const cardClass = "rounded-2xl border border-slate-200 bg-white shadow-sm";
const searchClass =
    "rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0]";

export default function TeacherPaymentsView({ payments, students, debts, onCreate, onUpdate, onCancel, onError, initialStudentId = "" }: TeacherPaymentsViewProps) {
    /* ---- record-payment form ---- */
    const [studentId, setStudentId] = useState(initialStudentId);
    const [amount, setAmount] = useState("");
    const [method, setMethod] = useState<PaymentMethod>("PAYBOX");
    const [notes, setNotes] = useState("");
    const [paymentDate, setPaymentDate] = useState(todayDateString());
    const [notice, setNotice] = useState("");
    const [flash, setFlash] = useState(false);
    const formRef = useRef<HTMLElement>(null);

    /* the "recorded" message fades after a few seconds */
    useEffect(() => {
        if (!notice) return;
        const timer = setTimeout(() => setNotice(""), 6000);
        return () => clearTimeout(timer);
    }, [notice]);

    const debtByStudent = new Map(debts.map((d) => [d.studentId, d]));
    const chosenDebt = studentId ? debtByStudent.get(Number(studentId)) : undefined;

    /* "Record payment" on a student's row: fills in the student and their whole debt, then jumps to the form */
    function prefillForm(id: number, debtAmount: number) {
        setStudentId(String(id));
        setAmount(debtAmount > 0 ? String(debtAmount) : "");
        setNotice("");
        onError("");
        formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        setFlash(true);
        setTimeout(() => setFlash(false), 900);
    }

    async function handleSubmit() {
        onError("");
        setNotice("");
        if (!studentId || !paymentDate) {
            onError("יש למלא את כל השדות");
            return;
        }

        const error = await onCreate({ studentId: Number(studentId), amount: Number(amount), method, notes, paymentDate });
        if (error) {
            onError(error);
            return;
        }

        const student = students.find((s) => String(s.id) === studentId);
        setNotice(`נרשם תשלום של ${formatMoney(Number(amount))}${student ? ` מ${student.firstName}` : ""}.`);
        setStudentId("");
        setAmount("");
        setMethod("PAYBOX");
        setNotes("");
        setPaymentDate(todayDateString());
    }

    /* ---- summary cards ---- */
    const owing = debts.filter((d) => d.debt > 0);
    const totalDebt = owing.reduce((sum, d) => sum + Number(d.debt), 0);
    const thisMonth = todayDateString().slice(0, 7);
    const dateOf = (p: Payment) => p.paymentDate ?? p.createdAt.slice(0, 10);
    const receivedThisMonth = payments.filter((p) => dateOf(p).startsWith(thisMonth));
    const receivedTotal = receivedThisMonth.reduce((sum, p) => sum + Number(p.amount), 0);

    /* ---- one list at a time: debts or payment history ---- */
    const [tab, setTab] = useState<Tab>("debts");
    const [search, setSearch] = useState("");
    const [methodFilter, setMethodFilter] = useState("ALL");
    const [monthFilter, setMonthFilter] = useState("ALL");
    const phoneByStudent = new Map(students.map((s) => [s.id, s.phone]));
    const query = search.trim().toLowerCase();

    const balanceRows = debts
        .filter((d) => tab === "all" || d.debt > 0)
        .filter((d) => !query || `${d.studentFirstName} ${d.studentLastName}`.toLowerCase().includes(query))
        .sort((a, b) => tab === "all"
            ? `${a.studentFirstName} ${a.studentLastName}`.localeCompare(`${b.studentFirstName} ${b.studentLastName}`, "he")
            : b.debt - a.debt);

    function reminderLink(d: Debt): string | null {
        const phone = phoneByStudent.get(d.studentId);
        if (!phone) return null;
        const text = `היי ${d.studentFirstName}, תזכורת קטנה: יתרה לתשלום על סך ${formatMoney(d.debt)}. תודה!`;
        return `https://wa.me/${whatsappDigits(phone)}?text=${encodeURIComponent(text)}`;
    }

    const months = Array.from(new Set(payments.map((p) => dateOf(p).slice(0, 7)))).sort().reverse();
    const history = payments
        .filter((p) => methodFilter === "ALL" || p.method === methodFilter)
        .filter((p) => monthFilter === "ALL" || dateOf(p).startsWith(monthFilter))
        .filter((p) => !query || `${p.studentFirstName} ${p.studentLastName}`.toLowerCase().includes(query))
        .sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || b.createdAt.localeCompare(a.createdAt));

    const balancePager = usePagination(balanceRows, PAYMENTS_PER_PAGE, `${query}|${tab}`);

    const { page, totalPages, visibleItems, setPage } = usePagination(
        history, PAYMENTS_PER_PAGE, `${search}|${methodFilter}|${monthFilter}`
    );

    function tabClass(selected: boolean) {
        return `rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
            selected ? "border-[#1e2a66] bg-[#1e2a66] text-white" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
        }`;
    }

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-3xl font-extrabold text-slate-900">תשלומים</h1>
            </div>

            {notice && (
                <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">{notice}</p>
            )}

            {/* summary */}
            <section className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className={`${cardClass} px-5 py-4`}>
                    <p className="text-sm font-semibold text-slate-500">סה״כ חובות פתוחים</p>
                    <p className={`mt-1 text-3xl font-extrabold ${totalDebt > 0 ? "text-rose-600" : "text-slate-900"}`}>{formatMoney(totalDebt)}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{owing.length === 1 ? "מתלמיד 1" : `מ-${owing.length} תלמידים`}</p>
                </div>
                <div className={`${cardClass} px-5 py-4`}>
                    <p className="text-sm font-semibold text-slate-500">התקבל החודש</p>
                    <p className="mt-1 text-3xl font-extrabold text-emerald-600">{formatMoney(receivedTotal)}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{receivedThisMonth.length} תשלומים נרשמו</p>
                </div>
            </section>

            {/* record payment - the screen's main action, right under the summary */}
            <section ref={formRef} className={`${cardClass} mt-4 p-5 transition-shadow ${flash ? "ring-4 ring-[#1e2a66]/20" : ""}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 pb-3">
                    <h2 className="text-lg font-extrabold text-slate-900">רישום תשלום חדש</h2>
                    <p className="text-xs text-slate-400">היתרה והמדדים מתעדכנים מיד עם הרישום</p>
                </div>
                <div className="mt-4 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                        <div className="flex min-h-5 items-center justify-between gap-2">
                            <label className={labelClass}>תלמיד *</label>
                            {chosenDebt && chosenDebt.debt > 0 && (
                                <span className="flex items-center gap-1.5">
                                    <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-700">חוב: {formatMoney(chosenDebt.debt)}</span>
                                    <button type="button" onClick={() => setAmount(String(chosenDebt.debt))} className="text-[11px] font-semibold text-[#3249b0] hover:underline">
                                        מלא סכום חוב
                                    </button>
                                </span>
                            )}
                            {chosenDebt && chosenDebt.debt < 0 && (
                                <span className="rounded-full border border-[#c7cdea] bg-[#eef1f8] px-2 py-0.5 text-[11px] font-bold text-[#1e2a66]">יתרת זכות: {formatMoney(Math.abs(chosenDebt.debt))}</span>
                            )}
                        </div>
                        <StudentPicker students={students} value={studentId} onChange={(id) => { setStudentId(id); setNotice(""); }} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <div className="flex min-h-5 items-center"><label className={labelClass}>סכום (₪) *</label></div>
                        <input type="number" min="1" placeholder="לדוגמה: 150" value={amount} onChange={(e) => setAmount(e.target.value)} className={inputClass} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>תאריך קבלה *</label>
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
                    <div className="flex flex-col gap-1 sm:col-span-2">
                        <label className={labelClass}>הערות (אופציונלי)</label>
                        <div className="flex flex-col gap-3 sm:flex-row">
                            <input placeholder="הערה..." value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass} sm:flex-1`} />
                            <button onClick={handleSubmit} disabled={!studentId || !amount || !paymentDate} className={primaryButtonClass}>
                                רישום תשלום
                            </button>
                        </div>
                    </div>
                </div>
            </section>

            {/* one list: debts, all students or history */}
            <section className={`${cardClass} mt-4 overflow-hidden`}>
                <div className="border-b border-slate-200 px-5 py-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <input
                            type="text"
                            placeholder="חיפוש לפי שם תלמיד..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${searchClass} min-w-48 flex-1`}
                        />
                        {tab === "history" && (
                            <>
                                <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} className={`${searchClass} bg-white`}>
                                    <option value="ALL">כל האמצעים</option>
                                    {Object.entries(methodLabels).map(([value, label]) => (
                                        <option key={value} value={value}>{label}</option>
                                    ))}
                                </select>
                                <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} className={`${searchClass} bg-white`}>
                                    <option value="ALL">כל החודשים</option>
                                    {months.map((key) => (
                                        <option key={key} value={key}>{monthLabel(key)}</option>
                                    ))}
                                </select>
                            </>
                        )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex gap-2">
                            <button onClick={() => setTab("debts")} className={tabClass(tab === "debts")}>
                                חובות<span className={`ms-1.5 ${tab === "debts" ? "text-white/70" : "text-slate-400"}`}>{owing.length}</span>
                            </button>
                            <button onClick={() => setTab("all")} className={tabClass(tab === "all")}>
                                כל התלמידים<span className={`ms-1.5 ${tab === "all" ? "text-white/70" : "text-slate-400"}`}>{debts.length}</span>
                            </button>
                            <button onClick={() => setTab("history")} className={tabClass(tab === "history")}>
                                היסטוריית תשלומים<span className={`ms-1.5 ${tab === "history" ? "text-white/70" : "text-slate-400"}`}>{payments.length}</span>
                            </button>
                        </div>
                    </div>
                </div>

                {tab !== "history" && (
                    <>
                        <div className="hidden grid-cols-[1.3fr_1fr_1fr_1.2fr_1.8fr] gap-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-500 md:grid">
                            <span>תלמיד</span><span>חויב</span><span>שולם</span><span>יתרה</span><span className="text-end">פעולות</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {balanceRows.length === 0 && (
                                <p className="px-4 py-10 text-center text-sm text-slate-500">
                                    {query ? "לא נמצאו תלמידים." : tab === "all" ? "אין תלמידים עדיין." : "אין חובות פתוחים."}
                                </p>
                            )}
                            {balancePager.visibleItems.map((d) => {
                                const reminder = d.debt > 0 ? reminderLink(d) : null;
                                return (
                                    <div key={d.studentId} className="grid grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-3.5 md:grid-cols-[1.3fr_1fr_1fr_1.2fr_1.8fr]">
                                        <Link to={`/teacher/students/${d.studentId}`} className="col-span-2 text-sm font-bold text-slate-900 hover:text-[#3249b0] hover:underline md:col-span-1">{d.studentFirstName} {d.studentLastName}</Link>
                                        <span className="text-sm text-slate-600"><span className="text-slate-400 md:hidden">חויב: </span>{formatMoney(d.totalOwed)}</span>
                                        <span className="text-sm text-slate-600"><span className="text-slate-400 md:hidden">שולם: </span>{formatMoney(d.totalPaid)}</span>
                                        <span>
                                            {d.debt > 0 ? (
                                                <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-bold text-rose-700">חוב {formatMoney(d.debt)}</span>
                                            ) : d.debt < 0 ? (
                                                <span className="rounded-full border border-[#c7cdea] bg-[#eef1f8] px-2.5 py-0.5 text-xs font-bold text-[#1e2a66]">יתרת זכות {formatMoney(Math.abs(d.debt))}</span>
                                            ) : (
                                                <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">₪0</span>
                                            )}
                                        </span>
                                        <span className="col-span-2 flex items-center gap-2 md:col-span-1 md:justify-end">
                                            {reminder && (
                                                <a
                                                    href={reminder}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                                                >
                                                    תזכורת וואטסאפ
                                                </a>
                                            )}
                                            <button
                                                onClick={() => prefillForm(d.studentId, d.debt)}
                                                className={d.debt > 0
                                                    ? "rounded-xl bg-[#1e2a66] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#18214f]"
                                                    : "rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"}
                                            >
                                                רישום תשלום
                                            </button>
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </>
                )}

                {tab === "history" && (
                    <>
                        <div className="hidden grid-cols-[1fr_1.3fr_1.1fr_1fr_1.4fr_auto] gap-x-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-500 md:grid">
                            <span>סכום</span><span>תלמיד</span><span>אמצעי תשלום</span><span>תאריך קבלה</span><span>הערה</span><span className="w-[7.5rem] text-end">פעולות</span>
                        </div>
                        <div className="divide-y divide-slate-100">
                            {visibleItems.length === 0 && (
                                <p className="px-4 py-10 text-center text-sm text-slate-500">
                                    {payments.length === 0 ? "אין תשלומים עדיין." : "לא נמצאו תשלומים התואמים לסינון."}
                                </p>
                            )}
                            {visibleItems.map((payment) => (
                                <PaymentRow key={payment.id} payment={payment} students={students} onSave={onUpdate} onCancel={onCancel} />
                            ))}
                        </div>
                    </>
                )}
            </section>

            {tab !== "history" && balanceRows.length > PAYMENTS_PER_PAGE && (
                <ListPager
                    page={balancePager.page}
                    totalPages={balancePager.totalPages}
                    totalItems={balanceRows.length}
                    perPage={PAYMENTS_PER_PAGE}
                    onChange={balancePager.setPage}
                />
            )}

            {tab === "history" && history.length > PAYMENTS_PER_PAGE && (
                <ListPager page={page} totalPages={totalPages} totalItems={history.length} perPage={PAYMENTS_PER_PAGE} onChange={setPage} />
            )}

        </>
    );
}
