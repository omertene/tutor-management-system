import { useState } from "react";
import { materialTypeLabels, typeStyles } from "../../types/material";
import { formatDateAndTime, formatDateTimeString } from "../../utils/time";
import type { Material } from "../../types/material";

/* One material card in the teacher's list: type, title, student and subject chips, a line about
   the lesson it belongs to, the action that fits its type, and a menu with delete. Deleting is
   permanent, so it asks inside the card instead of in a browser popup. */

type MaterialRowProps = {
    material: Material;
    onDownload: (materialId: number, fileName: string) => void;
    onDelete: (material: Material) => void;
};

const actionClass =
    "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

export default function MaterialRow({ material, onDownload, onDelete }: MaterialRowProps) {
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [noteOpen, setNoteOpen] = useState(false);

    const lessonLine = material.lessonDate && material.lessonStartTime
        ? `משיעור: ${formatDateAndTime(material.lessonDate, material.lessonStartTime)}`
        : "חומר כללי";

    return (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-md px-2 py-0.5 text-xs font-bold ${typeStyles[material.type] ?? "bg-slate-100 text-slate-500"}`}>
                            {materialTypeLabels[material.type]}
                        </span>
                        <span className="text-base font-bold text-slate-900">{material.title}</span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
                            {material.studentFirstName} {material.studentLastName}
                        </span>
                        {material.lessonSubject && (
                            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">{material.lessonSubject}</span>
                        )}
                    </div>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm text-slate-500">
                        {material.description && material.type !== "NOTE" && <span className="truncate">{material.description}</span>}
                        {material.description && material.type === "NOTE" && !noteOpen && (
                            <span className="max-w-full truncate">{material.description}</span>
                        )}
                        <span className="text-xs text-slate-400">
                            {lessonLine} · הועלה <span dir="ltr" className="inline-block">{formatDateTimeString(material.uploadedAt)}</span>
                        </span>
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    {material.type === "LINK" && material.url && (
                        <a href={material.url} target="_blank" rel="noreferrer" className={actionClass}>פתיחת קישור</a>
                    )}
                    {material.type === "FILE" && material.fileName && (
                        <button onClick={() => onDownload(material.id, material.fileName as string)} className={actionClass}>הורדה</button>
                    )}
                    {material.type === "NOTE" && (
                        <button onClick={() => setNoteOpen((v) => !v)} className={actionClass}>{noteOpen ? "סגירת הערה" : "קריאת הערה"}</button>
                    )}

                    <div className="relative">
                        <button
                            onClick={() => setMenuOpen((v) => !v)}
                            aria-label="פעולות נוספות"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-lg leading-none text-slate-500 hover:bg-slate-100"
                        >
                            &#8942;
                        </button>
                        {menuOpen && (
                            <div className="absolute end-0 top-9 z-10 w-36 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
                                <button
                                    onClick={() => { setMenuOpen(false); setConfirming(true); }}
                                    className="block w-full px-4 py-2 text-start text-sm text-rose-600 hover:bg-rose-50"
                                >
                                    מחיקה
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {material.type === "NOTE" && noteOpen && (
                <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-50 px-3.5 py-3 text-sm text-slate-800">{material.description}</p>
            )}

            {confirming && (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm">
                    <span className="flex-1 text-rose-900">
                        <b className="font-bold">למחוק את החומר?</b> הוא יימחק גם אצל {material.studentFirstName} ואי אפשר לשחזר אותו.
                    </span>
                    <button
                        onClick={() => { setConfirming(false); onDelete(material); }}
                        className="rounded-full bg-rose-600 px-3.5 py-1 font-semibold text-white hover:bg-rose-700"
                    >
                        כן, למחוק
                    </button>
                    <button onClick={() => setConfirming(false)} className="rounded-full border border-slate-200 bg-white px-3.5 py-1 font-medium text-slate-700 hover:bg-slate-50">
                        חזרה
                    </button>
                </div>
            )}
        </div>
    );
}
