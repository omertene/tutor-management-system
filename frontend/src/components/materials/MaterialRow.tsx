import { useState } from "react";
import { Link } from "react-router-dom";
import { materialTypeLabels, typeStyles } from "../../types/material";
import { formatDateAndTime, formatDateTimeString } from "../../utils/time";
import { MaterialTypeIcon } from "./MaterialTypeIcon";
import SubjectChip from "../SubjectChip";
import type { Material } from "../../types/material";

/* One material card in the teacher's list: type, title, student and subject chips, a line about
   the lesson it belongs to, the action that fits its type, and a menu with delete. Deleting is
   permanent, so it asks inside the card instead of in a browser popup. */

type MaterialRowProps = {
    material: Material;
    /* start with a note already open (when the page shows just that one material) */
    openNote?: boolean;
    onDownload: (materialId: number, fileName: string) => void;
    onDelete: (material: Material) => void;
};

/* shared with the header row in the list so the columns line up */
export const materialGridClass = "md:grid-cols-[2.4fr_1.2fr_1.5fr_1.1fr_9.5rem]";

const actionClass =
    "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50";

export default function MaterialRow({ material, openNote = false, onDownload, onDelete }: MaterialRowProps) {
    const [menuOpen, setMenuOpen] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [noteOpen, setNoteOpen] = useState(openNote);

    return (
        <div className="px-5 py-4">
            <div className={`grid items-center gap-x-4 gap-y-2 ${materialGridClass}`}>
                {/* what it is: colored type icon, title, short description */}
                <div className="flex min-w-0 items-center gap-3">
                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${typeStyles[material.type] ?? "bg-slate-100 text-slate-500"}`} title={materialTypeLabels[material.type]}>
                        <MaterialTypeIcon type={material.type} className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">{material.title}</p>
                        <p className="truncate text-xs text-slate-500">
                            {materialTypeLabels[material.type]}
                            {material.description && !(material.type === "NOTE") ? ` · ${material.description}` : ""}
                            {material.type === "NOTE" && !noteOpen && material.description ? ` · ${material.description}` : ""}
                        </p>
                    </div>
                </div>

                <p className="text-sm font-semibold text-slate-800">
                    <span className="me-1 text-xs font-normal text-slate-400 md:hidden">תלמיד:</span>
                    <Link to={`/teacher/students/${material.studentId}`} className="hover:text-[#3249b0] hover:underline">
                        {material.studentFirstName} {material.studentLastName}
                    </Link>
                </p>

                {/* subject on top, its date underneath - both start at the same edge in every row */}
                <div className="flex flex-col items-start gap-1">
                    {material.lessonSubject && material.lessonDate && material.lessonStartTime ? (
                        <>
                            <SubjectChip name={material.lessonSubject} />
                            <span className="text-xs text-slate-500"><span dir="ltr" className="inline-block">{formatDateAndTime(material.lessonDate, material.lessonStartTime)}</span></span>
                        </>
                    ) : (
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">חומר כללי</span>
                    )}
                </div>

                <p className="text-sm text-slate-600"><span dir="ltr" className="inline-block">{formatDateTimeString(material.uploadedAt)}</span></p>

                <div className="flex items-center justify-end gap-2">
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
