export type PaymentMethod = "CASH" | "BANK_TRANSFER" | "BIT" | "CREDIT_CARD" | "PAYBOX";

export type Payment = {
    id: number;
    studentId: number;
    studentFirstName: string;
    studentLastName: string;
    amount: number;
    method: PaymentMethod;
    notes: string;
    paymentDate: string;
    createdAt: string;
};

export type Debt = {
    studentId: number;
    studentFirstName: string;
    studentLastName: string;
    totalOwed: number;
    totalPaid: number;
    debt: number;
};

/* Insertion order drives the dropdown order - Paybox and Bit listed first,
   matching how the teacher actually gets paid most often */
export const methodLabels: Record<PaymentMethod, string> = {
    PAYBOX: "פייבוקס",
    BIT: "ביט",
    CASH: "מזומן",
    BANK_TRANSFER: "העברה בנקאית",
    CREDIT_CARD: "כרטיס אשראי",
};

/* Where the student sends money - set by the teacher in Settings. Any field can be empty. */
export type PaymentDetails = {
    payeeName: string | null;
    bankName: string | null;
    bankBranch: string | null;
    bankAccount: string | null;
    bitPhone: string | null;
    payboxPhone: string | null;
};

/* True when at least one payment method has been filled in */
export function hasPaymentDetails(details: PaymentDetails | null): boolean {
    if (!details) return false;
    return Boolean(details.bitPhone || details.payboxPhone || details.bankAccount);
}
