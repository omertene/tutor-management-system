import { useState } from "react";
import ListPager from "../ListPager";
import StudentPicker from "../StudentPicker";
import AddMaterialForm from "./AddMaterialForm";
import MaterialRow, { materialGridClass } from "./MaterialRow";
import { usePagination } from "../../hooks/usePagination";
import { formatDateAndTime } from "../../utils/time";
import type { Material, MaterialType } from "../../types/material";
import type { Student, Subject } from "../../types";

/* The teacher's materials screen: a collapsible add-material card on top, then the list with type
   tabs, search, and student / subject filters. */

const MATERIALS_PER_PAGE = 10;

type TabKey = "ALL" | MaterialType;

const tabs: { key: TabKey; label: string }[] = [
    { key: "ALL", label: "הכל" },
    { key: "NOTE", label: "הערות" },
    { key: "LINK", label: "קישורים" },
    { key: "FILE", label: "קבצים" },
];

const filterInputClass =
    "rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0]";

type TeacherMaterialsViewProps = {
    materials: Material[];
    students: Student[];
    subjects: Subject[];
    /* set when the page was opened from "add material" on a lesson */
    prefill: { studentId: string; lessonId: string } | null;
    lessonIdFilter: number | null;
    /* "?material=ID": show just that one (from the student file) */
    materialIdFilter: number | null;
    onClearLessonFilter: () => void;
    onCreated: (material: Material) => void;
    onDownload: (materialId: number, fileName: string) => void;
    onDelete: (material: Material) => void;
    onError: (message: string) => void;
};

export default function TeacherMaterialsView({
    materials, students, subjects, prefill, lessonIdFilter, materialIdFilter, onClearLessonFilter, onCreated, onDownload, onDelete, onError,
}: TeacherMaterialsViewProps) {
    const [showForm, setShowForm] = useState(prefill !== null);
    const [tab, setTab] = useState<TabKey>("ALL");
    const [search, setSearch] = useState("");
    const [studentFilter, setStudentFilter] = useState("");
    const [subjectFilter, setSubjectFilter] = useState("ALL");

    const query = search.trim().toLowerCase();

    /* everything except the tab, so each tab can show how many it would contain */
    const beforeTab = materials
        .filter((m) => lessonIdFilter === null || m.lessonId === lessonIdFilter)
        .filter((m) => materialIdFilter === null || m.id === materialIdFilter)
        .filter((m) => !studentFilter || String(m.studentId) === studentFilter)
        .filter((m) => subjectFilter === "ALL" || m.lessonSubject === subjectFilter)
        .filter((m) => !query || `${m.studentFirstName} ${m.studentLastName}`.toLowerCase().includes(query) || m.title.toLowerCase().includes(query));

    const countOf = (key: TabKey) => (key === "ALL" ? beforeTab.length : beforeTab.filter((m) => m.type === key).length);

    const filtered = beforeTab
        .filter((m) => tab === "ALL" || m.type === tab)
        .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));

    const { page, totalPages, visibleItems, setPage } = usePagination(
        filtered, MATERIALS_PER_PAGE, `${tab}|${search}|${studentFilter}|${subjectFilter}|${lessonIdFilter}|${materialIdFilter}`
    );

    const lessonMaterial = lessonIdFilter !== null ? materials.find((m) => m.lessonId === lessonIdFilter) : undefined;

    return (
        <>
            <div className="flex flex-wrap items-center justify-between gap-3">
                <h1 className="text-3xl font-extrabold text-slate-900">חומרי לימוד</h1>
                <button
                    onClick={() => setShowForm((v) => !v)}
                    className="flex items-center gap-2 rounded-xl bg-[#1e2a66] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#18214f]"
                >
                    {showForm ? <>&#10005; סגירת טופס הוספה</> : <>+ הוספת חומר</>}
                </button>
            </div>

            {showForm && <AddMaterialForm students={students} prefill={prefill} onCreated={onCreated} onError={onError} />}

            {materialIdFilter !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c7cdea] bg-[#eef1f8] px-5 py-3">
                    <p className="text-sm font-semibold text-[#27377d]">מוצג חומר אחד</p>
                    <button onClick={onClearLessonFilter} className="rounded-full border border-[#c7cdea] bg-white px-4 py-1.5 text-sm font-medium text-[#27377d] hover:bg-slate-50">
                        הצגת כל החומרים
                    </button>
                </div>
            )}

            {lessonIdFilter !== null && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#c7cdea] bg-[#eef1f8] px-5 py-3">
                    <p className="text-sm font-semibold text-[#27377d]">
                        מסונן לפי שיעור{lessonMaterial?.lessonSubject ? `: ${lessonMaterial.lessonSubject}` : ""}
                        {lessonMaterial?.lessonDate && lessonMaterial.lessonStartTime && (
                            <span className="font-normal"> · <span dir="ltr" className="inline-block">{formatDateAndTime(lessonMaterial.lessonDate, lessonMaterial.lessonStartTime)}</span></span>
                        )}
                    </p>
                    <button onClick={onClearLessonFilter} className="rounded-full border border-[#c7cdea] bg-white px-4 py-1.5 text-sm font-medium text-[#27377d] hover:bg-slate-50">
                        הצגת כל החומרים
                    </button>
                </div>
            )}

            <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
                        {tabs.map((t) => (
                            <button
                                key={t.key}
                                onClick={() => setTab(t.key)}
                                className={`rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                                    tab === t.key ? "bg-[#1e2a66] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                                }`}
                            >
                                {t.label} <span className={tab === t.key ? "text-white/70" : "text-slate-400"}>({countOf(t.key)})</span>
                            </button>
                        ))}
                    </div>
                    <p className="text-sm text-slate-500">מציג {filtered.length} חומרי לימוד</p>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    <div className="relative min-w-52 flex-1">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute end-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                            <circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" />
                        </svg>
                        <input
                            type="text"
                            placeholder="חיפוש לפי תלמיד או כותרת..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className={`${filterInputClass} w-full pe-10`}
                        />
                    </div>
                    <StudentPicker students={students} value={studentFilter} onChange={setStudentFilter} clearLabel="כל התלמידים" className="w-48" />
                    <select value={subjectFilter} onChange={(e) => setSubjectFilter(e.target.value)} className={`${filterInputClass} w-44`}>
                        <option value="ALL">כל המקצועות</option>
                        {subjects.map((subject) => (
                            <option key={subject.id} value={subject.name}>{subject.name}</option>
                        ))}
                    </select>
                </div>
            </section>

            <section className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className={`hidden gap-x-4 border-b border-slate-100 bg-slate-50 px-5 py-2.5 text-xs font-semibold text-slate-500 md:grid ${materialGridClass}`}>
                    <span>חומר</span><span>תלמיד</span><span>שיעור</span><span>הועלה בתאריך</span><span className="text-end">פעולות</span>
                </div>
                <div className="divide-y divide-slate-100">
                    {visibleItems.length === 0 && (
                        <p className="px-4 py-10 text-center text-sm text-slate-500">
                            {materials.length === 0 ? "אין חומרי לימוד עדיין." : "לא נמצאו חומרים התואמים לחיפוש."}
                        </p>
                    )}
                    {visibleItems.map((material) => (
                        <MaterialRow key={material.id} material={material} openNote={materialIdFilter !== null} onDownload={onDownload} onDelete={onDelete} />
                    ))}
                </div>
            </section>

            {filtered.length > MATERIALS_PER_PAGE && (
                <ListPager page={page} totalPages={totalPages} totalItems={filtered.length} perPage={MATERIALS_PER_PAGE} onChange={setPage} />
            )}
        </>
    );
}
