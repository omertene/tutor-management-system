import { useState } from "react";
import ListPager from "../ListPager";
import { usePagination } from "../../hooks/usePagination";
import { formatShortDateString, formatTimeOfDay } from "../../utils/time";
import { materialTypeLabels, typeStyles } from "../../types/material";
import type { Material, MaterialType } from "../../types/material";

/* The student's materials screen: filter chips, search, and one card per material
   with the action that fits its type (read note / open link / download file). */

type StudentMaterialsViewProps = {
    materials: Material[];
    lessonIdFilter: number | null;
    onClearLessonFilter: () => void;
    onDownload: (materialId: number, fileName: string) => void;
};

const MATERIALS_PER_PAGE = 5;
const NEW_FOR_DAYS = 7;
/* A note longer than this (or with line breaks) is cut to two lines on its card, with a "read note" button for the rest */
const LONG_NOTE_CHARS = 110;

function isLongNote(material: Material): boolean {
    return material.type === "NOTE" && (material.description.length > LONG_NOTE_CHARS || material.description.includes("\n"));
}

type TypeTab = "ALL" | MaterialType;
const tabs: { key: TypeTab; label: string }[] = [
    { key: "ALL", label: "הכל" },
    { key: "NOTE", label: "הערות" },
    { key: "FILE", label: "קבצים" },
    { key: "LINK", label: "קישורים" },
];

const inputClass = "rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0] focus:border-[#3249b0]";
const actionClass = "inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-1.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors";

/* A material counts as new for a week after the teacher uploaded it */
function isNewMaterial(uploadedAt: string): boolean {
    return Date.now() - new Date(uploadedAt).getTime() < NEW_FOR_DAYS * 86400000;
}

export default function StudentMaterialsView({ materials, lessonIdFilter, onClearLessonFilter, onDownload }: StudentMaterialsViewProps) {
    const [tab, setTab] = useState<TypeTab>("ALL");
    const [subjectFilter, setSubjectFilter] = useState("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    /* The note whose text is open in the reading dialog */
    const [readingNote, setReadingNote] = useState<Material | null>(null);

    /* Subjects that actually have materials - the dropdown only shows when there's a choice */
    const subjectNames = Array.from(new Set(materials.flatMap((m) => (m.lessonSubject ? [m.lessonSubject] : [])))).sort();

    const filtered = materials
        .filter((m) => lessonIdFilter === null || m.lessonId === lessonIdFilter)
        .filter((m) => tab === "ALL" || m.type === tab)
        .filter((m) => subjectFilter === "ALL" || m.lessonSubject === subjectFilter)
        .filter((m) => !searchQuery.trim() || m.title.toLowerCase().includes(searchQuery.trim().toLowerCase()))
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

    const { page, totalPages, visibleItems, setPage } = usePagination(
        filtered,
        MATERIALS_PER_PAGE,
        `${tab}|${subjectFilter}|${searchQuery}|${lessonIdFilter}`
    );

    const filterLesson = lessonIdFilter === null ? undefined : materials.find((m) => m.lessonId === lessonIdFilter);

    return (
        <>
            {lessonIdFilter !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c7d2fe] bg-[#eef1ff] px-5 py-3">
                    <div>
                        <p className="text-xs font-semibold text-[#3249b0]">החומרים של שיעור</p>
                        <p className="text-base font-bold text-slate-900">
                            {filterLesson?.lessonSubject ?? "שיעור"}
                            {filterLesson?.lessonDate && filterLesson.lessonStartTime && (
                                <span className="font-normal text-slate-600">
                                    {" "}&middot; {formatShortDateString(filterLesson.lessonDate)}, {formatTimeOfDay(filterLesson.lessonStartTime)}
                                </span>
                            )}
                        </p>
                    </div>
                    <button
                        onClick={onClearLessonFilter}
                        className="rounded-full border border-[#c7d2fe] bg-white px-4 py-1.5 text-sm font-semibold text-[#27377d] hover:bg-[#e0e6ff] transition-colors"
                    >
                        הצגת כל החומרים
                    </button>
                </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
                <input
                    type="text"
                    placeholder="חיפוש לפי כותרת..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className={`${inputClass} min-w-[200px] flex-1`}
                />
                {subjectNames.length > 1 && (
                    <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className={inputClass}>
                        <option value="ALL">כל המקצועות</option>
                        {subjectNames.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                )}
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
                {tabs.map(({ key, label }) => (
                    <button
                        key={key}
                        onClick={() => setTab(key)}
                        className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
                            tab === key
                                ? "border-[#1e2a66] bg-[#1e2a66] text-white"
                                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <div className="mt-4 flex flex-col gap-3">
                {visibleItems.length === 0 && (
                    <p className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
                        {materials.length === 0 ? "עדיין לא הועלו חומרי לימוד." : "לא נמצאו חומרים."}
                    </p>
                )}

                {visibleItems.map((material) => (
                    <article key={material.id} className="rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                            <div className="min-w-0 basis-full sm:basis-0 sm:flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${typeStyles[material.type] ?? "bg-slate-100 text-slate-500"}`}>
                                        {materialTypeLabels[material.type]}
                                    </span>
                                    <h2 className="text-lg font-extrabold text-slate-900">{material.title}</h2>
                                    {isNewMaterial(material.uploadedAt) && (
                                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-700">חדש!</span>
                                    )}
                                </div>
                                <div className="mt-2 flex flex-wrap items-center gap-2">
                                    {material.lessonSubject ? (
                                        <span className="rounded-full bg-[#eef1ff] px-2.5 py-0.5 text-xs font-semibold text-[#27377d]">{material.lessonSubject}</span>
                                    ) : (
                                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">חומר כללי</span>
                                    )}
                                    {material.description && (
                                        <p className={`min-w-0 w-full text-[15px] text-slate-600 sm:w-auto sm:flex-1 ${isLongNote(material) ? "line-clamp-2" : ""}`}>{material.description}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex w-full items-center justify-between gap-3 sm:w-auto sm:flex-col sm:items-end sm:justify-start sm:gap-2">
                                {material.lessonDate && material.lessonStartTime && (
                                    <span className="text-xs text-slate-500">
                                        מתוך השיעור ב-{formatShortDateString(material.lessonDate)}, {formatTimeOfDay(material.lessonStartTime)}
                                    </span>
                                )}
                                {isLongNote(material) && (
                                    <button onClick={() => setReadingNote(material)} className={actionClass}>קריאת הערה</button>
                                )}
                                {material.type === "LINK" && material.url && (
                                    <a href={material.url} target="_blank" rel="noreferrer" className={actionClass}>פתיחת קישור ↗</a>
                                )}
                                {material.type === "FILE" && material.fileName && (
                                    <button onClick={() => onDownload(material.id, material.fileName!)} className={actionClass}>הורדה</button>
                                )}
                            </div>
                        </div>
                    </article>
                ))}
            </div>

            {filtered.length > MATERIALS_PER_PAGE && (
                <ListPager page={page} totalPages={totalPages} totalItems={filtered.length} perPage={MATERIALS_PER_PAGE} onChange={setPage} hideCount />
            )}

            {readingNote && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4" onClick={() => setReadingNote(null)}>
                    <div role="dialog" aria-modal="true" className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
                        <h3 className="text-lg font-extrabold text-slate-900">{readingNote.title}</h3>
                        <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-slate-700">
                            {readingNote.description || "אין תוכן להערה הזאת."}
                        </p>
                        <button onClick={() => setReadingNote(null)} className="mt-5 w-full rounded-xl bg-[#1e2a66] py-2.5 text-sm font-semibold text-white hover:bg-[#18214f]">
                            סגירה
                        </button>
                    </div>
                </div>
            )}
        </>
    );
}
