import { formatMoney } from "../utils/money";
import NavBar from "../components/NavBar";
import { MonthlyChartCard, SubjectBreakdownCard } from "../components/statistics/StatisticsCharts";
import { PaymentMethodsCard, TopStudentsCard } from "../components/statistics/StatisticsTables";
import { useStatistics } from "../hooks/useStatistics";
import { formatHours } from "../utils/time";
import { teacherLinks } from "../constants/navLinks";
import type { RangePreset } from "../types/statistics";

/* The teacher's statistics dashboard: quick ranges and a subject filter, four KPI cards with
   how they moved against the previous period, then the charts and tables. */

const cardClass = "rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm";

/* % change from the previous period; null when there is nothing to compare against */
function percentChange(current: number, previous: number): number | null {
    if (previous <= 0) return null;
    return Math.round(((current - previous) / previous) * 100);
}

/* "▲ +14% מהחודש הקודם" - green for up, rose for down; invert for numbers where up is bad */
function TrendBadge({ text, direction, invert = false }: { text: string; direction: "up" | "down" | "same"; invert?: boolean }) {
    const good = direction === "same" ? null : (direction === "up") !== invert;
    const style = good === null
        ? "bg-slate-100 text-slate-600"
        : good ? "bg-emerald-100 text-emerald-800" : "bg-rose-100 text-rose-700";
    const arrow = direction === "up" ? "▲" : direction === "down" ? "▼" : "•";
    return <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${style}`}>{arrow} {text}</span>;
}

function directionOf(value: number): "up" | "down" | "same" {
    return value > 0 ? "up" : value < 0 ? "down" : "same";
}

function StatisticsPage() {
    const {
        statistics, subjects, errorMessage,
        preset, setPreset,
        customMonth, setCustomMonth,
        subjectId, setSubjectId,
        compareLabel,
    } = useStatistics();

    const year = new Date().getFullYear();
    const presets: { key: RangePreset; label: string }[] = [
        { key: "month", label: "החודש" },
        { key: "lastMonth", label: "חודש קודם" },
        { key: "quarter", label: "רבעון" },
        { key: "year", label: `שנה (${year})` },
        { key: "all", label: "הכל" },
    ];

    function chipClass(selected: boolean) {
        return `rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
            selected ? "border-[#1e2a66] bg-[#1e2a66] text-white" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
        }`;
    }

    const previous = statistics?.previousPeriod ?? null;
    const planned = statistics ? statistics.totalLessons + statistics.canceledLessons : 0;
    const cancelRate = planned > 0 && statistics ? Math.round((statistics.canceledLessons / planned) * 100) : null;
    const previousPlanned = previous ? previous.totalLessons + previous.canceledLessons : 0;
    const previousCancelRate = previous && previousPlanned > 0 ? Math.round((previous.canceledLessons / previousPlanned) * 100) : null;
    const collectedPct = statistics && Number(statistics.totalRevenue) > 0
        ? Math.round((Number(statistics.incomeReceived) / Number(statistics.totalRevenue)) * 100)
        : null;

    const revenueChange = statistics && previous ? percentChange(Number(statistics.totalRevenue), Number(previous.totalRevenue)) : null;
    const receivedChange = statistics && previous ? percentChange(Number(statistics.incomeReceived), Number(previous.incomeReceived)) : null;
    const hoursDiff = statistics && previous && previous.totalHours > 0 ? Math.round((statistics.totalHours - previous.totalHours) * 10) / 10 : null;
    const cancelDiff = cancelRate !== null && previousCancelRate !== null ? cancelRate - previousCancelRate : null;

    const isEmpty = statistics !== null && statistics.totalLessons === 0 && statistics.canceledLessons === 0;

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-6xl px-4 py-8">
                <h1 className="text-3xl font-extrabold text-slate-900">סטטיסטיקה</h1>

                {/* range and subject */}
                <div className="mt-5 flex flex-wrap items-center gap-2">
                    {presets.map((item) => (
                        <button key={item.key} onClick={() => setPreset(item.key)} className={chipClass(preset === item.key)}>{item.label}</button>
                    ))}
                    <label className={`${chipClass(preset === "custom")} relative cursor-pointer`}>
                        {preset === "custom" && customMonth ? customMonth.split("-").reverse().join("/") : "חודש מסוים"}
                        <input
                            type="month"
                            value={customMonth}
                            onChange={(e) => { setCustomMonth(e.target.value); if (e.target.value) setPreset("custom"); }}
                            className="absolute inset-0 cursor-pointer opacity-0"
                            aria-label="בחירת חודש"
                        />
                    </label>

                    <select
                        value={subjectId}
                        onChange={(e) => setSubjectId(e.target.value)}
                        className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#3249b0]"
                    >
                        <option value="">כל המקצועות</option>
                        {subjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>{subject.name}</option>
                        ))}
                    </select>
                </div>

                {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

                {isEmpty && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c7cdea] bg-[#eef1f8] px-5 py-3">
                        <p className="text-sm font-semibold text-[#27377d]">אין שיעורים שהושלמו בטווח הזה.</p>
                        {preset === "month" && (
                            <button onClick={() => setPreset("lastMonth")} className="rounded-full bg-[#1e2a66] px-4 py-1.5 text-sm font-semibold text-white hover:bg-[#18214f]">
                                הצגת נתוני חודש קודם
                            </button>
                        )}
                    </div>
                )}

                {statistics && (
                    <>
                        {/* the four KPI cards */}
                        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                            <div className={cardClass}>
                                <p className="text-sm font-semibold text-slate-500">סך הכנסות</p>
                                <p className="mt-1 text-3xl font-extrabold text-slate-900">{formatMoney(statistics.totalRevenue)}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    {revenueChange !== null && <TrendBadge text={`${revenueChange > 0 ? "+" : ""}${revenueChange}% ${compareLabel}`} direction={directionOf(revenueChange)} />}
                                </div>
                                <p className="mt-1 text-xs text-slate-500">הכנסה משיעורים שהושלמו</p>
                            </div>

                            <div className={cardClass}>
                                <p className="text-sm font-semibold text-slate-500">הכנסה שהתקבלה</p>
                                <p className="mt-1 text-3xl font-extrabold text-slate-900">{formatMoney(statistics.incomeReceived)}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    {receivedChange !== null && <TrendBadge text={`${receivedChange > 0 ? "+" : ""}${receivedChange}% ${compareLabel}`} direction={directionOf(receivedChange)} />}
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    {collectedPct !== null ? `התקבל מול חויב: ${collectedPct}%` : "סכומים ששולמו בפועל"}
                                </p>
                            </div>

                            <div className={cardClass}>
                                <p className="text-sm font-semibold text-slate-500">שעות ושיעורים</p>
                                <p className="mt-1 text-3xl font-extrabold text-slate-900">
                                    {formatHours(statistics.totalHours)} <span className="text-lg font-semibold text-slate-400">שעות</span>
                                </p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    {hoursDiff !== null && <TrendBadge text={`${hoursDiff > 0 ? "+" : ""}${hoursDiff} שעות ${compareLabel}`} direction={directionOf(hoursDiff)} />}
                                </div>
                                <p className="mt-1 text-xs text-slate-500">{statistics.totalLessons === 1 ? "שיעור אחד" : `${statistics.totalLessons} שיעורים`}</p>
                            </div>

                            <div className={cardClass}>
                                <p className="text-sm font-semibold text-slate-500">שיעורי ביטולים</p>
                                <p className="mt-1 text-3xl font-extrabold text-slate-900">{cancelRate !== null ? `${cancelRate}%` : "—"}</p>
                                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                    {cancelDiff !== null && <TrendBadge text={`${cancelDiff > 0 ? "+" : ""}${cancelDiff} נק׳ ${compareLabel}`} direction={directionOf(cancelDiff)} invert />}
                                </div>
                                <p className="mt-1 text-xs text-slate-500">
                                    {planned > 0 ? `${statistics.canceledLessons} מתוך ${planned} שיעורים בוטלו` : "אין שיעורים בטווח הזה"}
                                </p>
                            </div>
                        </div>

                        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.8fr_1fr]">
                            <MonthlyChartCard monthlyTrend={statistics.monthlyTrend} subjectFilterActive={subjectId !== ""} />
                            <SubjectBreakdownCard subjectBreakdown={statistics.subjectBreakdown} />
                        </div>

                        <div className="mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[1.8fr_1fr]">
                            <TopStudentsCard topStudents={statistics.topStudents} totalRevenue={Number(statistics.totalRevenue)} />
                            <PaymentMethodsCard paymentMethods={statistics.paymentMethods} />
                        </div>
                    </>
                )}
            </main>
        </div>
    );
}

export default StatisticsPage;
