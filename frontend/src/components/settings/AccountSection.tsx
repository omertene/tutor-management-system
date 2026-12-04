import { useState } from "react";
import { apiFetch, readErrorMessage } from "../../utils/api";
import { decodeToken } from "../../utils/jwt";
import { validateEmailField, validatePasswordField } from "../../utils/fieldValidation";

const saveButtonClass = "px-4 py-2 rounded-xl bg-[#1e2a66] text-white text-sm font-medium hover:bg-[#18214f] transition-colors";
const fieldLabelClass = "block text-sm font-medium text-slate-700 mb-1";

/* Lets the teacher change their own login email/password. Collapsed by
   default so the fields aren't sitting open the moment the page loads. */
export default function AccountSection() {
    const [showForm, setShowForm] = useState(false);
    /* the login email shown at the top; it follows a change made here (the token still holds the old one) */
    const [currentEmail, setCurrentEmail] = useState(() => {
        try {
            return decodeToken(localStorage.getItem("token") ?? "").email;
        } catch {
            return "";
        }
    });
    const [email, setEmail] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    /* Validates and sends the new email */
    async function handleUpdateEmail() {
        setErrorMessage("");
        setSuccessMessage("");

        const fieldError = validateEmailField(email);
        if (fieldError) {
            setErrorMessage(fieldError);
            return;
        }

        try {
            const response = await apiFetch(`/teacher/me/email`, {
                method: "PATCH",
                body: JSON.stringify({ email }),
            });

            if (!response.ok) {
                setErrorMessage(await readErrorMessage(response, "עדכון האימייל נכשל"));
                return;
            }

            setSuccessMessage("אימייל ההתחברות עודכן. בכניסה הבאה יש להתחבר עם האימייל החדש.");
            setCurrentEmail(email.trim());
            setShowForm(false);
            setEmail("");
        } catch {
            setErrorMessage("אין חיבור לשרת. נסו שוב.");
        }
    }

    /* Validates and sends the new password */
    async function handleResetPassword() {
        setErrorMessage("");
        setSuccessMessage("");

        const fieldError = validatePasswordField(newPassword);
        if (fieldError) {
            setErrorMessage(fieldError);
            return;
        }

        try {
            const response = await apiFetch(`/teacher/me/password`, {
                method: "PATCH",
                body: JSON.stringify({ newPassword }),
            });

            if (!response.ok) {
                setErrorMessage(await readErrorMessage(response, "עדכון הסיסמה נכשל"));
                return;
            }

            setSuccessMessage("הסיסמה עודכנה. בכניסה הבאה יש להתחבר עם הסיסמה החדשה.");
            setShowForm(false);
            setNewPassword("");
        } catch {
            setErrorMessage("אין חיבור לשרת. נסו שוב.");
        }
    }

    return (
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-lg font-extrabold text-slate-900">החשבון שלך</h2>
            <p className="mt-1 text-sm text-slate-500">האימייל והסיסמה שבהם אתם נכנסים למערכת.</p>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3">
                <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-500">אימייל התחברות</p>
                    <p dir="ltr" className="truncate text-start text-sm font-semibold text-slate-900">{currentEmail}</p>
                </div>
                <button
                    onClick={() => { setShowForm((v) => !v); setErrorMessage(""); setSuccessMessage(""); }}
                    className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                    {showForm ? "סגירה" : "שינוי אימייל או סיסמה"}
                </button>
            </div>

            {successMessage && <p className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700">&#10003; {successMessage}</p>}

            {showForm && (
                <div className="mt-4 space-y-5">
                    <div>
                        <label className={fieldLabelClass}>אימייל התחברות חדש</label>
                        <div className="flex gap-2">
                            <input
                                type="email"
                                dir="ltr"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                onKeyDown={(e) => e.key === "Enter" && handleUpdateEmail()}
                                placeholder="name@example.com"
                                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-start text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0] focus:border-[#3249b0]"
                            />
                            <button onClick={handleUpdateEmail} className={saveButtonClass}>שמירה</button>
                        </div>
                    </div>

                    <div>
                        <label className={fieldLabelClass}>סיסמה חדשה</label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    value={newPassword}
                                    onChange={(e) => setNewPassword(e.target.value)}
                                    onKeyDown={(e) => e.key === "Enter" && handleResetPassword()}
                                    placeholder="סיסמה חדשה"
                                    className="w-full rounded-xl border border-slate-300 ps-3 pe-16 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#3249b0] focus:border-[#3249b0]"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((v) => !v)}
                                    className="absolute end-2 top-1/2 -translate-y-1/2 text-xs font-medium text-slate-500 hover:text-slate-700"
                                >
                                    {showPassword ? "הסתרה" : "הצגה"}
                                </button>
                            </div>
                            <button onClick={handleResetPassword} className={saveButtonClass}>שמירה</button>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">לפחות 8 תווים, כולל אות וספרה</p>
                    </div>

                    {errorMessage && <p className="text-sm text-red-600">{errorMessage}</p>}
                </div>
            )}
        </section>
    );
}
