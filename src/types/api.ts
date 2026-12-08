/**
 * Types describing the EXISTING backend contracts, as inferred from the original frontend
 * source. Fields the original code treats as optional are optional here. The backend is not
 * part of this repository, so anything not exercised by the original code is left loose.
 */

export interface User {
  id?: string | number;
  studentEmail: string;
  whatsAppNumber?: string;
  createdAt?: string;
  /** Present once the student has saved a name through PUT /api/me/name. */
  displayName?: string;
  emailVerified?: boolean;
}

export interface SourceEvidence {
  title?: string;
  reference?: string;
  type?: string;
  quote?: string;
}

export interface RawMcq {
  id?: string | number;
  question?: string;
  prompt?: string;
  options?: unknown[];
  correctAnswer?: string;
  explanation?: string;
  sourceEvidence?: SourceEvidence[];
  type?: string;
}

export interface RawSubQuestion {
  question?: string;
  marks?: number | string;
}

export interface RawSaq {
  id?: string | number;
  question?: string;
  prompt?: string;
  totalMarks?: number | string;
  subQuestions?: RawSubQuestion[];
  sourceEvidence?: SourceEvidence[];
  type?: string;
}

export interface RawEssay {
  id?: string | number;
  question?: string;
  prompt?: string;
  correctAnswer?: string;
  sourceEvidence?: SourceEvidence[];
  type?: string;
}

/** The object stored in localStorage["currentExam"] (response of POST /api/generate-test, or a saved record's exam). */
export interface ExamPayload {
  examId?: string | number;
  title?: string;
  examTitle?: string;
  subject?: string;
  course?: string;
  module?: string;
  year?: string | number;
  studyYear?: string | number;
  yearOfStudy?: string | number;
  examType?: string;
  testType?: string;
  type?: string;
  mcqs?: RawMcq[];
  questions?: RawMcq[];
  saqs?: RawSaq[];
  essay?: RawEssay[] | RawEssay;
  requiresPaymentConfirmation?: boolean;
  startedAt?: number;
  [extra: string]: unknown;
}

export interface MarkingItem {
  id: string | number;
  correct?: boolean;
  explanation?: string;
  feedback?: string;
  score?: number;
  maxScore?: number;
}

export interface ExamResult {
  totalScore: number;
  totalMarks: number;
  mcqScore?: number;
  mcqTotal?: number;
  writtenScore?: number;
  writtenTotal?: number;
  mcqResults?: MarkingItem[];
  writtenResults?: MarkingItem[];
}

/** One element of GET /api/exams → { exams: ExamRecord[] } */
export interface ExamRecord {
  examId?: string | number;
  attemptId?: string | number;
  testType?: string;
  title?: string;
  subject?: string;
  year?: string | number;
  exam?: ExamPayload;
  answers?: Record<string, unknown>;
  result?: ExamResult | null;
  completedAt?: string;
  generatedAt?: string;
}

export interface TrialsResponse {
  available?: Partial<Record<"cat" | "exam", boolean>>;
}

export interface PaymentStatus {
  status?: string;
  used?: boolean;
  testType?: string;
}

export interface AdminAssessment {
  testType?: string;
  title?: string;
  subject?: string;
  year?: string | number;
  completedAt?: string;
  score?: number | null;
  totalMarks?: number | null;
}

export interface AdminUser {
  id: string | number;
  displayName?: string;
  studentEmail?: string;
  whatsAppNumber?: string;
  emailVerified?: boolean;
  createdAt?: string;
  assessments?: AdminAssessment[];
}

export interface AdminUsersResponse {
  users?: AdminUser[];
  adminUserId?: string | number;
  verificationStats?: { recentlyDeleted?: number };
}

export interface SharedCat {
  title?: string;
  subject?: string;
  year?: string | number;
  totalScore: number;
  totalMarks: number;
  questionCount: number;
}

export type AmbassadorStatus =
  | "pending"
  | "active"
  | "suspended"
  | "rejected"
  | "ended";
export type CommissionStatus = "held" | "payable" | "paid" | "reversed";

export interface AmbassadorApplicationInput {
  campus: string;
  yearOfStudy: string;
  whatsappNumber: string;
  payoutMpesaNumber: string;
  planText: string;
  termsAccepted: boolean;
}

export interface CommissionPolicy {
  cat: number;
  exam: number;
  holdDays: number;
  payoutMinimum: number;
  payoutDayOfMonth: number;
  currency: string;
}

export interface AmbassadorProfile {
  id: number;
  status: AmbassadorStatus;
  campus: string;
  yearOfStudy: string;
  whatsappNumber: string;
  payoutMpesaNumber: string;
  referralCode: string;
  referralPath: string;
  termStartsOn: string | null;
  termEndsOn: string | null;
  rejectionReason: string;
  appliedAt: string | null;
  reviewedAt: string | null;
  termsVersion: string;
}

export interface AmbassadorMonthlySummary {
  month: string;
  cat: { payments: number; commission: number };
  exam: { payments: number; commission: number };
  statuses: Record<CommissionStatus, number>;
  commission: number;
}

export interface AmbassadorPayout {
  id: number;
  amount: number;
  reference: string | null;
  note: string | null;
  status: string;
  commissionCount: number;
  paidAt: string | null;
}

export interface AmbassadorDashboard {
  counts: {
    signups: number;
    verifiedStudents: number;
    payingStudents: number;
  };
  commissions: {
    held: number;
    payable: number;
    paid: number;
    reversed: number;
    lifetime: number;
    currency: string;
  };
  nextPayout: {
    amount: number;
    minimum: number;
    eligible: boolean;
    expectedOn: string;
    note: string;
  };
  monthly: AmbassadorMonthlySummary[];
  payouts: AmbassadorPayout[];
  policy: CommissionPolicy;
  asOf: string;
}

export interface AmbassadorResponse {
  ambassador: AmbassadorProfile | null;
  dashboard: AmbassadorDashboard | null;
}

export interface AdminAmbassador {
  id: string | number;
  status: AmbassadorStatus;
  campus: string | null;
  yearOfStudy: string | null;
  referralCode: string;
  planText: string | null;
  payoutMpesaNumber: string | null;
  termStartsOn: string | null;
  termEndsOn: string | null;
  rejectionReason: string | null;
  appliedAt: string | null;
  reviewedAt: string | null;
  termsVersion: string | null;
  userId: string | number;
  displayName: string | null;
  studentEmail: string;
  whatsAppNumber: string | null;
  emailVerified: boolean;
  referredSignups: number;
  heldAmount: number;
  payableAmount: number;
  paidAmount: number;
  reversedAmount: number;
  commissionCount: number;
  reversedCount: number;
}

export interface AdminAmbassadorsResponse {
  ambassadors: AdminAmbassador[];
  policy: CommissionPolicy;
}

export interface CommissionLedgerRow {
  id: number;
  ambassador: {
    id: number;
    name: string;
    email: string;
    phone: string;
    campus: string;
    payoutMpesaNumber: string;
  };
  referred: {
    name: string;
    email: string;
    phone: string;
    verified: boolean;
    joinedAt: string | null;
  };
  testType: string;
  paymentAmount: number;
  commissionAmount: number;
  status: CommissionStatus;
  holdUntil: string | null;
  paidAt: string | null;
  createdAt: string;
  reversedAt: string | null;
  reversalReason: string;
  receiptNumber: string | null;
  payerPhone: string | null;
  payout: {
    id: number;
    reference: string | null;
    paidAt: string | null;
  } | null;
  flags: string[];
}

export interface CommissionLedgerResponse {
  commissions: CommissionLedgerRow[];
  policy: CommissionPolicy;
}

export interface AmbassadorFraudResponse {
  windowDays: number;
  referralAttempts: {
    reason: string;
    count: number;
    lastSeenAt: string | null;
  }[];
  blockedAttempts: number;
  suspicious: CommissionLedgerRow[];
  unverifiedCommissions: number;
  exposure: { count: number; amount: number };
  ledger: CommissionLedgerRow[];
}
