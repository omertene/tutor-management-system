import { formatTimeOfDay } from "../../utils/time";
import type { DashboardLesson } from "../../types/dashboard";

/* Dashboard panel: today's lessons (the one happening now is highlighted) and a
   short line for tomorrow. */

type UpcomingLessonsPanelProps = {
    todaysLessons: DashboardLesson[];
    tomorrowsLessons: DashboardLesson[];
};

/* True while "now" is between the lesson's start and end */
function isHappeningNow(lesson: DashboardLesson): boolean {
    const now = Date.now();
    const start = new Date(`${lesson.date}T${lesson.startTime}`).getTime();
    const end = new Date(`${lesson.date}T${lesson.endTime}`).getTime();
    return now >= start && now < end;
}

export default function UpcomingLessonsPanel({ todaysLessons, tomorrowsLessons }: UpcomingLessonsPanelProps) {
    return (
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="px-5 pt-4 pb-3">
                <h2 className="text-base font-extrabold text-slate-900">היום</h2>
            </div>
            <div>
                {todaysLessons.length === 0 && (
                    <p className="border-t border-slate-100 px-5 py-5 text-sm text-slate-500">אין שיעורים היום.</p>
                )}
                {todaysLessons.map((lesson) => {
                    const now = isHappeningNow(lesson);
                    return (
                        <div key={lesson.id} className={`flex items-center gap-3 border-t border-slate-100 px-5 py-3 ${now ? "bg-[#eef1ff]" : ""}`}>
                            <span dir="ltr" className={`w-[52px] shrink-0 text-start text-[15px] ${now ? "font-bold text-[#1e2a66]" : "font-medium text-slate-600"}`}>
                                {formatTimeOfDay(lesson.startTime)}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[15px] font-semibold text-slate-900">
                                    {lesson.studentFirstName} {lesson.studentLastName}
                                </p>
                                <p className="text-xs text-slate-500">{lesson.subjectName}</p>
                            </div>
                            {now && <span className="rounded-full bg-[#1e2a66] px-2.5 py-0.5 text-xs font-semibold text-white">עכשיו</span>}
                        </div>
                    );
                })}
            </div>

            <div className="border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
                {tomorrowsLessons.length === 0 ? (
                    "מחר: אין שיעורים"
                ) : (
                    <>
                        <span className="font-semibold text-slate-700">מחר:</span>{" "}
                        {tomorrowsLessons.map((lesson, index) => (
                            <span key={lesson.id}>
                                {index > 0 && " · "}
                                <span dir="ltr" className="inline-block">{formatTimeOfDay(lesson.startTime)}</span> {lesson.studentFirstName}
                            </span>
                        ))}
                    </>
                )}
            </div>
        </div>
    );
}
