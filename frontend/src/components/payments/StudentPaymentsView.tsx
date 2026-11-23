import { useEffect, useState } from "react";
import ListPager from "../ListPager";
import PaymentDetailsModal from "./PaymentDetailsModal";
import { usePagination } from "../../hooks/usePagination";
import { apiFetch } from "../../utils/api";
import { formatMoney } from "../../utils/money";
import { formatShortDateString } from "../../utils/time";
import { hasPaymentDetails, methodLabels } from "../../types/payment";
import type { Debt, Payment, PaymentDetails } from "../../types/payment";

const PAYMENTS_PER_PAGE = 10;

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

    const sorted = [...payments].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const lastPayment = [...payments].sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))[0];
    const { page, totalPages, visibleItems, setPage } = usePagination(sorted, PAYMENTS_PER_PAGE);

    const debt = ownDebt ? Number(ownDebt.debt) : 0;
    const canShowDetails = hasPaymentDetails(details);

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-2xl font-semibold text-slate-900">תשלומים</h1>
                {canShowDetails && (
                    <button
                        onClick={() => setShowDetails(true)}
                        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 transition-colors"
                    >
                        פרטי העברה (ביט / פייבוקס)
                    </button>
                )}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-3">
                {ownDebt && (
                    <div className={`${cardClass} border-s-4 ${debt > 0 ? "border-s-amber-400" : "border-s-emerald-400"}`}>
                        <p className="text-sm font-medium text-slate-500">יתרה לתשלום</p>
                        <p className="mt-2 text-3xl font-bold text-slate-900">{formatMoney(debt > 0 ? debt : 0)}</p>
                        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                            <span className="text-slate-400">{debt > 0 ? "מצב חשבון נוכחי" : "הכל שולם ✓"}</span>
                            {canShowDetails && (
                                <button onClick={() => setShowDetails(true)} className="font-medium text-indigo-600 hover:text-indigo-700">
                                    פרטי העברה &larr;
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <div className={cardClass}>
                    <p className="text-sm font-medium text-slate-500">תשלום אחרון שהתקבל</p>
                    {lastPayment ? (
                        <>
                            <p className="mt-2 text-3xl font-bold text-emerald-600">{formatMoney(lastPayment.amount)}</p>
                            <p className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 text-sm font-medium text-slate-700">
                                {formatShortDateString(lastPayment.paymentDate)}
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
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

            <section className="mt-8">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold text-slate-900">
                    היסטוריית תשלומים
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-600">{payments.length}</span>
                </h2>

                <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                    {visibleItems.length === 0 && (
                        <p className="px-4 py-8 text-center text-sm text-slate-500">אין תשלומים עדיין.</p>
                    )}

                    {visibleItems.map((payment) => (
                        <div key={payment.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">✓</div>
                                <div>
                                    <p className="font-semibold text-slate-900">{formatMoney(payment.amount)}</p>
                                    <p className="text-sm text-slate-500">{formatShortDateString(payment.paymentDate)}</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className="rounded-full border border-sky-100 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-700">
                                    {methodLabels[payment.method]}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">
                                    <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                    התקבל
                                </span>
                            </div>
                        </div>
                    ))}
                </div>

                {payments.length > PAYMENTS_PER_PAGE && (
                    <ListPager page={page} totalPages={totalPages} totalItems={payments.length} perPage={PAYMENTS_PER_PAGE} onChange={setPage} />
                )}
            </section>

            {showDetails && details && (
                <PaymentDetailsModal details={details} debt={debt} onClose={() => setShowDetails(false)} />
            )}
        </>
    );
}
