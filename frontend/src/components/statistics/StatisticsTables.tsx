import { Link } from "react-router-dom";
import { formatMoney } from "../../utils/money";
import { methodLabels } from "../../types/payment";
import type { MethodAmount, StudentPerformance } from "../../types/statistics";

/* The two lower cards on the statistics page: top students (with their share of income) and how the
   money arrived (by payment method). */

const cardClass = "rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden";
const thClass = "px-5 py-2.5 text-xs font-semibold text-slate-500";

export function TopStudentsCard({ topStudents, totalRevenue }: { topStudents: StudentPerformance[]; totalRevenue: number }) {
    return (
        <section className={cardClass}>
            <h2 className="px-5 py-4 text-base font-extrabold text-slate-900">תלמידים מובילים</h2>
            <table className="w-full text-sm">
                <thead>
                    <tr className="bg-slate-50 text-start">
                        <th className={`${thClass} text-start`}>תלמיד</th>
                        <th className={`${thClass} text-end`}>שיעורים</th>
                        <th className={`${thClass} text-end`}>סך חיוב</th>
                        <th className={`${thClass} text-end`}>נתח מההכנסות</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                    {topStudents.length === 0 && (
                        <tr><td colSpan={4} className="px-5 py-8 text-center text-slate-500">אין שיעורים שהושלמו בטווח הזה.</td></tr>
                    )}
                    {topStudents.slice(0, 5).map((row) => {
                        const share = totalRevenue > 0 ? Math.round((Number(row.totalBilled) / totalRevenue) * 100) : 0;
                        return (
                            <tr key={row.studentId}>
                                <td className="px-5 py-3 font-bold text-slate-900">
                                    <Link to={`/teacher/students/${row.studentId}`} className="hover:text-[#3249b0] hover:underline">{row.firstName} {row.lastName}</Link>
                                </td>
                                <td className="px-5 py-3 text-end text-slate-700">{row.lessonCount}</td>
                                <td className="px-5 py-3 text-end font-semibold text-slate-900">{formatMoney(row.totalBilled)}</td>
                                <td className="px-5 py-3 text-end">
                                    <span className="font-bold text-slate-900">{share}%</span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </section>
    );
}

export function PaymentMethodsCard({ paymentMethods }: { paymentMethods: MethodAmount[] }) {
    const total = paymentMethods.reduce((sum, row) => sum + Number(row.total), 0);

    return (
        <section className={cardClass}>
            <div className="flex items-baseline justify-between px-5 py-4">
                <h2 className="text-base font-extrabold text-slate-900">אמצעי תשלום</h2>
                {total > 0 && <span className="text-xs text-slate-400">התקבלו {formatMoney(total)}</span>}
            </div>
            {paymentMethods.length === 0 ? (
                <p className="border-t border-slate-100 px-5 py-8 text-center text-sm text-slate-500">לא התקבלו תשלומים בטווח הזה.</p>
            ) : (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                    {paymentMethods.map((row) => {
                        const pct = total > 0 ? Math.round((Number(row.total) / total) * 100) : 0;
                        return (
                            <div key={row.method} className="px-5 py-3">
                                <div className="flex items-center justify-between gap-3">
                                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-bold text-slate-700">{methodLabels[row.method]}</span>
                                    <span className="text-sm font-bold text-slate-900">
                                        {formatMoney(row.total)} <span className="text-xs font-semibold text-slate-400">({pct}%) · {row.paymentCount} {row.paymentCount === 1 ? "תשלום" : "תשלומים"}</span>
                                    </span>
                                </div>
                                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100">
                                    <div className="h-full rounded-full bg-[#1e2a66]" style={{ width: `${pct}%` }} />
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
