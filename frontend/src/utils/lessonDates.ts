import { dayLabels } from "./time";

/* "2026-11-27" -> "יום ו׳, 27 בנובמבר" */
export function longLessonDate(date: string): string {
    const d = new Date(`${date}T00:00:00`);
    return `יום ${dayLabels[d.getDay()]}, ${d.toLocaleDateString("he-IL", { day: "numeric", month: "long" })}`;
}

/* "2026-12-10" -> "ד׳ 10.12" */
export function shortLessonDate(date: string): string {
    const d = new Date(`${date}T00:00:00`);
    return `${dayLabels[d.getDay()]} ${d.getDate()}.${d.getMonth() + 1}`;
}

/* "היום" / "מחר" / "בעוד יומיים" / "בעוד N ימים" for a lesson within the next week, otherwise
   nothing (the date itself is already shown) */
export function relativeDayLabel(date: string, maxDays = 7): string | null {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const lessonDay = new Date(`${date}T00:00:00`);
    const diff = Math.round((lessonDay.getTime() - today.getTime()) / 86400000);
    if (diff === 0) return "היום";
    if (diff === 1) return "מחר";
    if (diff === 2) return "בעוד יומיים";
    if (diff >= 3 && diff <= maxDays) return `בעוד ${diff} ימים`;
    return null;
}
