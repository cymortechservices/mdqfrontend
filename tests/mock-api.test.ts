import assert from "node:assert/strict";
import { test } from "node:test";
import { Readable } from "node:stream";
import { createMockApi } from "../dev/mock-api.mjs";

/**
 * The dev mock (dev/mock-api.mjs) is what `npm run dev:mock` and the browser smoke
 * test use, so the ambassador screens must be exercisable against it too. This
 * drives the handler directly with fake req/res objects.
 */
interface MockResponse {
  status: number;
  data: any;
  headers: Record<string, string>;
}

function createClient() {
  const handle = createMockApi({ generateMs: 1 });
  let cookie = "";

  const call = async (
    method: string,
    path: string,
    body?: Record<string, unknown>,
  ): Promise<MockResponse> => {
    const headers: Record<string, string> = { cookie };
    const payload = body ? JSON.stringify(body) : "";
    if (body) headers["content-type"] = "application/json";
    const req: any = Object.assign(
      Readable.from(payload ? [Buffer.from(payload)] : []),
      { method, url: path, headers },
    );
    let status = 200;
    let out = "";
    let outHeaders: Record<string, string> = {};
    const res: any = {
      writeHead(next: number, nextHeaders?: Record<string, string>) {
        status = next;
        outHeaders = nextHeaders ?? {};
      },
      setHeader(key: string, value: string) {
        outHeaders[key] = value;
      },
      write(chunk: string) {
        out += chunk;
        return true;
      },
      end(chunk?: string) {
        if (chunk) out += chunk;
      },
    };
    await handle(req, res);
    let data: any = null;
    try {
      data = out ? JSON.parse(out) : null;
    } catch {
      data = out;
    }
    return { status, data, headers: outHeaders };
  };

  const signIn = async (email: string) => {
    const login = await call("POST", "/login", { studentEmail: email, password: "Demo#12345a" });
    assert.equal(login.status, 200);
    cookie = String(login.headers["Set-Cookie"]).split(";")[0]!;
  };

  return { call, signIn };
}

test("dev mock: a student can apply, then sees a pending ambassador profile", async () => {
  const client = createClient();
  await client.signIn("demo.student@students.uonbi.ac.ke");

  const empty = await client.call("GET", "/api/ambassador/me");
  assert.equal(empty.status, 200);
  assert.equal(empty.data.ambassador, null);
  assert.equal(empty.data.dashboard, null);

  const invalid = await client.call("POST", "/api/ambassador/apply", { campus: "" });
  assert.equal(invalid.status, 400);
  assert.ok(invalid.data.fields.campus);

  const applied = await client.call("POST", "/api/ambassador/apply", {
    campus: "University of Nairobi",
    yearOfStudy: "3",
    whatsappNumber: "0712345678",
    payoutMpesaNumber: "0712345678",
    planText: "Share the code with my study group.",
    termsAccepted: true,
  });
  assert.equal(applied.status, 201);
  assert.equal(applied.data.ambassador.status, "pending");
  assert.match(applied.data.ambassador.referralCode, /^MDQ[A-Z2-9]{8}$/);
  assert.notEqual(applied.data.ambassador.referralCode, "MDQ4X7K2ABC", "each ambassador gets their own code");
  assert.equal(applied.data.ambassador.referralPath, `/signup?ref=${applied.data.ambassador.referralCode}`);

  const again = await client.call("POST", "/api/ambassador/apply", {
    campus: "University of Nairobi",
    yearOfStudy: "3",
    whatsappNumber: "0712345678",
    payoutMpesaNumber: "0712345678",
    planText: "Share the code with my study group.",
    termsAccepted: true,
  });
  assert.equal(again.status, 409, "a second application is refused");

  const mine = await client.call("GET", "/api/ambassador/me");
  assert.equal(mine.data.ambassador.status, "pending");
  assert.equal(mine.data.dashboard, null, "a pending ambassador has no dashboard yet");

  const saved = await client.call("PUT", "/api/ambassador/me", { payoutMpesaNumber: "0798765432" });
  assert.equal(saved.status, 200);
  assert.equal(saved.data.ambassador.payoutMpesaNumber, "0798765432");

  // The application reaches the admin queue, and approving it unlocks the dashboard.
  await client.signIn("admin@mdq.test");
  const queue = await client.call("GET", "/api/admin/ambassadors");
  const pendingRow = queue.data.ambassadors.find(
    (row: any) => row.studentEmail === "demo.student@students.uonbi.ac.ke",
  );
  assert.ok(pendingRow, "the new application is visible to admins");
  assert.equal(pendingRow.status, "pending");

  const approved = await client.call("POST", `/api/admin/ambassadors/${pendingRow.id}/review`, {
    decision: "approve",
  });
  assert.equal(approved.status, 200);

  await client.signIn("demo.student@students.uonbi.ac.ke");
  const activated = await client.call("GET", "/api/ambassador/me");
  assert.equal(activated.data.ambassador.status, "active");
  assert.ok(activated.data.dashboard, "an active ambassador gets a dashboard");
});

test("dev mock: admin can read the ledger, review applications and record payouts", async () => {
  const client = createClient();
  await client.signIn("admin@mdq.test");

  const programme = await client.call("GET", "/api/admin/ambassadors");
  assert.equal(programme.status, 200);
  assert.equal(programme.data.policy.holdDays, 7);
  assert.equal(programme.data.ambassadors.length, 2);

  const ledger = await client.call("GET", "/api/admin/ambassador-commissions");
  assert.equal(ledger.status, 200);
  const payable = ledger.data.commissions.filter((row: any) => row.status === "payable");
  assert.equal(payable.length, 1);

  const filtered = await client.call("GET", "/api/admin/ambassador-commissions?status=held");
  assert.equal(filtered.data.commissions.every((row: any) => row.status === "held"), true);

  const fraud = await client.call("GET", "/api/admin/ambassadors/fraud");
  assert.equal(fraud.status, 200);
  assert.equal(fraud.data.exposure.count, fraud.data.suspicious.length);
  assert.ok(fraud.data.exposure.count >= 1, "the seeded self-paid commission is flagged");

  const review = await client.call("POST", "/api/admin/ambassadors/2/review", { decision: "approve" });
  assert.equal(review.status, 200);
  assert.equal(review.data.ambassador.status, "active");
  assert.ok(review.data.ambassador.termEndsOn);

  const badDecision = await client.call("POST", "/api/admin/ambassadors/2/review", { decision: "promote" });
  assert.equal(badDecision.status, 400);

  const noReference = await client.call("POST", "/api/admin/ambassadors/1/payouts", { reference: "" });
  assert.equal(noReference.status, 400);

  const belowMinimum = await client.call("POST", "/api/admin/ambassadors/1/payouts", {
    reference: "QK99TEST01",
    note: "November payout",
  });
  assert.equal(belowMinimum.status, 409, "KSh 5 payable is under the KSh 200 minimum");

  const payout = await client.call("POST", "/api/admin/ambassadors/1/payouts", {
    reference: "QK99TEST01",
    note: "November payout",
    force: true,
  });
  assert.equal(payout.status, 201);
  assert.equal(payout.data.commissionCount, payable.length);
  assert.equal(
    payout.data.amount,
    payable.reduce((sum: number, row: any) => sum + row.commissionAmount, 0),
  );

  const nothingLeft = await client.call("POST", "/api/admin/ambassadors/1/payouts", { reference: "QK99TEST02" });
  assert.equal(nothingLeft.status, 409);

  const afterPayout = await client.call("GET", "/api/admin/ambassador-commissions");
  assert.equal(afterPayout.data.commissions.some((row: any) => row.status === "payable"), false);
  assert.equal(
    afterPayout.data.commissions.filter((row: any) => row.payout?.reference === "QK99TEST01").length,
    payable.length,
  );

  const reversed = await client.call("POST", "/api/admin/ambassador-commissions/4/reverse", {
    reason: "Duplicate payment",
  });
  assert.equal(reversed.status, 200);
  assert.equal(reversed.data.commission.status, "reversed");
  assert.equal(reversed.data.commission.reversalReason, "Duplicate payment");

  const shortReason = await client.call("POST", "/api/admin/ambassador-commissions/2/reverse", { reason: "x" });
  assert.equal(shortReason.status, 400);
});

test("dev mock: the ambassador dashboard is aggregate-only", async () => {
  const client = createClient();
  await client.signIn("admin@mdq.test");
  const programme = await client.call("GET", "/api/admin/ambassadors");
  const active = programme.data.ambassadors.find((item: any) => item.status === "active");
  assert.ok(active);

  await client.signIn(active.studentEmail);
  const mine = await client.call("GET", "/api/ambassador/me");
  assert.equal(mine.status, 200);
  assert.equal(mine.data.ambassador.status, "active");
  const dashboard = mine.data.dashboard;
  assert.equal(dashboard.policy.currency, "KSh");
  assert.equal(dashboard.counts.signups, active.referredSignups);
  assert.equal(typeof dashboard.commissions.payable, "number");
  assert.equal(Array.isArray(dashboard.monthly), true);
  assert.equal(Array.isArray(dashboard.payouts), true);
  // No referred-student identity may reach the student view.
  const payload = JSON.stringify(dashboard);
  assert.doesNotMatch(payload, /referred/i);
  assert.doesNotMatch(payload, /@students\./i);
  assert.equal("commissions" in mine.data && Array.isArray(mine.data.commissions), false);
});
