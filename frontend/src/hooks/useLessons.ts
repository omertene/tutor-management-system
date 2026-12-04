import { useEffect, useState } from "react";
import { apiFetch, readErrorMessage } from "../utils/api";
import type { Student, Subject } from "../types";
import type { Lesson } from "../types/lesson";
import { STUDENT_MIN_CANCEL_NOTICE_HOURS } from "../types/lesson";

/* Lessons for whichever role is viewing, plus the reference data the teacher's
   booking form needs. The teacher sees every lesson, a student sees only
   their own, from a different endpoint. */
export function useLessons(role: string) {
    const isTeacher = role === "TEACHER";

    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [subjects, setSubjects] = useState<Subject[]>([]);
    const [students, setStudents] = useState<Student[]>([]);
    const [errorMessage, setErrorMessage] = useState("");

    /* Loads lessons, subjects, and (for a teacher) the student list */
    useEffect(() => {
        async function load() {
            const lessonsRes = await apiFetch(isTeacher ? `/teacher/lessons` : `/student/lessons`);
            if (lessonsRes.ok) setLessons((await lessonsRes.json()) as Lesson[]);
            else setErrorMessage("טעינת השיעורים נכשלה");

            const subjectsRes = await apiFetch(`/subjects`);
            if (subjectsRes.ok) setSubjects((await subjectsRes.json()) as Subject[]);
            else setErrorMessage("טעינת המקצועות נכשלה");

            if (isTeacher) {
                const studentsRes = await apiFetch(`/teacher/students`);
                if (studentsRes.ok) setStudents((await studentsRes.json()) as Student[]);
                else setErrorMessage("טעינת התלמידים נכשלה");
            }
        }
        load();
    }, [isTeacher]);

    /* Teacher books a lesson on behalf of a chosen student. Returns false so the
       caller can tell a rejected booking from a successful one */
    async function createLesson(body: {
        studentId: number;
        subjectId: number;
        date: string;
        startTime: string;
        endTime: string;
    }): Promise<boolean> {
        setErrorMessage("");

        const response = await apiFetch(`/teacher/lessons`, {
            method: "POST",
            body: JSON.stringify(body),
        });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "יצירת השיעור נכשלה"));
            return false;
        }

        const created: Lesson = await response.json();
        setLessons((current) => [...current, created]);
        return true;
    }

    /* Creates a new subject straight from the booking dropdown and hands it back
       so booking can continue without a page navigation */
    async function createSubject(name: string): Promise<Subject | null> {
        setErrorMessage("");

        const response = await apiFetch(`/subjects`, {
            method: "POST",
            body: JSON.stringify({ name }),
        });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "הוספת המקצוע נכשלה"));
            return null;
        }

        const created: Subject = await response.json();
        setSubjects((current) => [...current, created]);
        return created;
    }

    /* A lesson can only be canceled while SCHEDULED, or COMPLETED for a teacher -
       mirrors the backend rule, used to decide whether to show the Cancel button */
    function canCancelLesson(lesson: Lesson): boolean {
        if (lesson.status === "SCHEDULED") {
            if (!isTeacher) {
                const lessonStart = new Date(`${lesson.date}T${lesson.startTime}`);
                const minCancelTime = new Date();
                minCancelTime.setHours(minCancelTime.getHours() + STUDENT_MIN_CANCEL_NOTICE_HOURS);
                if (lessonStart < minCancelTime) return false;
            }
            return true;
        }
        if (lesson.status === "COMPLETED") return isTeacher;
        return false;
    }

    /* Cancels a lesson - confirms first if it was COMPLETED, since that reverses
       real revenue/debt */
    async function cancelLesson(lesson: Lesson) {
        setErrorMessage("");

        if (lesson.status === "COMPLETED") {
            const confirmed = window.confirm(
                "לבטל שיעור שכבר הושלם? הביטול יבטל את ההשפעה שלו על החוב וההכנסות."
            );
            if (!confirmed) return;
        }

        const response = await apiFetch(`/lessons/${lesson.id}`, { method: "DELETE" });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "ביטול השיעור נכשל"));
            return;
        }

        const cancelled: Lesson = await response.json();
        setLessons((current) => current.map((l) => (l.id === lesson.id ? cancelled : l)));
    }

    /* Teacher marks a lesson as completed, so it counts toward the student's debt */
    async function completeLesson(lessonId: number) {
        setErrorMessage("");

        const response = await apiFetch(`/teacher/lessons/${lessonId}/complete`, { method: "PATCH" });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "סימון השיעור כהושלם נכשל"));
            return;
        }

        const completed: Lesson = await response.json();
        setLessons((current) => current.map((l) => (l.id === lessonId ? completed : l)));
    }

    /* Teacher sets one lesson's price by hand. Returns true when it was saved */
    async function updateLessonPrice(lessonId: number, price: number): Promise<boolean> {
        setErrorMessage("");

        const response = await apiFetch(`/teacher/lessons/${lessonId}/price`, {
            method: "PATCH",
            body: JSON.stringify({ price }),
        });

        if (!response.ok) {
            setErrorMessage(await readErrorMessage(response, "עדכון המחיר נכשל"));
            return false;
        }

        const updated: Lesson = await response.json();
        setLessons((current) => current.map((l) => (l.id === lessonId ? updated : l)));
        return true;
    }

    return {
        lessons, subjects, students,
        errorMessage, setErrorMessage,
        createLesson, createSubject,
        canCancelLesson, cancelLesson, completeLesson, updateLessonPrice,
    };
}
