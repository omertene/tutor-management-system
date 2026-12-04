import NavBar from "../components/NavBar";
import AccountSection from "../components/settings/AccountSection";
import SubjectsSection from "../components/settings/SubjectsSection";
import PaymentDetailsSection from "../components/settings/PaymentDetailsSection";
import { teacherLinks } from "../constants/navLinks";

/* Teacher-only config page: where students send money, the teacher's own login, and the
   subjects lessons can be booked under (those can also be created inline from the booking
   dropdown). Two columns on a wide screen so nothing needs a long scroll. */
function SettingsPage() {
    return (
        <div className="min-h-screen bg-slate-50">
            <NavBar homePath="/teacher" links={teacherLinks} />

            <main className="mx-auto max-w-6xl px-4 py-8">
                <h1 className="text-3xl font-extrabold text-slate-900">הגדרות</h1>

                <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[1.35fr_1fr]">
                    <PaymentDetailsSection />

                    <div className="flex flex-col gap-5">
                        <AccountSection />
                        <SubjectsSection />
                    </div>
                </div>
            </main>
        </div>
    );
}

export default SettingsPage;
