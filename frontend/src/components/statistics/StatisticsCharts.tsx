import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
import { SubjectIcon } from "../SubjectChip";
import { formatMoney } from "../../utils/money";
import { formatHours, monthNames } from "../../utils/time";
import type { MonthlyTrend, SubjectPerformance } from "../../types/statistics";

/* The two visual cards on the statistics page: the 12-month bar chart and the per-subject split
   (a distribution bar with the numbers underneath). */

const COLORS = { billed: "#1e2a66", received: "#fbbf24", axis: "#64748b" };

/* one color per subject, used by both the bar segment and the dot in its row */
const SUBJECT_COLORS = ["#1e2a66", "#fbbf24", "#f5b895", "#a5b4fc", "#86efac", "#94a3b8"];

const cardClass = "rounded-2xl border border-slate-200 bg-white shadow-sm";

/* "2026, 8" -> "אוג׳ '26" */
function monthLabel(year: number, month: number): string {
    return `${monthNames[month - 1]} '${String(year).slice(2)}`;
}

type TooltipRow = { payload: { label: string; billed: number; received: number; hours: number } };

/* Hover box: both money figures, and the hours of that month as a small line */
function TrendTooltip({ active, payload }: { active?: boolean; payload?: TooltipRow[] }) {
    if (!active || !payload || payload.length === 0) return null;
    const row = payload[0].payload;
    return (
        <div dir="rtl" className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm shadow-md">
            <p className="mb-1 font-bold text-slate-900">{row.label}</p>
            <p style={{ color: COLORS.billed }} className="font-semibold">חיובים: {formatMoney(row.billed)}</p>
            <p className="font-semibold text-amber-700">תשלומים שהתקבלו: {formatMoney(row.received)}</p>
            <p className="mt-1 text-xs text-slate-500">{formatHours(row.hours)} שעות הוראה</p>
        </div>
    );
}

type MonthlyChartCardProps = {
    monthlyTrend: MonthlyTrend[];
    /* true when one subject is selected, so the chart can warn that
       its revenue series is filtered while income received isn't */
    subjectFilterActive: boolean;
};

export function MonthlyChartCard({ monthlyTrend, subjectFilterActive }: MonthlyChartCardProps) {
    /* months before the first activity are cut away, but at least the last 6 are always shown */
    const firstActive = monthlyTrend.findIndex((row) => Number(row.revenue) > 0 || Number(row.incomeReceived) > 0 || row.hours > 0);
    const startIndex = Math.max(0, Math.min(firstActive === -1 ? monthlyTrend.length : firstActive, monthlyTrend.length - 6));
    const data = monthlyTrend.slice(startIndex).map((row) => ({
        label: monthLabel(row.year, row.month),
        billed: row.revenue,
        received: row.incomeReceived,
        hours: row.hours,
    }));

    return (
        <section className={`${cardClass} h-full p-5`}>
            <h2 className="text-base font-extrabold text-slate-900">ביצועים חודשיים</h2>
            {subjectFilterActive && (
                <p className="mt-1 text-xs text-slate-400">החיובים מסוננים לפי המקצוע שנבחר; התשלומים שהתקבלו מכסים תמיד את כל המקצועות.</p>
            )}
            <div dir="ltr" className="mt-3">
                <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: COLORS.axis }} />
                        <YAxis tick={{ fontSize: 11, fill: COLORS.axis }} />
                        <Tooltip content={<TrendTooltip />} cursor={{ fill: "#f1f5f9" }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar dataKey="billed" name="חיובים" fill={COLORS.billed} radius={[3, 3, 0, 0]} />
                        <Bar dataKey="received" name="תשלומים שהתקבלו" fill={COLORS.received} radius={[3, 3, 0, 0]} />
                    </BarChart>
                </ResponsiveContainer>
            </div>
        </section>
    );
}

export function SubjectBreakdownCard({ subjectBreakdown }: { subjectBreakdown: SubjectPerformance[] }) {
    const total = subjectBreakdown.reduce((sum, row) => sum + Number(row.totalRevenue), 0);

    return (
        <section className={`${cardClass} h-full overflow-hidden`}>
            <h2 className="px-5 py-4 text-base font-extrabold text-slate-900">פילוח לפי מקצוע</h2>

            {subjectBreakdown.length === 0 ? (
                <p className="border-t border-slate-100 px-5 py-10 text-center text-sm text-slate-500">אין נתונים בטווח הזה.</p>
            ) : (
                <>
                    {/* the split of income between subjects */}
                    <div className="px-5 pb-4">
                        <div className="flex h-6 overflow-hidden rounded-full bg-slate-100">
                            {subjectBreakdown.map((row, index) => {
                                const pct = total > 0 ? (Number(row.totalRevenue) / total) * 100 : 0;
                                return (
                                    <div
                                        key={row.subjectName}
                                        style={{ width: `${pct}%`, backgroundColor: SUBJECT_COLORS[index % SUBJECT_COLORS.length] }}
                                        title={`${row.subjectName} ${Math.round(pct)}%`}
                                    />
                                );
                            })}
                        </div>
                    </div>

                    <div className="divide-y divide-slate-100 border-t border-slate-100">
                        {subjectBreakdown.map((row, index) => {
                            const pct = total > 0 ? Math.round((Number(row.totalRevenue) / total) * 100) : 0;
                            return (
                                <div key={row.subjectName} className="px-5 py-3">
                                    <div className="flex items-center justify-between gap-3">
                                        <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                                            <span className="h-3 w-3 rounded-full" style={{ backgroundColor: SUBJECT_COLORS[index % SUBJECT_COLORS.length] }} />
                                            <SubjectIcon name={row.subjectName} className="h-4 w-4 text-slate-500" />
                                            {row.subjectName}
                                        </span>
                                        <span className="text-sm font-bold text-slate-900">{formatMoney(row.totalRevenue)} <span className="text-xs font-semibold text-slate-400">({pct}%)</span></span>
                                    </div>
                                    <p className="mt-0.5 ps-5 text-xs text-slate-500">
                                        {row.lessonCount} {row.lessonCount === 1 ? "שיעור" : "שיעורים"} · {formatHours(row.totalHours)} שעות
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </section>
    );
}
