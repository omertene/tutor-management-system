import { useEffect, useState } from "react";
import ListPager from "../ListPager";
import PaymentDetailsModal from "./PaymentDetailsModal";
import { useLessons } from "../../hooks/useLessons";
import { usePagination } from "../../hooks/usePagination";
import { apiFetch } from "../../utils/api";
import { formatMoney } from "../../utils/money";
import { formatShortDateString, formatTimeOfDay } from "../../utils/time";
import { hasPaymentDetails, methodLabels } from "../../types/payment";
import type { Debt, Payment, PaymentDetails } from "../../types/payment";

const PAYMENTS_PER_PAGE = 10;

type YearFilter = "ALL" | "THIS_YEAR" | "LAST_YEAR";
const yearTabs: { key: YearFilter; label: string }[] = [
    { key: "ALL", label: "הכל" },
    { key: "THIS_YEAR", label: "השנה" },
    { key: "LAST_YEAR", label: "שנה שעברה" },
];

type StudentPaymentsViewProps = {
    payments: Payment[];
    ownDebt: Debt | null;
};

const cardClass = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";

/* The student's payments screen: three summary cards (balance, total paid, last payment),
   the payment history, and - when the teacher has filled them in - the details for paying. */
export default function StudentPaymentsView({ payments, ownDebt }: StudentPaymentsViewProps) {
    const [details, setDetails] = useState<PaymentDetails | null>(null);
    const [showDetails, setShowDetails] = useState(false);
    const [hourlyRate, setHourlyRate] = useState<number | null>(null);
    const [yearFilter, setYearFilter] = useState<YearFilter>("ALL");
    const [showBreakdown, setShowBreakdown] = useState(false);
    const { lessons } = useLessons("STUDENT");

    /* A failed request just hides the "payment details" button */
    useEffect(() => {
        async function loadDetails() {
            const response = await apiFetch(`/student/payment-details`);
            if (response.ok) setDetails((await response.json()) as PaymentDetails);
        }
        async function loadRate() {
            const response = await apiFetch(`/student/me`);
            if (response.ok) setHourlyRate(Number(((await response.json()) as { hourlyRate: number }).hourlyRate));
        }
        loadDetails();
        loadRate();
    }, []);

    const thisYear = new Date().getFullYear();
    const sorted = [...payments]
        .filter((payment) => {
            if (yearFilter === "ALL") return true;
            const year = Number(payment.paymentDate.slice(0, 4));
            return yearFilter === "THIS_YEAR" ? year === thisYear : year === thisYear - 1;
        })
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const lastPayment = [...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))[0];
    const { page, totalPages, visibleItems, setPage } = usePagination(sorted, PAYMENTS_PER_PAGE, yearFilter);

    const debt = ownDebt ? Number(ownDebt.debt) : 0;

    /* What the balance is made of: payments are counted against the oldest lessons first, so the
       lessons left over (the most recent ones) are the ones still owed. A lesson only partly
       covered shows just the part that's left. */
    const owedLessons = (() => {
        let remainingPaid = ownDebt ? Number(ownDebt.totalPaid) : 0;
        const result: { id: number; date: string; startTime: string; subjectName: string; price: number; owed: number }[] = [];
        const completed = lessons
            .filter((lesson) => lesson.status === "COMPLETED")
            .sort((a, b) => (a.date + a.startTime).localeCompare(b.date + b.startTime));
        for (const lesson of completed) {
            const price = Number(lesson.priceAtBooking);
            if (remainingPaid >= price) {
                remainingPaid -= price;
                continue;
            }
            result.push({ id: lesson.id, date: lesson.date, startTime: lesson.startTime, subjectName: lesson.subjectName, price, owed: price - remainingPaid });
            remainingPaid = 0;
        }
        return result.reverse();
    })();
    const canShowDetails = hasPaymentDetails(details);

    return (
        <>
            <h1 className="text-2xl font-semibold text-slate-900">תשלומים</h1>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {ownDebt && (
                    <div className={cardClass}>
                        <p className="text-sm font-medium text-slate-500">יתרה לתשלום</p>
                        <p className={`mt-2 text-3xl font-bold ${debt > 0 ? "text-amber-700" : "text-emerald-600"}`}>{formatMoney(debt > 0 ? debt : 0)}</p>
                        <div className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-400">
                            {debt > 0 ? (
                                <button onClick={() => setShowBreakdown(!showBreakdown)} className="font-semibold text-[#27377d] hover:underline">
                                    {showBreakdown ? "הסתרת הפירוט" : "מה כלול ביתרה?"}
                                </button>
                            ) : (
                                "הכל שולם ✓"
                            )}
                        </div>
                        {canShowDetails && debt > 0 && (
                            <button
                                onClick={() => setShowDetails(true)}
                                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-[#1e2a66] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#18214f] transition-colors"
                            >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <path d="M13 2L4 14h7l-1 8 9-12h-7z" />
                                </svg>
                                לתשלום מהיר (ביט / פייבוקס)
                            </button>
                        )}
                    </div>
                )}

                <div className={cardClass}>
                    <p className="text-sm font-medium text-slate-500">תשלום אחרון שהתקבל</p>
                    {lastPayment ? (
                        <>
                            <p className="mt-2 text-3xl font-bold text-emerald-600">{formatMoney(lastPayment.amount)}</p>
                            <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-sm font-medium text-slate-700">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                {formatShortDateString(lastPayment.paymentDate)}
                                <span className="font-normal text-slate-500">&middot; {methodLabels[lastPayment.method]}</span>
                            </p>
                        </>
                    ) : (
                        <p className="mt-3 text-sm text-slate-400">עדיין לא התקבלו תשלומים.</p>
                    )}
                </div>

                {hourlyRate !== null && (
                    <div className={cardClass}>
                        <p className="text-sm font-medium text-slate-500">תעריף שיעור</p>
                        <p className="mt-2 text-3xl font-bold text-slate-900">{formatMoney(hourlyRate)}</p>
                        <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-400">לשיעור (60 דק׳)</p>
                    </div>
                )}
            </div>

            {showBreakdown && debt > 0 && (
                <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    <h2 className="border-b border-slate-100 px-5 py-3 text-base font-extrabold text-slate-900">השיעורים שכלולים ביתרה</h2>
                    {owedLessons.map((lesson) => (
                        <div key={lesson.id} className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 first:border-t-0">
                            <div className="min-w-0">
                                <p className="truncate text-[15px] font-semibold text-slate-900">{lesson.subjectName}</p>
                                <p className="text-sm text-slate-500">
                                    {formatShortDateString(lesson.date)} &middot; <span dir="ltr" className="inline-block">{formatTimeOfDay(lesson.startTime)}</span>
                                </p>
                            </div>
                            <div className="shrink-0 text-end text-[15px] font-semibold text-slate-900">
                                {formatMoney(lesson.owed)}
                                {lesson.owed < lesson.price && <span className="block text-xs font-normal text-slate-500">שולם חלקית</span>}
                            </div>
                        </div>
                    ))}
                    <p className="border-t border-slate-100 bg-slate-50 px-5 py-2.5 text-xs text-slate-500">
                        התשלומים שהתקבלו מקוזזים מהשיעורים הוותיקים קודם.
                    </p>
                </section>
            )}

            <section className="mt-8">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                        היסטוריית תשלומים
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">{payments.length}</span>
                    </h2>
                    <div className="inline-flex rounded-xl bg-slate-200/70 p-1 text-sm">
                        {yearTabs.map(({ key, label }) => (
                            <button
                                key={key}
                                onClick={() => setYearFilter(key)}
                                className={`rounded-lg px-3.5 py-1 font-medium transition-colors ${
                                    yearFilter === key ? "bg-white text-slate-900 shadow-sm" : "text-slate-600 hover:text-slate-900"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {visibleItems.length === 0 && (
                        <p className="px-4 py-8 text-center text-sm text-slate-500">{payments.length === 0 ? "אין תשלומים עדיין." : "אין תשלומים בתקופה הזאת."}</p>
                    )}

                    {visibleItems.map((payment) => (
                        <div key={payment.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5">
                            <div className="w-28 shrink-0">
                                <p className="text-lg font-extrabold text-slate-900">{formatMoney(payment.amount)}</p>
                                <p className="text-sm text-slate-500">{formatShortDateString(payment.paymentDate)}</p>
                            </div>
                            <span className="flex-1" />
                            <div className="flex items-center gap-2">
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                                    התקבל &#10003;
                                </span>
                                <span className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700">
                                    {methodLabels[payment.method]}
                                </span>
                            </div>
                        </div>
                    ))}
                </div>

                {sorted.length > PAYMENTS_PER_PAGE && (
                    <ListPager page={page} totalPages={totalPages} totalItems={sorted.length} perPage={PAYMENTS_PER_PAGE} onChange={setPage} />
                )}
            </section>

            {showDetails && details && (
                <PaymentDetailsModal details={details} debt={debt} onClose={() => setShowDetails(false)} />
            )}
        </>
    );
}
