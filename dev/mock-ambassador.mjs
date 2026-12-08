// DEV-ONLY stateful mock of the ambassador programme endpoints (see dev/mock-api.mjs).
// Fixture names/emails are fake. Student-facing responses stay aggregate-only, as in the real contract.
const POLICY = { cat: 5, exam: 20, holdDays: 7, payoutMinimum: 200, payoutDayOfMonth: 5, currency: "KSh" };
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const iso = (d) => new Date(d).toISOString();
const monthOf = (value) => String(value).slice(0, 7);

function makeCode(taken) {
  for (;;) {
    let code = "MDQ";
    for (let i = 0; i < 8; i += 1) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    if (!taken.has(code) && code !== "MDQ4X7K2ABC") return code;
  }
}

export function createAmbassadorMock({ json, readBody }) {
  const ambassadors = [
    {
      id: 1, userId: 11, status: "active", displayName: "Amani Wanjiru Njoroge-Kamau",
      studentEmail: "amani.wanjiru.njoroge-kamau.2022@students.uonbi.ac.ke", whatsAppNumber: "+254712345678",
      campus: "University of Nairobi — College of Health Sciences", yearOfStudy: "4", referralCode: "MDQAMANI07",
      planText: "I will share MDQ in our class WhatsApp groups and during revision sessions in the library every week.",
      payoutMpesaNumber: "+254712345678", termStartsOn: "2026-10-01", termEndsOn: "2027-03-31", rejectionReason: "",
      appliedAt: "2026-09-28T09:00:00Z", reviewedAt: "2026-09-30T09:00:00Z", termsVersion: "1", referredSignups: 42, emailVerified: true,
    },
    {
      id: 2, userId: 12, status: "pending", displayName: "Brian Otieno", studentEmail: "brian.otieno@students.jkuat.ac.ke",
      whatsAppNumber: "+254700111222", campus: "JKUAT", yearOfStudy: "3", referralCode: "MDQBRIAN02",
      planText: "Post my code in the year-3 group and answer questions about the free CAT.",
      payoutMpesaNumber: "+254700111222", termStartsOn: null, termEndsOn: null, rejectionReason: "",
      appliedAt: "2026-11-10T09:00:00Z", reviewedAt: null, termsVersion: "1", referredSignups: 0, emailVerified: true,
    },
  ];
  const person = { name: "Grace Wambui", email: "grace.wambui.long.address@students.uonbi.ac.ke", phone: "+254799000111", verified: true, joinedAt: "2026-10-20T10:00:00Z" };
  const ledger = [
    { id: 1, ambassadorId: 1, testType: "exam", paymentAmount: 79, commissionAmount: 20, status: "paid", createdAt: "2026-10-12T10:00:00Z", holdUntil: "2026-10-19T00:00:00Z", paidAt: "2026-11-05T10:00:00Z", receiptNumber: "SLK1N8Q2XA", payerPhone: "+254799000111", payout: { id: 1, reference: "SLK4N8Q2XA", paidAt: "2026-11-05T10:00:00Z" }, flags: [], referred: person },
    { id: 2, ambassadorId: 1, testType: "cat", paymentAmount: 30, commissionAmount: 5, status: "held", createdAt: "2026-11-14T10:00:00Z", holdUntil: "2026-11-21T00:00:00Z", paidAt: null, receiptNumber: "SLK2N8Q2XA", payerPhone: "+254799000111", payout: null, flags: [], referred: person },
    { id: 3, ambassadorId: 1, testType: "exam", paymentAmount: 79, commissionAmount: 20, status: "held", createdAt: "2026-11-15T10:00:00Z", holdUntil: "2026-11-22T00:00:00Z", paidAt: null, receiptNumber: "SLK3N8Q2XA", payerPhone: "+254712345678", payout: null, flags: ["payer_phone_matches_ambassador", "referred_email_unverified"], referred: { ...person, name: "Self Payer", verified: false } },
    { id: 4, ambassadorId: 1, testType: "cat", paymentAmount: 30, commissionAmount: 5, status: "payable", createdAt: "2026-11-01T10:00:00Z", holdUntil: "2026-11-08T00:00:00Z", paidAt: null, receiptNumber: "SLK4N8Q2XB", payerPhone: "+254799000111", payout: null, flags: [], referred: person },
    { id: 5, ambassadorId: 1, testType: "cat", paymentAmount: 30, commissionAmount: 5, status: "reversed", createdAt: "2026-10-25T10:00:00Z", holdUntil: "2026-11-01T00:00:00Z", paidAt: null, receiptNumber: "SLK5N8Q2XA", payerPhone: "+254799000111", payout: null, flags: [], reversedAt: "2026-11-02T10:00:00Z", reversalReason: "Refunded payment", referred: person },
  ];
  const payouts = [{ id: 1, ambassadorId: 1, amount: 20, reference: "SLK4N8Q2XA", note: null, status: "paid", commissionCount: 1, paidAt: "2026-11-05T10:00:00Z" }];
  let nextAmbassador = 3;
  let nextPayout = 2;

  const rowsOf = (id) => ledger.filter((row) => row.ambassadorId === id);
  const sum = (rows, status) => rows.filter((row) => row.status === status).reduce((total, row) => total + row.commissionAmount, 0);

  const adminView = (a) => {
    const rows = rowsOf(a.id);
    return {
      ...a, referredSignups: a.referredSignups,
      heldAmount: sum(rows, "held"), payableAmount: sum(rows, "payable"), paidAmount: sum(rows, "paid"), reversedAmount: sum(rows, "reversed"),
      commissionCount: rows.length, reversedCount: rows.filter((row) => row.status === "reversed").length,
    };
  };
  const profileOf = (a) => ({
    id: a.id, status: a.status, campus: a.campus, yearOfStudy: a.yearOfStudy, whatsappNumber: a.whatsAppNumber ?? "",
    payoutMpesaNumber: a.payoutMpesaNumber ?? "", referralCode: a.referralCode, referralPath: `/signup?ref=${a.referralCode}`,
    termStartsOn: a.termStartsOn, termEndsOn: a.termEndsOn, rejectionReason: a.rejectionReason ?? "", appliedAt: a.appliedAt,
    reviewedAt: a.reviewedAt, termsVersion: a.termsVersion,
  });
  const ledgerRow = (row) => {
    const a = ambassadors.find((item) => item.id === row.ambassadorId);
    return {
      id: row.id,
      ambassador: { id: a.id, name: a.displayName, email: a.studentEmail, phone: a.whatsAppNumber ?? "", campus: a.campus, payoutMpesaNumber: a.payoutMpesaNumber ?? "" },
      referred: row.referred, testType: row.testType, paymentAmount: row.paymentAmount, commissionAmount: row.commissionAmount, status: row.status,
      holdUntil: row.holdUntil, paidAt: row.paidAt, createdAt: row.createdAt, reversedAt: row.reversedAt ?? null, reversalReason: row.reversalReason ?? "",
      receiptNumber: row.receiptNumber, payerPhone: row.payerPhone, payout: row.payout, flags: row.flags,
    };
  };
  const dashboardOf = (a) => {
    const rows = rowsOf(a.id);
    const months = [...new Set(rows.map((row) => monthOf(row.createdAt)))].sort().reverse();
    const monthly = months.map((month) => {
      const inMonth = rows.filter((row) => monthOf(row.createdAt) === month && row.status !== "reversed");
      const bucket = (type) => ({ payments: inMonth.filter((row) => row.testType === type).length, commission: inMonth.filter((row) => row.testType === type).reduce((t, row) => t + row.commissionAmount, 0) });
      const statuses = { held: 0, payable: 0, paid: 0, reversed: 0 };
      rows.filter((row) => monthOf(row.createdAt) === month).forEach((row) => { statuses[row.status] += 1; });
      return { month, cat: bucket("cat"), exam: bucket("exam"), statuses, commission: bucket("cat").commission + bucket("exam").commission };
    });
    const held = sum(rows, "held"), payable = sum(rows, "payable"), paid = sum(rows, "paid"), reversed = sum(rows, "reversed");
    return {
      counts: { signups: a.referredSignups, verifiedStudents: Math.round(a.referredSignups * 0.75), payingStudents: new Set(rows.filter((row) => row.status !== "reversed").map((row) => row.payerPhone)).size },
      commissions: { held, payable, paid, reversed, lifetime: held + payable + paid, currency: POLICY.currency },
      nextPayout: { amount: payable, minimum: POLICY.payoutMinimum, eligible: payable >= POLICY.payoutMinimum, expectedOn: "2026-12-05", note: payable >= POLICY.payoutMinimum ? "Your payable balance is above the monthly minimum." : "Your payable balance is below the monthly minimum, so it rolls over." },
      monthly,
      payouts: payouts.filter((p) => p.ambassadorId === a.id).map(({ ambassadorId, ...rest }) => rest),
      policy: POLICY, asOf: iso(Date.now()),
    };
  };

  /** Returns true when the request was handled. `session` = { authed, admin, email }. */
  return async function handle(req, res, { p, url, m, session }) {
    const isAmb = p.startsWith("/api/ambassador");
    const isAdm = p.startsWith("/api/admin/ambassador");
    if (!isAmb && !isAdm) return false;
    if (!session.authed) return json(res, 401, { error: "Not signed in." }), true;

    if (isAmb) {
      const mine = ambassadors.find((a) => a.studentEmail === session.email);
      if (p === "/api/ambassador/me" && m === "GET") {
        return json(res, 200, { ambassador: mine ? profileOf(mine) : null, dashboard: mine?.status === "active" ? dashboardOf(mine) : null }), true;
      }
      if (p === "/api/ambassador/me" && m === "PUT") {
        if (!mine) return json(res, 404, { error: "You have not applied yet." }), true;
        const b = await readBody(req);
        if (typeof b.payoutMpesaNumber === "string" && b.payoutMpesaNumber.trim()) mine.payoutMpesaNumber = b.payoutMpesaNumber.trim();
        if (typeof b.whatsappNumber === "string" && b.whatsappNumber.trim()) mine.whatsAppNumber = b.whatsappNumber.trim();
        return json(res, 200, { ambassador: profileOf(mine) }), true;
      }
      if (p === "/api/ambassador/apply" && m === "POST") {
        const b = await readBody(req);
        const fields = {};
        for (const key of ["campus", "yearOfStudy", "whatsappNumber", "payoutMpesaNumber"]) if (!String(b[key] ?? "").trim()) fields[key] = "This field is required.";
        if (b.termsAccepted !== true) fields.termsAccepted = "Accept the ambassador terms to apply.";
        if (Object.keys(fields).length) return json(res, 400, { error: "Check the highlighted fields.", fields }), true;
        if (mine) return json(res, 409, { error: "You have already applied." }), true;
        const created = {
          id: nextAmbassador++, userId: 100 + nextAmbassador, status: "pending", displayName: session.email.split("@")[0], studentEmail: session.email, whatsAppNumber: String(b.whatsappNumber).trim(),
          campus: String(b.campus).trim(), yearOfStudy: String(b.yearOfStudy).trim(), referralCode: makeCode(new Set(ambassadors.map((a) => a.referralCode))),
          planText: String(b.planText ?? "").trim() || null, payoutMpesaNumber: String(b.payoutMpesaNumber).trim(), termStartsOn: null, termEndsOn: null,
          rejectionReason: "", appliedAt: iso(Date.now()), reviewedAt: null, termsVersion: "1", referredSignups: 0, emailVerified: true,
        };
        ambassadors.push(created);
        return json(res, 201, { ambassador: profileOf(created) }), true;
      }
      return false;
    }

    // ---- admin ----
    if (!session.admin) return json(res, 403, { error: "Forbidden" }), true;
    if (p === "/api/admin/ambassadors" && m === "GET") return json(res, 200, { ambassadors: ambassadors.map(adminView), policy: POLICY }), true;
    if (p === "/api/admin/ambassador-commissions" && m === "GET") {
      const status = url.searchParams.get("status");
      const rows = ledger.filter((row) => !status || row.status === status).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(ledgerRow);
      return json(res, 200, { commissions: rows, policy: POLICY }), true;
    }
    if (p === "/api/admin/ambassadors/fraud" && m === "GET") {
      const suspicious = ledger.filter((row) => row.flags.length && (row.status === "held" || row.status === "payable")).map(ledgerRow);
      return json(res, 200, {
        windowDays: 30,
        referralAttempts: [{ reason: "self_referral", count: 3, lastSeenAt: "2026-11-13T10:00:00Z" }, { reason: "attributed", count: 31, lastSeenAt: "2026-11-15T10:00:00Z" }],
        blockedAttempts: 3, suspicious, unverifiedCommissions: ledger.filter((row) => row.flags.includes("referred_email_unverified")).length,
        exposure: { count: suspicious.length, amount: suspicious.reduce((t, row) => t + row.commissionAmount, 0) }, ledger: ledger.map(ledgerRow),
      }), true;
    }
    let hit;
    if ((hit = /^\/api\/admin\/ambassadors\/(\d+)\/review$/.exec(p)) && m === "POST") {
      const a = ambassadors.find((item) => item.id === Number(hit[1]));
      if (!a) return json(res, 404, { error: "Ambassador not found." }), true;
      const b = await readBody(req);
      if (!["approve", "reject", "suspend", "reactivate"].includes(b.decision)) return json(res, 400, { error: "Unknown decision." }), true;
      if ((b.decision === "reject" || b.decision === "suspend") && String(b.reason ?? "").trim().length < 3) return json(res, 400, { error: "Give a short reason." }), true;
      if (b.decision === "approve" || b.decision === "reactivate") {
        a.status = "active"; a.rejectionReason = "";
        if (!a.termStartsOn) { a.termStartsOn = iso(Date.now()).slice(0, 10); a.termEndsOn = iso(Date.now() + 182 * 864e5).slice(0, 10); }
      } else { a.status = b.decision === "reject" ? "rejected" : "suspended"; a.rejectionReason = String(b.reason).trim(); }
      a.reviewedAt = iso(Date.now());
      return json(res, 200, { ambassador: adminView(a) }), true;
    }
    if ((hit = /^\/api\/admin\/ambassadors\/(\d+)\/payouts$/.exec(p)) && m === "POST") {
      const a = ambassadors.find((item) => item.id === Number(hit[1]));
      if (!a) return json(res, 404, { error: "Ambassador not found." }), true;
      const b = await readBody(req);
      const reference = String(b.reference ?? "").trim();
      if (!reference) return json(res, 400, { error: "Enter the M-Pesa reference.", fields: { reference: "Required." } }), true;
      const payable = rowsOf(a.id).filter((row) => row.status === "payable");
      if (!payable.length) return json(res, 409, { error: "Nothing is payable for this ambassador." }), true;
      const amount = payable.reduce((t, row) => t + row.commissionAmount, 0);
      if (amount < POLICY.payoutMinimum && b.force !== true) return json(res, 409, { error: `Payable KSh ${amount} is below the KSh ${POLICY.payoutMinimum} monthly minimum.` }), true;
      const payout = { id: nextPayout++, ambassadorId: a.id, amount, reference, note: b.note ? String(b.note) : null, status: "paid", commissionCount: payable.length, paidAt: iso(Date.now()) };
      payouts.push(payout);
      payable.forEach((row) => { row.status = "paid"; row.paidAt = payout.paidAt; row.payout = { id: payout.id, reference, paidAt: payout.paidAt }; });
      const { ambassadorId, ...out } = payout;
      return json(res, 201, out), true;
    }
    if ((hit = /^\/api\/admin\/ambassador-commissions\/(\d+)\/reverse$/.exec(p)) && m === "POST") {
      const row = ledger.find((item) => item.id === Number(hit[1]));
      if (!row) return json(res, 404, { error: "Commission not found." }), true;
      const b = await readBody(req);
      const reason = String(b.reason ?? "").trim();
      if (reason.length < 3) return json(res, 400, { error: "Give a reason of at least 3 characters." }), true;
      if (row.status === "reversed") return json(res, 409, { error: "Already reversed." }), true;
      row.status = "reversed"; row.reversalReason = reason; row.reversedAt = iso(Date.now());
      return json(res, 200, { commission: ledgerRow(row) }), true;
    }
    return false;
  };
}
