import { useSearchParams } from "react-router-dom";
import NavBar from "../components/NavBar";
import TeacherPaymentsView from "../components/payments/TeacherPaymentsView";
import StudentPaymentsView from "../components/payments/StudentPaymentsView";
import { usePayments } from "../hooks/usePayments";
import { decodeToken } from "../utils/jwt";
import { studentLinks, teacherLinks } from "../constants/navLinks";

/* Payments page for both roles - the teacher sees balances, the record-payment form and the
   payment history, a student sees their own payments and balance */
function PaymentsPage() {
    /* ProtectedRoute guarantees a token before this page renders - the ?? ""
       keeps decodeToken's signature honest, its try/catch handles a bad value */
    const token = localStorage.getItem("token") ?? "";
    const { role } = decodeToken(token);
    const isTeacher = role === "TEACHER";
    /* "?student=ID" (from the student file) starts the record-payment form on that student */
    const [searchParams] = useSearchParams();
    const studentParam = searchParams.get("student");
    const initialStudentId = studentParam && /^\d+$/.test(studentParam) ? studentParam : "";

    const {
        payments, students, allDebts, ownDebt,
        errorMessage, setErrorMessage,
        createPayment, updatePayment, cancelPayment,
    } = usePayments(role);

    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath={isTeacher ? "/teacher" : "/student"} links={isTeacher ? teacherLinks : studentLinks} />

            <main className="max-w-6xl mx-auto px-4 py-8">
                {errorMessage && <p className="text-sm text-red-600 mt-3">{errorMessage}</p>}

                {!isTeacher && <StudentPaymentsView payments={payments} ownDebt={ownDebt} />}

                {isTeacher && (
                    <TeacherPaymentsView
                        payments={payments}
                        students={students}
                        debts={allDebts}
                        onCreate={createPayment}
                        onUpdate={updatePayment}
                        onCancel={cancelPayment}
                        onError={setErrorMessage}
                        initialStudentId={initialStudentId}
                    />
                )}
            </main>
        </div>
    );
}

export default PaymentsPage;
