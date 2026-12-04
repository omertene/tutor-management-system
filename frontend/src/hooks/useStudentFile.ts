import { useEffect, useState } from "react";
import { apiFetch } from "../utils/api";
import type { Student } from "../types";
import type { Lesson } from "../types/lesson";
import type { Payment, Debt } from "../types/payment";
import type { Material } from "../types/material";

/* Everything the teacher's student file shows about one student. There is no single endpoint for
   it yet, so it loads the teacher's lists once and keeps this student's part of each. */
export function useStudentFile(studentId: number) {
    const [student, setStudent] = useState<Student | null>(null);
    const [lessons, setLessons] = useState<Lesson[]>([]);
    const [payments, setPayments] = useState<Payment[]>([]);
    const [materials, setMaterials] = useState<Material[]>([]);
    const [debt, setDebt] = useState<Debt | null>(null);
    const [loading, setLoading] = useState(true);
    const [errorMessage, setErrorMessage] = useState("");

    useEffect(() => {
        let cancelled = false;
        async function load() {
            setLoading(true);
            setErrorMessage("");
            const [studentsRes, lessonsRes, paymentsRes, debtsRes, materialsRes] = await Promise.all([
                apiFetch(`/teacher/students/all`),
                apiFetch(`/teacher/lessons`),
                apiFetch(`/teacher/payments`),
                apiFetch(`/teacher/debts`),
                apiFetch(`/teacher/materials`),
            ]);
            if (cancelled) return;

            if (!studentsRes.ok) setErrorMessage("טעינת התלמיד נכשלה");
            else setStudent(((await studentsRes.json()) as Student[]).find((s) => s.id === studentId) ?? null);

            if (lessonsRes.ok) setLessons(((await lessonsRes.json()) as Lesson[]).filter((l) => l.studentId === studentId));
            if (paymentsRes.ok) setPayments(((await paymentsRes.json()) as Payment[]).filter((p) => p.studentId === studentId));
            if (debtsRes.ok) setDebt(((await debtsRes.json()) as Debt[]).find((d) => d.studentId === studentId) ?? null);
            if (materialsRes.ok) setMaterials(((await materialsRes.json()) as Material[]).filter((m) => m.studentId === studentId));

            setLoading(false);
        }
        void load();
        return () => { cancelled = true; };
    }, [studentId]);

    return { student, lessons, payments, materials, debt, loading, errorMessage };
}
