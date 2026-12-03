import { useState } from "react";
import WeekGrid from "./WeekGrid";
import StudentBookLessonModal, { STUDENT_MIN_BOOKING_NOTICE_HOURS } from "./schedule/StudentBookLessonModal";
import StudentLessonModal from "./schedule/StudentLessonModal";
import { useDragSelect } from "../hooks/useDragSelect";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { useStudentSchedule } from "../hooks/useStudentSchedule";
import { ROW_HEIGHT, dayLabels, minutesSinceMidnight, toDateString } from "../utils/time";
import {
    dayDateString,
    firstAvailableQuarterRun,
    hourToTime,
    getRuleCoverageQuarters,
    overlaps,
    quarterRunStartTime,
    toPositionedBlock,
} from "../utils/availability";
import type { StudentLesson } from "../types/schedule";

/* A student only cares whether a lesson is still ahead or already behind them, not whether the
   teacher marked it completed: upcoming lessons are dark navy, lessons that already ended are lighter */
const upcomingLessonStyle = "bg-[#1e2a66] hover:bg-[#18214f] text-white";
const pastLessonStyle = "bg-[#5a67a8] hover:bg-[#4a5698] text-white";

/* Shown for a slot that's otherwise open but falls inside the minimum booking
   notice - kept in one place so the tooltip and the click message always match */
const tooSoonMessage = `יש לקבוע שיעור לפחות ${STUDENT_MIN_BOOKING_NOTICE_HOURS} שעות מראש. לתיאום שיעור בטווח קרוב יותר אפשר לפנות ישירות למורה.`;

/* Blocked time (outside the teacher's hours, someone else's lesson, too soon): diagonal stripes.
   Time that already passed is a plain grey instead. */
const hatchStyle = { backgroundImage: "repeating-linear-gradient(135deg,#f8fafc,#f8fafc 6px,#eef2f7 6px,#eef2f7 12px)" };

/* Student-facing weekly schedule: shows the teacher's availability, other
   students' booked slots (grayed out), and this student's own lessons.
   Clicking an open slot books a lesson, clicking your own lesson lets you view
   or cancel it. Shared by the /student/schedule page and the student dashboard. */
function StudentScheduleGrid() {
    const {
        weekDates, hours,
        hourStart, hourEnd, setHourStart, setHourEnd,
        goToPreviousWeek, goToNextWeek, goToCurrentWeek, isCurrentWeek,
        scheduleRules, scheduleOverrides, lessons, busySlots, subjects,
        now,
        errorMessage,
        bookLesson, cancelLesson,
    } = useStudentSchedule();

    /* The cell the student clicked, pre-fills the booking modal */
    const [bookingSlot, setBookingSlot] = useState<{ date: string; startTime: string; endTime: string } | null>(null);
    const [viewingLesson, setViewingLesson] = useState<StudentLesson | null>(null);

    const todayDayIndex = weekDates.findIndex((date) => toDateString(date) === toDateString(now));

    /* On a phone the week is too wide, so it shows one day at a time with a day picker */
    const isPhone = useMediaQuery("(max-width: 639px)");
    const [pickedDay, setPickedDay] = useState<number | null>(null);
    const phoneDay = pickedDay ?? (todayDayIndex !== -1 ? todayDayIndex : 0);
    const nowMinutes = minutesSinceMidnight(now);
    const nowLineTop = ((nowMinutes - hourStart * 60) / 60) * ROW_HEIGHT;
    const showNowLine = todayDayIndex !== -1 && nowMinutes >= hourStart * 60 && nowMinutes <= hourEnd * 60;

    /* Which quarter-hours of this cell are covered by a rule/override */
    function quartersForCell(dayIndex: number, hour: number): boolean[] {
        return getRuleCoverageQuarters(dayIndex, hour, dayDateString(weekDates, dayIndex), scheduleRules, scheduleOverrides);
    }

    /* Whether the whole hour is off-limits for booking: a BLOCK override, an
       existing lesson, or a slot someone else booked. An ADD override is NOT
       included here on purpose - it opens the slot up, so it goes through
       quartersForCell instead, same as a normal weekly rule */
    function isCellCoveredByOverrideOrLesson(dayIndex: number, hour: number): boolean {
        const dateStr = dayDateString(weekDates, dayIndex);
        const cellStart = hour * 60;
        const cellEnd = cellStart + 60;

        const blocked = scheduleOverrides.some(
            (override) => override.type === "BLOCK" && override.date === dateStr && overlaps(override, cellStart, cellEnd)
        );

        const hasLesson = lessons.some(
            (lesson) => lesson.date === dateStr && overlaps(lesson, cellStart, cellEnd)
        );

        /* busySlots already includes this student's own lessons, so checking it
           alone would be enough, but the lesson check above is kept since it's
           also used to decide whether this student's own lesson block renders */
        const bookedByAnyone = busySlots.some(
            (slot) => slot.date === dateStr && overlaps(slot, cellStart, cellEnd)
        );

        return blocked || hasLesson || bookedByAnyone;
    }

    /* Other students' busy slots for this day, excluding anything that overlaps
       one of this student's own lessons (those render separately, in full detail) */
    function getBusySlotsForDay(dayIndex: number) {
        const dateStr = dayDateString(weekDates, dayIndex);

        return busySlots
            .filter((slot) => slot.date === dateStr)
            .filter((slot) => !lessons.some(
                (lesson) =>
                    lesson.date === slot.date &&
                    lesson.startTime === slot.startTime &&
                    lesson.endTime === slot.endTime
            ))
            .map((slot) => toPositionedBlock(slot, hourStart, hourEnd))
            .filter((block) => block !== null);
    }

    /* This student's own lessons for this day, positioned for the grid */
    function getLessonsForDay(dayIndex: number) {
        const dateStr = dayDateString(weekDates, dayIndex);

        return lessons
            .filter((lesson) => lesson.date === dateStr)
            .map((lesson) => toPositionedBlock(lesson, hourStart, hourEnd))
            .filter((block) => block !== null);
    }

    /* startTime lets a partially-available cell be checked at its real bookable
       start instead of the hour boundary - falls back to :00 when omitted, which
       is used for the cell's hover/cursor styling before a start time is known */
    function isCellTooSoonToBook(dayIndex: number, hour: number, startTime?: string): boolean {
        const [startHour, startMinute] = startTime ? startTime.split(":").map(Number) : [hour, 0];
        const cellStart = new Date(weekDates[dayIndex]);
        cellStart.setHours(startHour, startMinute, 0, 0);
        const minBookingTime = new Date(now);
        minBookingTime.setHours(minBookingTime.getHours() + STUDENT_MIN_BOOKING_NOTICE_HOURS);
        return cellStart < minBookingTime;
    }

    /* A slot that has already started/passed is just unavailable, not "too soon" -
       the too-soon tooltip/message is only for the future side of the notice window */
    function isCellInThePast(dayIndex: number, hour: number, startTime?: string): boolean {
        const [startHour, startMinute] = startTime ? startTime.split(":").map(Number) : [hour, 0];
        const cellStart = new Date(weekDates[dayIndex]);
        cellStart.setHours(startHour, startMinute, 0, 0);
        return cellStart < now;
    }

    /* Start time of the bookable part of this hour cell (e.g. "08:15" when the
       rule starts a quarter in), or null when nothing in it can be booked: covered
       by a block/lesson/another student, outside the rules, already past, or inside
       the minimum booking notice */
    function bookableStart(dayIndex: number, hour: number): string | null {
        if (isCellCoveredByOverrideOrLesson(dayIndex, hour)) return null;
        const availableRun = firstAvailableQuarterRun(quartersForCell(dayIndex, hour));
        if (!availableRun) return null;
        const startTime = quarterRunStartTime(hour, availableRun.startQuarter);
        if (isCellInThePast(dayIndex, hour, startTime)) return null;
        if (isCellTooSoonToBook(dayIndex, hour, startTime)) return null;
        return startTime;
    }

    /* A plain click on a slot that is open but too close to now explains why it
       can't be booked. Booking itself goes through the drag/click handler below. */
    function handleCellClick(dayIndex: number, hour: number) {
        if (bookableStart(dayIndex, hour) !== null) return;
        if (isCellCoveredByOverrideOrLesson(dayIndex, hour)) return;
        const availableRun = firstAvailableQuarterRun(quartersForCell(dayIndex, hour));
        if (!availableRun) return;
        const startTime = quarterRunStartTime(hour, availableRun.startQuarter);
        if (isCellInThePast(dayIndex, hour, startTime)) return;
        if (isCellTooSoonToBook(dayIndex, hour, startTime)) alert(tooSoonMessage);
    }

    /* Narrows a drag to the unbroken run of bookable hours around where it began,
       so a drag across a gap or someone else's lesson stops at the gap */
    function clampToBookable(dayIndex: number, startHour: number, hour: number): [number, number] {
        const lo = Math.min(startHour, hour);
        const hi = Math.max(startHour, hour);
        let rangeStart = startHour;
        let rangeEnd = startHour;
        for (let h = startHour; h >= lo; h--) {
            if (bookableStart(dayIndex, h) === null) break;
            rangeStart = h;
        }
        for (let h = startHour; h <= hi; h++) {
            if (bookableStart(dayIndex, h) === null) break;
            rangeEnd = h;
        }
        return [rangeStart, rangeEnd + 1];
    }

    /* Opens the booking modal for the selected hours (one click = one hour) */
    function openBookingForRange(dayIndex: number, startHour: number, endHour: number) {
        const startTime = bookableStart(dayIndex, startHour);
        if (startTime === null) return;
        setBookingSlot({
            date: dayDateString(weekDates, dayIndex),
            startTime,
            endTime: hourToTime(endHour),
        });
    }

    const { handleCellMouseDown, handleCellMouseEnter, isCellInDragSelection } = useDragSelect({
        isCellBlocked: (dayIndex, hour) => bookableStart(dayIndex, hour) === null,
        clampRange: clampToBookable,
        onRangeSelected: openBookingForRange,
    });

    /* Cancels a lesson and closes the view modal if it worked */
    async function handleCancelLesson(lessonId: number) {
        const cancelled = await cancelLesson(lessonId);
        if (cancelled) setViewingLesson(null);
    }

    function lessonHasEnded(lesson: StudentLesson): boolean {
        return new Date(`${lesson.date}T${lesson.endTime}`) <= now;
    }

    /* Phone view: one row per hour of the picked day that is bookable, already booked, or one of my lessons.
       Hours outside the teacher's availability and hours already past are left out to keep the list short. */
    function phoneRows(dayIndex: number) {
        const dateStr = dayDateString(weekDates, dayIndex);
        const rows: { key: string; hour: number; kind: "free" | "own" | "busy"; label: string; lesson?: StudentLesson }[] = [];
        const seenLessons = new Set<number>();
        for (let hour = 0; hour < 24; hour++) {
            const start = bookableStart(dayIndex, hour);
            if (start !== null) {
                rows.push({ key: `f${hour}`, hour, kind: "free", label: start });
                continue;
            }
            const ownLesson = lessons.find((lesson) => lesson.date === dateStr && overlaps(lesson, hour * 60, hour * 60 + 60));
            if (ownLesson) {
                if (!seenLessons.has(ownLesson.id)) {
                    seenLessons.add(ownLesson.id);
                    rows.push({ key: `l${ownLesson.id}`, hour, kind: "own", label: ownLesson.startTime.slice(0, 5), lesson: ownLesson });
                }
                continue;
            }
            const covered = isCellCoveredByOverrideOrLesson(dayIndex, hour);
            const hasRule = firstAvailableQuarterRun(quartersForCell(dayIndex, hour)) !== null;
            if (hasRule && covered && !isCellInThePast(dayIndex, hour)) {
                rows.push({ key: `b${hour}`, hour, kind: "busy", label: hourToTime(hour) });
            }
        }
        return rows;
    }

    const phoneList = isPhone ? phoneRows(phoneDay) : [];

    const phoneWeekLabel = `${weekDates[0].getDate()}.${weekDates[0].getMonth() + 1} – ${weekDates[6].getDate()}.${weekDates[6].getMonth() + 1}`;

    return (
        <>


            {errorMessage && <p className="text-sm text-red-600 mt-3">{errorMessage}</p>}

            <div className="mt-4">
            {!isPhone && <div className="mb-3 flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs text-slate-600">
                <span className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-5 rounded border border-emerald-300 bg-emerald-50" />
                    פנוי לקביעה (אפשר לגרור כמה שעות)
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="inline-block h-3 w-3 rounded bg-[#1e2a66]" />
                    השיעור שלי
                </span>
                <span className="flex items-center gap-1.5">
                    <span className="inline-block h-3.5 w-6 rounded border border-slate-400" style={{ backgroundImage: "repeating-linear-gradient(135deg,#cbd5e1,#cbd5e1 2px,#f1f5f9 2px,#f1f5f9 5px)" }} />
                    לא זמין
                </span>
            </div>}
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
                    <p className="mb-2 mt-3 text-xs font-semibold text-slate-500">שעות ביום {dayLabels[phoneDay]}' {weekDates[phoneDay].getDate()}.{weekDates[phoneDay].getMonth() + 1}</p>
                    {phoneList.length === 0 ? (
                        <p className="py-4 text-center text-sm text-slate-500">אין שעות פנויות ביום הזה.</p>
                    ) : (
                        <div className="grid grid-cols-3 gap-2">
                            {phoneList.map((row) =>
                                row.kind === "free" ? (
                                    <button
                                        key={row.key}
                                        type="button"
                                        onClick={() => openBookingForRange(phoneDay, row.hour, row.hour + 1)}
                                        className="rounded-xl border border-emerald-300 bg-emerald-50 py-3 text-[15px] font-bold text-emerald-800 active:bg-emerald-100"
                                    >
                                        <span dir="ltr">{row.label}</span>
                                    </button>
                                ) : row.kind === "own" ? (
                                    <button
                                        key={row.key}
                                        type="button"
                                        onClick={() => setViewingLesson(row.lesson!)}
                                        className={`col-span-3 flex items-center justify-between rounded-xl px-4 py-3 text-start text-[15px] font-bold ${(lessonHasEnded(row.lesson!) ? pastLessonStyle : upcomingLessonStyle)}`}
                                    >
                                        <span>{row.lesson!.subjectName}</span>
                                        <span dir="ltr">{row.lesson!.startTime.slice(0, 5)}&ndash;{row.lesson!.endTime.slice(0, 5)}</span>
                                    </button>
                                ) : (
                                    <span key={row.key} dir="ltr" className="rounded-xl border border-slate-200 bg-slate-100 py-3 text-center text-[15px] text-slate-400 line-through">
                                        {row.label}
                                    </span>
                                )
                            )}
                        </div>
                    )}
                </div>
            )}
            {!isPhone && <WeekGrid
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
                renderDayColumn={(dayIndex) => (
                    <>
                        {hours.map((hour) => {
                            const quarters = quartersForCell(dayIndex, hour);

                            const availableRun = firstAvailableQuarterRun(quarters);
                            const isCovered = isCellCoveredByOverrideOrLesson(dayIndex, hour);
                            const runStartTime = availableRun
                                ? quarterRunStartTime(hour, availableRun.startQuarter)
                                : undefined;
                            const isPast = availableRun !== null && isCellInThePast(dayIndex, hour, runStartTime);
                            const isTooSoon = !isCovered && !isPast && availableRun !== null && isCellTooSoonToBook(dayIndex, hour, runStartTime);
                            const isClickable = runStartTime !== undefined && bookableStart(dayIndex, hour) !== null;
                            const isPastHour = new Date(weekDates[dayIndex]).setHours(hour + 1, 0, 0, 0) <= now.getTime();
                            const cellTop = (hour - hourStart) * ROW_HEIGHT;
                            const underOwnLesson = getLessonsForDay(dayIndex).some(
                                ({ top, height }) => top < cellTop + ROW_HEIGHT && top + height > cellTop
                            );

                            return (
                                <button
                                    key={hour}
                                    onClick={() => handleCellClick(dayIndex, hour)}
                                    onMouseDown={() => handleCellMouseDown(dayIndex, hour)}
                                    onMouseEnter={() => handleCellMouseEnter(dayIndex, hour)}
                                    title={isTooSoon ? tooSoonMessage : undefined}
                                    style={{ height: `${ROW_HEIGHT}px`, boxSizing: "border-box" }}
                                    className={`group flex w-full items-center justify-center bg-white px-0 py-[3px] select-none ${
                                        isClickable ? "cursor-pointer" : isTooSoon ? "cursor-help" : "cursor-default"
                                    }`}
                                >
                                    {isClickable && runStartTime ? (
                                        <span className={`flex h-full w-full items-center justify-center gap-1 rounded-lg border text-xs font-semibold transition-colors ${isCellInDragSelection(dayIndex, hour) ? "border-emerald-600 bg-emerald-200 text-emerald-900" : "border-emerald-300 bg-emerald-50 text-emerald-800 group-hover:border-emerald-500 group-hover:bg-emerald-100"}`}>
                                            <span dir="ltr">{runStartTime}</span>
                                            <span aria-hidden="true">+</span>
                                        </span>
                                    ) : !underOwnLesson ? (
                                        <span
                                            className={`h-full w-full rounded-lg border ${isPastHour ? "border-slate-100 bg-[#fbfcfe]" : "border-slate-200"}`}
                                            style={isPastHour ? undefined : hatchStyle}
                                        />
                                    ) : null}
                                </button>
                            );
                        })}

                        {/* another student's slot - a plain gray block, same as a cell outside the
                            teacher's hours, so you can't tell a booked slot from an unavailable one */}
                        {getBusySlotsForDay(dayIndex).map(({ item: slot, top, height }, index) => (
                            <div
                                key={`busy-${slot.date}-${slot.startTime}-${index}`}
                                className={`absolute block left-0 right-0 m-0 rounded-lg border ${new Date(`${slot.date}T${slot.endTime}`) <= now ? "border-slate-100 bg-[#fbfcfe]" : "border-slate-200"}`}
                                style={{ top: `${top + 3}px`, height: `${height - 6}px`, ...(new Date(`${slot.date}T${slot.endTime}`) <= now ? {} : hatchStyle) }}
                            />
                        ))}

                        {getLessonsForDay(dayIndex).map(({ item: lesson, top, height }) => (
                            <button
                                key={`lesson-${lesson.id}`}
                                onClick={() => setViewingLesson(lesson)}
                                className={`absolute block left-0 right-0 m-0 px-1.5 py-1 text-xs text-start leading-tight overflow-hidden rounded-lg shadow-sm transition-colors ${(lessonHasEnded(lesson) ? pastLessonStyle : upcomingLessonStyle)}`}
                                style={{ top: `${top + 3}px`, height: `${height - 6}px` }}
                                title={lesson.subjectName}
                            >
                                <span className="block truncate font-semibold">{lesson.subjectName}</span>
                                <span dir="ltr" className="block text-[11px] opacity-90">
                                    {lesson.startTime.slice(0, 5)}&ndash;{lesson.endTime.slice(0, 5)}
                                </span>
                            </button>
                        ))}
                    </>
                )}
            />}
            </div>

            {bookingSlot && (
                <StudentBookLessonModal
                    date={bookingSlot.date}
                    startTime={bookingSlot.startTime}
                    endTime={bookingSlot.endTime}
                    subjects={subjects}
                    onClose={() => setBookingSlot(null)}
                    onBook={bookLesson}
                />
            )}

            {viewingLesson && (
                <StudentLessonModal
                    lesson={viewingLesson}
                    now={now}
                    onClose={() => setViewingLesson(null)}
                    onCancel={handleCancelLesson}
                />
            )}
        </>
    );
}

export default StudentScheduleGrid;
