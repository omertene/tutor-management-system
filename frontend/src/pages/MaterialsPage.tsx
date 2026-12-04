import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import NavBar from "../components/NavBar";
import StudentMaterialsView from "../components/materials/StudentMaterialsView";
import TeacherMaterialsView from "../components/materials/TeacherMaterialsView";
import { useMaterials } from "../hooks/useMaterials";
import { decodeToken } from "../utils/jwt";
import { studentLinks, teacherLinks } from "../constants/navLinks";

/* Materials page for both roles - the teacher can also add and delete, a
   student can only view and download their own */
function MaterialsPage() {
    /* ProtectedRoute guarantees a token before this page renders - the ?? ""
       keeps decodeToken's signature honest, its try/catch handles a bad value */
    const token = localStorage.getItem("token") ?? "";
    const { role } = decodeToken(token);
    const isTeacher = role === "TEACHER";

    const {
        materials, students, subjects,
        errorMessage, setErrorMessage,
        addMaterial, downloadMaterial, deleteMaterial,
    } = useMaterials(role);

    /* "?lesson=ID" (from the student's lessons page) narrows the list to one lesson's materials */
    const [searchParams, setSearchParams] = useSearchParams();
    const lessonIdParam = searchParams.get("lesson");
    const lessonIdFilter = lessonIdParam !== null && /^\d+$/.test(lessonIdParam) ? Number(lessonIdParam) : null;

    /* "?material=ID" (from the student file) shows just that material */
    const materialParam = searchParams.get("material");
    const materialIdFilter = materialParam !== null && /^\d+$/.test(materialParam) ? Number(materialParam) : null;

    /* "?addStudent=ID&addLesson=ID" (from "add material" on a teacher's lesson) opens the form pre-filled.
       Read once, then removed from the address so a refresh doesn't reopen it */
    const [prefill] = useState(() => {
        const studentId = searchParams.get("addStudent");
        if (!isTeacher || !studentId || !/^\d+$/.test(studentId)) return null;
        const lessonId = searchParams.get("addLesson");
        return { studentId, lessonId: lessonId && /^\d+$/.test(lessonId) ? lessonId : "" };
    });
    useEffect(() => {
        if (prefill) setSearchParams({}, { replace: true });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath={isTeacher ? "/teacher" : "/student"} links={isTeacher ? teacherLinks : studentLinks} />

            <main className="max-w-6xl mx-auto px-4 py-8">
                {!isTeacher && <h1 className="text-2xl font-semibold text-slate-900">חומרי לימוד</h1>}
                {errorMessage && <p className="text-sm text-red-600 mt-3">{errorMessage}</p>}

                {isTeacher ? (
                    <TeacherMaterialsView
                        materials={materials}
                        students={students}
                        subjects={subjects}
                        prefill={prefill}
                        lessonIdFilter={lessonIdFilter}
                        materialIdFilter={materialIdFilter}
                        onClearLessonFilter={() => setSearchParams({})}
                        onCreated={addMaterial}
                        onDownload={downloadMaterial}
                        onDelete={deleteMaterial}
                        onError={setErrorMessage}
                    />
                ) : (
                    <StudentMaterialsView
                        materials={materials}
                        lessonIdFilter={lessonIdFilter}
                        onClearLessonFilter={() => setSearchParams({})}
                        onDownload={downloadMaterial}
                    />
                )}
            </main>
        </div>
    );
}

export default MaterialsPage;
