import { ResponsiveContainer, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend } from "recharts";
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
    /* the chosen range, "YYYY-MM-DD" - the chart follows it */
    rangeStart: string;
    rangeEnd: string;
    /* true when one subject is selected, so the chart can warn that
       its revenue series is filtered while income received isn't */
    subjectFilterActive: boolean;
};

/* position of a month on one line, so months compare across years */
const monthIndex = (year: number, month: number) => year * 12 + (month - 1);
const dateMonthIndex = (date: string) => monthIndex(Number(date.slice(0, 4)), Number(date.slice(5, 7)));

export function MonthlyChartCard({ monthlyTrend, rangeStart, rangeEnd, subjectFilterActive }: MonthlyChartCardProps) {
    const startIdx = dateMonthIndex(rangeStart);
    const endIdx = dateMonthIndex(rangeEnd);
    const inRange = monthlyTrend.filter((row) => {
        const idx = monthIndex(row.year, row.month);
        return idx >= startIdx && idx <= endIdx;
    });

    /* A range of several months shows exactly those months. A single month alone would be one lonely
       pair of bars, so it is shown as the last 6 months with the chosen month standing out. */
    let shown: MonthlyTrend[];
    let highlighted: number | null = null;
    if (inRange.length >= 2) {
        /* "all time" starts at year 2000: months before the first activity are cut, keeping at least 6 */
        const firstActive = inRange.findIndex((row) => Number(row.revenue) > 0 || Number(row.incomeReceived) > 0 || row.hours > 0);
        const from = Math.max(0, Math.min(firstActive === -1 ? inRange.length : firstActive, inRange.length - 6));
        shown = inRange.slice(from);
    } else if (inRange.length === 1) {
        const at = monthlyTrend.indexOf(inRange[0]);
        shown = monthlyTrend.slice(Math.max(0, at - 5), at + 1);
        highlighted = monthIndex(inRange[0].year, inRange[0].month);
    } else {
        shown = monthlyTrend.slice(-6);
    }

    const data = shown.map((row) => ({
        label: monthLabel(row.year, row.month),
        billed: row.revenue,
        received: row.incomeReceived,
        hours: row.hours,
        faded: highlighted !== null && monthIndex(row.year, row.month) !== highlighted,
    }));

    return (
        <section className={`${cardClass} h-full p-5`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-extrabold text-slate-900">ביצועים חודשיים</h2>
                {highlighted !== null && <span className="text-xs text-slate-400">החודש שנבחר מודגש, והחודשים שלפניו להשוואה</span>}
            </div>
            {subjectFilterActive && (
                <p className="mt-1 text-xs text-slate-400">החיובים מסוננים לפי המקצוע שנבחר; התשלומים שהתקבלו מכסים תמיד את כל המקצועות.</p>
            )}
            <div dir="ltr" className="mt-3">
                <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }} barGap={3} barCategoryGap="30%">
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: COLORS.axis }} tickLine={false} />
                        <YAxis tick={{ fontSize: 11, fill: COLORS.axis }} tickLine={false} axisLine={false} />
                        <Tooltip content={<TrendTooltip />} cursor={{ fill: "#f1f5f9" }} />
                        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(value) => <span className="text-slate-600">{value}</span>} />
                        <Bar dataKey="billed" name="חיובים" fill={COLORS.billed} radius={[3, 3, 0, 0]} maxBarSize={28}>
                            {data.map((row) => <Cell key={row.label} fillOpacity={row.faded ? 0.3 : 1} />)}
                        </Bar>
                        <Bar dataKey="received" name="תשלומים שהתקבלו" fill={COLORS.received} radius={[3, 3, 0, 0]} maxBarSize={28}>
                            {data.map((row) => <Cell key={row.label} fillOpacity={row.faded ? 0.3 : 1} />)}
                        </Bar>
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
