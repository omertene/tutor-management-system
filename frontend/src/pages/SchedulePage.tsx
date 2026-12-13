import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMediaQuery } from "../hooks/useMediaQuery";
import NavBar from "../components/NavBar";
import WeekGrid from "../components/WeekGrid";
import ScheduleRulesModal from "../components/ScheduleRulesModal";
import ChooseActionModal from "../components/schedule/ChooseActionModal";
import BookLessonModal, { draftForExistingLesson, draftForNewLesson } from "../components/schedule/BookLessonModal";
import type { LessonDraft } from "../components/schedule/BookLessonModal";
import { OverrideFormModal, ViewOverrideModal, draftForExistingOverride, draftForNewOverride } from "../components/schedule/OverrideModals";
import type { OverrideDraft } from "../components/schedule/OverrideModals";
import TeacherLessonModal from "../components/schedule/TeacherLessonModal";
import { useTeacherSchedule } from "../hooks/useTeacherSchedule";
import { useDragSelect } from "../hooks/useDragSelect";
import type { ScheduleOverride, TeacherLesson } from "../types/schedule";
import { teacherLinks } from "../constants/navLinks";
import { ROW_HEIGHT, dayLabels, days, minutesSinceMidnight, timeToMinutes, toDateString } from "../utils/time";
import {
    dayDateString,
    getRuleOnlyCoverageQuarters,
    hourToTime,
    intersectSegments,
    isRangeCoveredByRule,
    mergeSegments,
    overlaps,
    ruleCoverageBackground,
    ruleSegmentsForWeekday,
    segmentTime,
    subtractSegments,
    toPositionedBlock,
} from "../utils/availability";
import type { Segment } from "../utils/availability";

/* Lesson colors follow what the teacher has to do next: an upcoming lesson is dark navy, a lesson
   whose time passed but was not yet marked is amber (it still needs a decision), a completed one is
   a pale quiet blue, clearly different from the dark upcoming ones */
const upcomingLessonStyle = "bg-[#1e2a66] hover:bg-[#18214f] text-white";
const needsMarkingLessonStyle = "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300";
const completedLessonStyle = "bg-[#e3e7f5] hover:bg-[#d3d9ee] text-[#3a4580] border border-[#c7cdea]";

/* Unavailable time (outside the weekly rules): diagonal stripes, like the student's grid */
const hatchStyle = { backgroundImage: "repeating-linear-gradient(135deg,#f8fafc,#f8fafc 6px,#eef2f7 6px,#eef2f7 12px)" };
/* A blocked override: red stripes */
const blockedHatchStyle = { backgroundImage: "repeating-linear-gradient(135deg,#fff1f2,#fff1f2 6px,#ffe4e6 6px,#ffe4e6 12px)" };

/* The range a click or drag resolved to, which the choose-action popup acts on */
type SelectedRange = {
    date: string;
    startTime: string;
    endTime: string;
    isUnavailable: boolean;
};

/* The teacher's weekly schedule: availability rules as the grid background,
   overrides and lessons as blocks on top, click or drag a cell to add a lesson
   or override */
function SchedulePage() {
    const navigate = useNavigate();
    const {
        weekDates, hours,
        hourStart, hourEnd, setHourStart, setHourEnd,
        goToPreviousWeek, goToNextWeek, goToCurrentWeek, isCurrentWeek,
        scheduleRules, setScheduleRules, scheduleOverrides, lessons, students, subjects,
        now,
        errorMessage,
        saveLesson, saveOverride, saveNotes, updateLessonPrice,
        completeLesson, cancelLesson, deleteOverride,
    } = useTeacherSchedule();

    const [showRulesModal, setShowRulesModal] = useState(false);
    const [selectedRange, setSelectedRange] = useState<SelectedRange | null>(null);
    const [lessonDraft, setLessonDraft] = useState<LessonDraft | null>(null);
    const [overrideDraft, setOverrideDraft] = useState<OverrideDraft | null>(null);
    const [viewingOverride, setViewingOverride] = useState<ScheduleOverride | null>(null);
    const [viewingLesson, setViewingLesson] = useState<TeacherLesson | null>(null);

    /* On a phone the week is too wide, so it shows one day at a time with a day picker */
    const isPhone = useMediaQuery("(max-width: 639px)");
    const [pickedDay, setPickedDay] = useState<number | null>(null);

    const todayDayIndex = weekDates.findIndex((date) => toDateString(date) === toDateString(now));
    const phoneDay = pickedDay ?? (todayDayIndex !== -1 ? todayDayIndex : 0);
    const nowMinutes = minutesSinceMidnight(now);
    const nowLineTop = ((nowMinutes - hourStart * 60) / 60) * ROW_HEIGHT;
    const showNowLine = todayDayIndex !== -1 && nowMinutes >= hourStart * 60 && nowMinutes <= hourEnd * 60;

    /* Whether any part of this hour cell is covered by an override or a lesson -
       so the plain background cell isn't clickable underneath an existing block */
    function isCellCoveredByOverride(dayIndex: number, hour: number): boolean {
        const dateStr = dayDateString(weekDates, dayIndex);
        const cellStart = hour * 60;
        const cellEnd = cellStart + 60;

        const overridden = scheduleOverrides.some(
            (override) => override.date === dateStr && overlaps(override, cellStart, cellEnd)
        );

        const hasLesson = lessons.some(
            (lesson) => lesson.date === dateStr && overlaps(lesson, cellStart, cellEnd)
        );

        return overridden || hasLesson;
    }

    /* Extends [startHour, hour] to the widest contiguous run of cells sharing the
       same availability as the starting cell, so a drag across mixed cells
       doesn't include time the teacher didn't intend to select */
    function clampRangeToUniformAvailability(dayIndex: number, startHour: number, hour: number): [number, number] {
        const startAvailable = isRangeCoveredByRule(dayIndex, startHour, startHour + 1, scheduleRules);
        const lo = Math.min(startHour, hour);
        const hi = Math.max(startHour, hour);

        let rangeStart = startHour;
        let rangeEnd = startHour;
        for (let h = startHour; h >= lo; h--) {
            if (isRangeCoveredByRule(dayIndex, h, h + 1, scheduleRules) !== startAvailable || isCellCoveredByOverride(dayIndex, h)) break;
            rangeStart = h;
        }
        for (let h = startHour; h <= hi; h++) {
            if (isRangeCoveredByRule(dayIndex, h, h + 1, scheduleRules) !== startAvailable || isCellCoveredByOverride(dayIndex, h)) break;
            rangeEnd = h;
        }
        return [rangeStart, rangeEnd + 1];
    }

    /* Opens the choose-action popup for a resolved range - offers "Add
       availability" only where the backend would accept it (no rule overlaps),
       "Block this time" only where some rule does overlap */
    function openPopupForRange(dayIndex: number, startHour: number, endHour: number) {
        openPopupForMinutes(dayIndex, startHour * 60, endHour * 60, hourToTime(startHour), hourToTime(endHour));
    }

    /* Same, for an exact minute range (the free part left next to a lesson that does not
       end on the hour). startTime/endTime are the labels shown and sent on. */
    function openPopupForMinutes(dayIndex: number, startMinutes: number, endMinutes: number, startTime: string, endTime: string) {
        const isUnavailable = !(scheduleRules.some(
            (rule) => rule.dayOfWeek === days[dayIndex] && overlaps(rule, startMinutes, endMinutes)
        ));

        /* Time that already passed can't get availability or a block, so skip the
           choose-action popup and go straight to booking (recording) a lesson */
        const rangeEnd = new Date(weekDates[dayIndex]);
        rangeEnd.setHours(0, endMinutes, 0, 0);
        if (rangeEnd <= now) {
            setLessonDraft(draftForNewLesson(dayDateString(weekDates, dayIndex), startTime, endTime, isUnavailable));
            return;
        }

        setSelectedRange({
            date: dayDateString(weekDates, dayIndex),
            startTime,
            endTime,
            isUnavailable,
        });
    }

    /* The free pieces inside one hour cell that a lesson or override only partly covers: each
       piece is a minute range, marked available when a weekly rule covers it. Whole free cells
       and fully covered cells are drawn by the normal cell, so this returns nothing for them. */
    function freePiecesInCell(dayIndex: number, hour: number, dateStr: string): { segment: Segment; available: boolean }[] {
        const cell: Segment = [hour * 60, hour * 60 + 60];
        const covering: Segment[] = mergeSegments(
            [...scheduleOverrides, ...lessons]
                .filter((item) => item.date === dateStr && overlaps(item, cell[0], cell[1]))
                .map((item): Segment => [timeToMinutes(item.startTime), timeToMinutes(item.endTime)])
        );
        if (covering.length === 0) return [];

        const free = subtractSegments([cell], covering);
        const ruleSegments = ruleSegmentsForWeekday(days[dayIndex], scheduleRules);
        const pieces: { segment: Segment; available: boolean }[] = [];
        for (const segment of free) {
            const availableParts = intersectSegments([segment], ruleSegments);
            for (const part of availableParts) pieces.push({ segment: part, available: true });
            for (const part of subtractSegments([segment], availableParts)) pieces.push({ segment: part, available: false });
        }
        return pieces;
    }

    const { handleCellMouseDown, handleCellMouseEnter, isCellInDragSelection } = useDragSelect({
        isCellBlocked: isCellCoveredByOverride,
        clampRange: clampRangeToUniformAvailability,
        onRangeSelected: openPopupForRange,
    });

    /* Opens the booking modal pre-filled from the selected range */
    function handleChooseBookLesson() {
        if (!selectedRange) return;
        setLessonDraft(draftForNewLesson(
            selectedRange.date, selectedRange.startTime, selectedRange.endTime, selectedRange.isUnavailable
        ));
        setSelectedRange(null);
    }

    /* Opens the override modal pre-filled from the selected range */
    function handleChooseOverride(type: string) {
        if (!selectedRange) return;
        setOverrideDraft(draftForNewOverride(
            selectedRange.date, selectedRange.startTime, selectedRange.endTime, type
        ));
        setSelectedRange(null);
    }

    /* Completes a lesson and closes its view modal if it worked */
    async function handleCompleteLesson(lessonId: number) {
        if (await completeLesson(lessonId)) setViewingLesson(null);
    }

    /* Cancels a lesson and closes its view modal if it worked */
    async function handleCancelLesson(lessonId: number) {
        if (await cancelLesson(lessonId)) setViewingLesson(null);
    }

    /* Deletes an override and closes its view modal if it worked */
    async function handleDeleteOverride(overrideId: number) {
        if (await deleteOverride(overrideId)) setViewingOverride(null);
    }

    /* Saves notes and keeps the open modal showing the saved value, so its
       "Save notes" button disables again once the draft matches */
    async function handleSaveNotes(lessonId: number, notes: string) {
        const updated = await saveNotes(lessonId, notes);
        if (updated) setViewingLesson(updated);
        return updated;
    }

    function lessonStyle(lesson: TeacherLesson): string {
        if (lesson.status === "COMPLETED") return completedLessonStyle;
        const ended = new Date(`${lesson.date}T${lesson.endTime}`) <= now;
        return ended ? needsMarkingLessonStyle : upcomingLessonStyle;
    }

    /* Phone view: one entry per hour of the picked day - a lesson or override once (full width),
       otherwise a tappable hour that is green when inside the weekly availability */
    function phoneRows(dayIndex: number) {
        const dateStr = dayDateString(weekDates, dayIndex);
        const rows: (
            | { key: string; kind: "hour"; hour: number; available: boolean; past: boolean }
            | { key: string; kind: "lesson"; lesson: TeacherLesson }
            | { key: string; kind: "override"; override: ScheduleOverride }
        )[] = [];
        const seen = new Set<string>();
        for (const hour of hours) {
            const lesson = lessons.find((l) => l.date === dateStr && overlaps(l, hour * 60, hour * 60 + 60));
            if (lesson) {
                if (!seen.has(`l${lesson.id}`)) {
                    seen.add(`l${lesson.id}`);
                    rows.push({ key: `l${lesson.id}`, kind: "lesson", lesson });
                }
                continue;
            }
            const override = scheduleOverrides.find((o) => o.date === dateStr && overlaps(o, hour * 60, hour * 60 + 60));
            if (override) {
                if (!seen.has(`o${override.id}`)) {
                    seen.add(`o${override.id}`);
                    rows.push({ key: `o${override.id}`, kind: "override", override });
                }
                continue;
            }
            const hourEndDate = new Date(weekDates[dayIndex]);
            hourEndDate.setHours(hour + 1, 0, 0, 0);
            rows.push({ key: `h${hour}`, kind: "hour", hour, available: isRangeCoveredByRule(dayIndex, hour, hour + 1, scheduleRules), past: hourEndDate <= now });
        }
        return rows;
    }

    const phoneWeekLabel = `${weekDates[0].getDate()}.${weekDates[0].getMonth() + 1} – ${weekDates[6].getDate()}.${weekDates[6].getMonth() + 1}`;

    /* Saves a new price and keeps the open modal showing it */
    async function handleUpdatePrice(lessonId: number, price: number) {
        const updated = await updateLessonPrice(lessonId, price);
        if (updated) setViewingLesson(updated);
        return updated;
    }

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-6xl px-4 py-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-3xl font-extrabold text-slate-900">לוח זמנים</h1>
                    <button
                        onClick={() => setShowRulesModal(true)}
                        className="rounded-xl border border-[#c7cdea] bg-white px-4 py-2 text-sm font-semibold text-[#1e2a66] transition-colors hover:bg-slate-50"
                    >
                        עריכת זמינות שבועית
                    </button>
                </div>

                {errorMessage && <p className="mt-3 text-sm text-red-600">{errorMessage}</p>}

                <div className="mt-4">
                    {!isPhone && (
                        <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3 w-5 rounded border border-emerald-300 bg-emerald-50" />
                                זמין (לחיצה או גרירה להוספת שיעור או חסימה)
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3 w-3 rounded bg-[#1e2a66]" />
                                שיעור קרוב
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3 w-3 rounded border border-amber-300 bg-amber-100" />
                                ממתין לאישור
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3 w-3 rounded border border-[#c7cdea] bg-[#e3e7f5]" />
                                הושלם
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3.5 w-6 rounded border border-rose-300" style={{ backgroundImage: "repeating-linear-gradient(135deg,#fecdd3,#fecdd3 2px,#fff1f2 2px,#fff1f2 5px)" }} />
                                חסום
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="inline-block h-3.5 w-6 rounded border border-slate-400" style={{ backgroundImage: "repeating-linear-gradient(135deg,#cbd5e1,#cbd5e1 2px,#f1f5f9 2px,#f1f5f9 5px)" }} />
                                לא זמין
                            </span>
                        </div>
                    )}

                    {isPhone && (
                        <div className="rounded-2xl border border-slate-200 bg-white p-3">
                            <div className="mb-2 flex items-center justify-between">
                                <button type="button" onClick={goToPreviousWeek} aria-label="שבוע קודם" className="h-9 w-9 rounded-lg border border-slate-200 text-slate-600">&rarr;</button>
                                <div className="text-center">
                                    <div dir="ltr" className="text-sm font-bold text-slate-800">{phoneWeekLabel}</div>
                                    {!isCurrentWeek && (
                                        <button type="button" onClick={goToCurrentWeek} className="text-xs font-semibold text-[#27377d]">חזרה להיום</button>
                                    )}
                                </div>
                                <button type="button" onClick={goToNextWeek} aria-label="שבוע הבא" className="h-9 w-9 rounded-lg border border-slate-200 text-slate-600">&larr;</button>
                            </div>
                            <div className="grid grid-cols-7 gap-1.5">
                                {weekDates.map((date, index) => (
                                    <button
                                        key={index}
                                        type="button"
                                        onClick={() => setPickedDay(index)}
                                        aria-pressed={index === phoneDay}
                                        className={`flex flex-col items-center rounded-xl py-1.5 text-xs font-semibold transition-colors ${
                                            index === phoneDay
                                                ? "bg-[#1e2a66] text-white"
                                                : index === todayDayIndex
                                                    ? "border border-[#1e2a66] text-[#1e2a66]"
                                                    : "border border-slate-200 bg-white text-slate-600"
                                        }`}
                                    >
                                        <span>{dayLabels[index]}</span>
                                        <span className="text-sm">{date.getDate()}</span>
                                    </button>
                                ))}
                            </div>
                            <p className="mb-2 mt-3 text-xs font-semibold text-slate-500">
                                שעות ביום {dayLabels[phoneDay]}&apos; {weekDates[phoneDay].getDate()}.{weekDates[phoneDay].getMonth() + 1}
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                                {phoneRows(phoneDay).map((row) => {
                                    if (row.kind === "lesson") {
                                        return (
                                            <button
                                                key={row.key}
                                                type="button"
                                                onClick={() => setViewingLesson(row.lesson)}
                                                className={`col-span-3 flex items-center justify-between gap-3 rounded-xl px-4 py-3 text-start text-[15px] font-bold ${lessonStyle(row.lesson)}`}
                                            >
                                                <span className="min-w-0 truncate">
                                                    {row.lesson.studentFirstName} {row.lesson.studentLastName}
                                                    <span className="ms-2 text-xs font-medium opacity-80">{row.lesson.subjectName}</span>
                                                </span>
                                                <span dir="ltr" className="shrink-0">{row.lesson.startTime.slice(0, 5)}&ndash;{row.lesson.endTime.slice(0, 5)}</span>
                                            </button>
                                        );
                                    }
                                    if (row.kind === "override") {
                                        const blocked = row.override.type === "BLOCK";
                                        return (
                                            <button
                                                key={row.key}
                                                type="button"
                                                onClick={() => setViewingOverride(row.override)}
                                                className={`col-span-3 flex items-center justify-between rounded-xl border px-4 py-3 text-start text-[15px] font-bold ${
                                                    blocked ? "border-rose-300 text-rose-700" : "border-emerald-400 bg-emerald-100 text-emerald-900"
                                                }`}
                                                style={blocked ? blockedHatchStyle : undefined}
                                            >
                                                <span className="min-w-0 truncate">
                                                    {blocked ? "חסום" : "זמינות נוספת"}
                                                    {row.override.note && <span className="ms-2 text-xs font-medium opacity-80">{row.override.note}</span>}
                                                </span>
                                                <span dir="ltr" className="shrink-0">{row.override.startTime.slice(0, 5)}&ndash;{row.override.endTime.slice(0, 5)}</span>
                                            </button>
                                        );
                                    }
                                    return (
                                        <button
                                            key={row.key}
                                            type="button"
                                            onClick={() => openPopupForRange(phoneDay, row.hour, row.hour + 1)}
                                            className={`rounded-xl border py-3 text-[15px] font-bold ${
                                                row.available && !row.past
                                                    ? "border-emerald-300 bg-emerald-50 text-emerald-800 active:bg-emerald-100"
                                                    : "border-slate-200 text-slate-400 active:bg-slate-100"
                                            }`}
                                            style={row.available || row.past ? undefined : hatchStyle}
                                        >
                                            <span dir="ltr">{hourToTime(row.hour)}</span>
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {!isPhone && (
                        <WeekGrid
                            weekDates={weekDates}
                            hourStart={hourStart}
                            hourEnd={hourEnd}
                            onHourStartChange={setHourStart}
                            onHourEndChange={setHourEnd}
                            onPreviousWeek={goToPreviousWeek}
                            onNextWeek={goToNextWeek}
                            onCurrentWeek={goToCurrentWeek}
                            isCurrentWeek={isCurrentWeek}
                            todayDayIndex={todayDayIndex}
                            showNowLine={showNowLine}
                            nowLineTop={nowLineTop}
                            nowLineScope="day"
                            variant="cards"
                            hours={hours}
                            renderDayColumn={(dayIndex) => {
                                const dateStr = dayDateString(weekDates, dayIndex);
                                const dayOverrides = scheduleOverrides
                                    .filter((override) => override.date === dateStr)
                                    .map((override) => toPositionedBlock(override, hourStart, hourEnd))
                                    .filter((block) => block !== null);
                                const dayLessons = lessons
                                    .filter((lesson) => lesson.date === dateStr)
                                    .map((lesson) => toPositionedBlock(lesson, hourStart, hourEnd))
                                    .filter((block) => block !== null);

                                return (
                                    <>
                                        {hours.map((hour) => {
                                            const quarters = getRuleOnlyCoverageQuarters(dayIndex, hour, scheduleRules);
                                            const allCovered = quarters.every(Boolean);
                                            const noneCovered = quarters.every((covered) => !covered);
                                            const inDragSelection = isCellInDragSelection(dayIndex, hour);
                                            const cellTop = (hour - hourStart) * ROW_HEIGHT;
                                            const underBlock = [...dayOverrides, ...dayLessons].some(
                                                ({ top, height }) => top < cellTop + ROW_HEIGHT && top + height > cellTop
                                            );
                                            const isPastHour = new Date(weekDates[dayIndex]).setHours(hour + 1, 0, 0, 0) <= now.getTime();

                                            return (
                                                <button
                                                    key={hour}
                                                    onMouseDown={() => handleCellMouseDown(dayIndex, hour)}
                                                    onMouseEnter={() => handleCellMouseEnter(dayIndex, hour)}
                                                    style={{ height: `${ROW_HEIGHT}px`, boxSizing: "border-box" }}
                                                    className="group block w-full bg-white px-0 py-[3px] select-none"
                                                >
                                                    {!underBlock && (
                                                        <span
                                                            className={`block h-full w-full rounded-lg border transition-colors ${
                                                                inDragSelection
                                                                    ? "border-[#1e2a66] bg-[#dfe4f2]"
                                                                    : isPastHour && (allCovered || !noneCovered)
                                                                        ? "border-slate-100 bg-[#fbfcfe] group-hover:border-slate-300"
                                                                    : allCovered
                                                                        ? "border-emerald-300 bg-emerald-50 group-hover:border-emerald-500 group-hover:bg-emerald-100"
                                                                        : noneCovered
                                                                            ? `${isPastHour ? "border-slate-100 bg-[#fbfcfe]" : "border-slate-200"} group-hover:border-slate-400`
                                                                            : "border-emerald-200"
                                                            }`}
                                                            style={
                                                                inDragSelection || allCovered || isPastHour
                                                                    ? undefined
                                                                    : noneCovered
                                                                        ? isPastHour ? undefined : hatchStyle
                                                                        : { background: ruleCoverageBackground(quarters) }
                                                            }
                                                        />
                                                    )}
                                                </button>
                                            );
                                        })}

                                        {hours.flatMap((hour) => freePiecesInCell(dayIndex, hour, dateStr).map(({ segment, available }) => {
                                            const top = ((segment[0] - hourStart * 60) / 60) * ROW_HEIGHT;
                                            const height = ((segment[1] - segment[0]) / 60) * ROW_HEIGHT;
                                            const past = new Date(weekDates[dayIndex]).setHours(0, segment[1], 0, 0) <= now.getTime();
                                            const rangeText = `${segmentTime(segment[0])}–${segmentTime(segment[1])}`;
                                            return (
                                                <button
                                                    key={`free-${hour}-${segment[0]}`}
                                                    onClick={() => openPopupForMinutes(dayIndex, segment[0], segment[1], segmentTime(segment[0]), segmentTime(segment[1]))}
                                                    className={`absolute left-0 right-0 m-0 flex items-center justify-center overflow-hidden rounded-lg border text-[10px] font-semibold leading-none transition-colors ${
                                                        available && !past
                                                            ? "border-emerald-300 bg-emerald-50 text-emerald-700 hover:border-emerald-500 hover:bg-emerald-100"
                                                            : "border-slate-200 text-slate-400 hover:border-slate-400"
                                                    }`}
                                                    style={{
                                                        top: `${top + 2}px`,
                                                        height: `${Math.max(height - 4, 6)}px`,
                                                        ...(available || past ? {} : hatchStyle),
                                                    }}
                                                    title={`${available ? "פנוי" : "לא זמין"} ${rangeText}`}
                                                >
                                                    {height >= 18 && <span dir="ltr">{rangeText}</span>}
                                                </button>
                                            );
                                        }))}

                                        {dayOverrides.map(({ item: override, top, height }) => {
                                            const blocked = override.type === "BLOCK";
                                            const label = blocked ? "חסום" : "זמינות נוספת";
                                            return (
                                                <button
                                                    key={`override-${override.id}`}
                                                    onClick={() => setViewingOverride(override)}
                                                    className={`absolute left-0 right-0 m-0 flex flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border px-1.5 text-center text-[11px] font-semibold leading-tight transition-colors ${
                                                        blocked
                                                            ? "border-rose-300 text-rose-700 hover:border-rose-400"
                                                            : "border-emerald-400 bg-emerald-100 text-emerald-900 hover:bg-emerald-200"
                                                    }`}
                                                    style={{ top: `${top + 3}px`, height: `${height - 6}px`, ...(blocked ? blockedHatchStyle : {}) }}
                                                    title={override.note ? `${label}: ${override.note}` : label}
                                                >
                                                    <span className="block max-w-full truncate">{label}</span>
                                                    {override.note && height >= 34 && (
                                                        <span className="block max-w-full truncate text-[10px] font-medium opacity-80">{override.note}</span>
                                                    )}
                                                </button>
                                            );
                                        })}

                                        {dayLessons.map(({ item: lesson, top, height }) => (
                                            <button
                                                key={`lesson-${lesson.id}`}
                                                onClick={() => setViewingLesson(lesson)}
                                                className={`absolute left-0 right-0 m-0 block overflow-hidden rounded-lg px-1.5 py-1 text-start text-xs leading-tight shadow-sm transition-colors ${lessonStyle(lesson)}`}
                                                style={{ top: `${top + 3}px`, height: `${height - 6}px` }}
                                                title={`${lesson.studentFirstName} ${lesson.studentLastName} - ${lesson.subjectName}`}
                                            >
                                                <span className="block truncate font-semibold">
                                                    {lesson.studentFirstName} {lesson.studentLastName}
                                                </span>
                                                <span dir="ltr" className="block text-[11px] opacity-90">
                                                    {lesson.startTime.slice(0, 5)}&ndash;{lesson.endTime.slice(0, 5)}
                                                </span>
                                            </button>
                                        ))}
                                    </>
                                );
                            }}
                        />
                    )}
                </div>
            </main>

            {selectedRange && (
                <ChooseActionModal
                    date={selectedRange.date}
                    startTime={selectedRange.startTime}
                    endTime={selectedRange.endTime}
                    isUnavailable={selectedRange.isUnavailable}
                    onClose={() => setSelectedRange(null)}
                    onBookLesson={handleChooseBookLesson}
                    onBlockTime={() => handleChooseOverride("BLOCK")}
                    onAddAvailability={() => handleChooseOverride("ADD")}
                />
            )}

            {lessonDraft && (
                <BookLessonModal
                    draft={lessonDraft}
                    students={students}
                    subjects={subjects}
                    onClose={() => setLessonDraft(null)}
                    onSave={saveLesson}
                />
            )}

            {overrideDraft && (
                <OverrideFormModal
                    draft={overrideDraft}
                    scheduleRules={scheduleRules}
                    scheduleOverrides={scheduleOverrides}
                    onClose={() => setOverrideDraft(null)}
                    onSave={saveOverride}
                />
            )}

            {viewingOverride && (
                <ViewOverrideModal
                    override={viewingOverride}
                    onClose={() => setViewingOverride(null)}
                    onBookLesson={(override) => {
                        setLessonDraft(draftForNewLesson(
                            override.date,
                            override.startTime.slice(0, 5),
                            override.endTime.slice(0, 5)
                        ));
                        setViewingOverride(null);
                    }}
                    onEdit={(override) => {
                        setOverrideDraft(draftForExistingOverride(override));
                        setViewingOverride(null);
                    }}
                    onDelete={handleDeleteOverride}
                />
            )}

            {viewingLesson && (
                <TeacherLessonModal
                    lesson={viewingLesson}
                    onClose={() => setViewingLesson(null)}
                    onSaveNotes={handleSaveNotes}
                    onUpdatePrice={handleUpdatePrice}
                    onComplete={handleCompleteLesson}
                    onEdit={(lesson) => {
                        setLessonDraft(draftForExistingLesson(lesson));
                        setViewingLesson(null);
                    }}
                    onAddMaterial={(lesson) => navigate(`/teacher/materials?addStudent=${lesson.studentId}&addLesson=${lesson.id}`)}
                    onCancel={handleCancelLesson}
                />
            )}

            {showRulesModal && (
                <ScheduleRulesModal
                    scheduleRules={scheduleRules}
                    onRulesChanged={setScheduleRules}
                    onClose={() => setShowRulesModal(false)}
                />
            )}
        </div>
    );
}

export default SchedulePage;
