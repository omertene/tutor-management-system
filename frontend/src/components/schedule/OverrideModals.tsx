import { useState } from "react";
import Modal from "../Modal";
import TimeSelect from "../TimeSelect";
import { inputClassFull, labelClass } from "../../constants/formStyles";
import { overrideSegmentsToCreate, segmentTime } from "../../utils/availability";
import { timeToMinutes } from "../../utils/time";
import type { AvailabilityWindow, ScheduleOverride, ScheduleRule } from "../../types/schedule";

/* Two modals for schedule overrides: a form to add/edit one, and a view
   to see an existing one's details. */

/* What the override form opens with: a new BLOCK/ADD for a chosen range,
   or an existing override being edited */
export type OverrideDraft = {
    overrideId: number | null;
    date: string;
    startTime: string;
    endTime: string;
    type: string;
    /* true when the action already picked the type (Block/Add) - then the
       dropdown is replaced by a plain sentence instead of asking again */
    typeLocked: boolean;
    note: string;
};

/* Builds an empty draft for a new override, type already decided by the caller */
export function draftForNewOverride(date: string, startTime: string, endTime: string, type: string): OverrideDraft {
    return { overrideId: null, date, startTime, endTime, type, typeLocked: true, note: "" };
}

/* Builds a draft pre-filled from an existing override, for editing */
export function draftForExistingOverride(override: ScheduleOverride): OverrideDraft {
    return {
        overrideId: override.id,
        date: override.date,
        startTime: override.startTime.slice(0, 5),
        endTime: override.endTime.slice(0, 5),
        type: override.type,
        typeLocked: true,
        note: override.note ?? "",
    };
}

type OverrideFormModalProps = {
    draft: OverrideDraft;
    /* what the segment maths needs: a new block or addition only covers the part of the
       range where it makes a difference, so the form can say so before saving */
    scheduleRules: ScheduleRule[];
    scheduleOverrides: AvailabilityWindow[];
    onClose: () => void;
    onSave: (
        body: { date: string; startTime: string; endTime: string; type: string; note: string },
        editingOverrideId: number | null,
    ) => Promise<string | null>;
};

export function OverrideFormModal({ draft, scheduleRules, scheduleOverrides, onClose, onSave }: OverrideFormModalProps) {
    const [date, setDate] = useState(draft.date);
    const [startTime, setStartTime] = useState(draft.startTime);
    const [endTime, setEndTime] = useState(draft.endTime);
    const [type, setType] = useState(draft.type);
    const [note, setNote] = useState(draft.note);
    const [error, setError] = useState("");

    /* Validates the form and saves the override (create or edit) */
    async function handleSave() {
        setError("");

        /* an empty time fails to deserialize on the backend with a confusing error */
        if (!date || !startTime || !endTime) {
            setError("יש למלא את כל השדות");
            return;
        }

        /* A new block/addition is split to the part that really changes something, one
           override per part (editing an existing one keeps its single range) */
        if (draft.overrideId === null) {
            if (segments.length === 0) {
                setError(type === "BLOCK" ? "אין מה לחסום - כל הזמן הזה כבר לא זמין" : "אין מה להוסיף - כל הזמן הזה כבר זמין");
                return;
            }
            for (const [segmentStart, segmentEnd] of segments) {
                const failure = await onSave(
                    { date, startTime: segmentTime(segmentStart), endTime: segmentTime(segmentEnd), type, note },
                    null,
                );
                if (failure) {
                    setError(failure);
                    return;
                }
            }
            onClose();
            return;
        }

        const failure = await onSave({ date, startTime, endTime, type, note }, draft.overrideId);

        if (failure) {
            setError(failure);
            return;
        }

        onClose();
    }

    /* the parts of the chosen range an override would really be created for */
    const segments = date && startTime && endTime
        ? overrideSegmentsToCreate(type, date, timeToMinutes(startTime), timeToMinutes(endTime), scheduleRules, scheduleOverrides)
        : [];
    const requestedStart = timeToMinutes(startTime || "00:00");
    const requestedEnd = timeToMinutes(endTime || "00:00");
    const wholeRange = segments.length === 1 && segments[0][0] === requestedStart && segments[0][1] === requestedEnd;
    const segmentText = segments.map(([from, to]) => `${segmentTime(from)}–${segmentTime(to)}`).join(", ");

    return (
        <Modal title={draft.overrideId !== null ? "עריכת חריגה" : "הוספת חריגה בלוח הזמנים"} onClose={onClose}>
            <div className="flex flex-col gap-3">
                <div className="flex flex-col gap-1">
                    <label className={labelClass}>תאריך</label>
                    <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClassFull} />
                </div>

                <div className="grid grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>שעת התחלה</label>
                        <TimeSelect value={startTime} onChange={setStartTime} className={inputClassFull} />
                    </div>
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>שעת סיום</label>
                        <TimeSelect value={endTime} onChange={setEndTime} className={inputClassFull} />
                    </div>
                </div>

                {draft.typeLocked ? (
                    <p className="text-sm text-slate-500">
                        {type === "ADD" ? "מוסיפים זמינות נוספת." : "חוסמים את הזמן הזה."}
                    </p>
                ) : (
                    <div className="flex flex-col gap-1">
                        <label className={labelClass}>סוג</label>
                        <select value={type} onChange={(e) => setType(e.target.value)} className={inputClassFull}>
                            <option value="BLOCK">חסימה (סימון כלא זמין)</option>
                            <option value="ADD">הוספה (זמינות נוספת)</option>
                        </select>
                    </div>
                )}

                <div className="flex flex-col gap-1">
                    <label className={labelClass}>הערה (אופציונלי)</label>
                    <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="סיבה..." className={inputClassFull} />
                </div>

                {draft.overrideId === null && endTime > startTime && !wholeRange && segments.length > 0 && (
                    <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
                        {type === "BLOCK"
                            ? `החסימה תחול רק על ${segmentText}, כי בשאר הזמן אין זמינות.`
                            : `הזמינות תתווסף רק ל-${segmentText}, כי בשאר הזמן כבר יש זמינות.`}
                    </p>
                )}

                {error && <p className="text-sm text-red-600">{error}</p>}

                <button
                    onClick={handleSave}
                    className="w-full mt-2 rounded-lg bg-[#1e2a66] text-white text-sm font-medium py-2.5 hover:bg-[#18214f] transition-colors"
                >
                    שמירה
                </button>
            </div>
        </Modal>
    );
}

type ViewOverrideModalProps = {
    override: ScheduleOverride;
    onClose: () => void;
    onBookLesson: (override: ScheduleOverride) => void;
    onEdit: (override: ScheduleOverride) => void;
    onDelete: (overrideId: number) => void;
};

/* Shows an existing override's details - offers "book a lesson" only for
   ADD overrides, since a BLOCK is unavailable time by definition */
export function ViewOverrideModal({ override, onClose, onBookLesson, onEdit, onDelete }: ViewOverrideModalProps) {
    return (
        <Modal title={override.type === "BLOCK" ? "זמן חסום" : "זמינות נוספת"} onClose={onClose}>
            <div className="flex flex-col gap-3">
                <p className="text-sm text-slate-700">
                    {override.date} &middot; <span dir="ltr" className="inline-block">{override.startTime.slice(0, 5)}&ndash;{override.endTime.slice(0, 5)}</span>
                </p>
                {override.note && <p className="text-sm text-slate-500">{override.note}</p>}

                {override.type === "ADD" && (
                    <button
                        onClick={() => onBookLesson(override)}
                        className="w-full rounded-lg bg-[#1e2a66] text-white text-sm font-medium py-2.5 hover:bg-[#18214f] transition-colors"
                    >
                        קביעת שיעור כאן
                    </button>
                )}

                <button
                    onClick={() => onEdit(override)}
                    className="w-full rounded-lg bg-white border border-slate-300 text-slate-700 text-sm font-medium py-2.5 hover:bg-slate-50 transition-colors"
                >
                    עריכה
                </button>

                <button
                    onClick={() => onDelete(override.id)}
                    className="w-full rounded-lg bg-white border border-red-200 text-red-600 text-sm font-medium py-2.5 hover:bg-red-50 transition-colors"
                >
                    מחיקה
                </button>
            </div>
        </Modal>
    );
}
