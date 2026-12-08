import { useMemo, useState, type FormEvent } from "react";
import { Alert, Badge, EmptyState, Skeleton } from "../../components/ui/Feedback";
import { Button } from "../../components/ui/Button";
import { Dialog } from "../../components/ui/Dialog";
import { Icon } from "../../components/ui/Icon";
import { TextField } from "../../components/ui/Field";
import { request, errorMessage } from "../../lib/api";
import { formatDate, formatDateTime, formatKsh } from "../../lib/format";
import { usePageMeta } from "../../lib/meta";
import { useAsync } from "../../hooks/useAsync";
import type {
  AdminAmbassador,
  AdminAmbassadorsResponse,
  AmbassadorFraudResponse,
  CommissionLedgerResponse,
  CommissionLedgerRow,
  CommissionPolicy,
  CommissionStatus,
} from "../../types/api";

type Tab = "applications" | "ledger" | "fraud";

interface Loaded {
  ambassadors: AdminAmbassador[];
  policy: CommissionPolicy | null;
  ledger: CommissionLedgerRow[];
  fraud: AmbassadorFraudResponse | null;
}

const STATUS_TONE: Record<string, "success" | "warning" | "danger" | "neutral"> = {
  active: "success",
  pending: "warning",
  suspended: "danger",
  rejected: "danger",
  ended: "neutral",
};

const COMMISSION_TONE: Record<CommissionStatus, "success" | "warning" | "danger" | "neutral"> = {
  held: "warning",
  payable: "success",
  paid: "neutral",
  reversed: "danger",
};

const FLAG_LABELS: Record<string, string> = {
  payer_phone_matches_ambassador: "Payer used the ambassador's own number",
  referred_phone_matches_ambassador: "Student shares the ambassador's number",
  referred_email_matches_ambassador: "Student shares the ambassador's email",
  referred_email_unverified: "Student email is not verified",
  commission_reversed: "Commission already reversed",
};

function flagLabel(flag: string): string {
  return FLAG_LABELS[flag] ?? flag.replace(/_/g, " ");
}

export default function AmbassadorAdminPage() {
  usePageMeta({ title: "Ambassadors | MDQ admin", path: "/admin/ambassadors" });
  const [tab, setTab] = useState<Tab>("applications");
  const [status, setStatus] = useState<"" | CommissionStatus>("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [payoutTarget, setPayoutTarget] = useState<AdminAmbassador | null>(null);
  const [reviewTarget, setReviewTarget] = useState<{ ambassador: AdminAmbassador; decision: "reject" | "suspend" } | null>(null);
  const [reverseTarget, setReverseTarget] = useState<CommissionLedgerRow | null>(null);
  const [busy, setBusy] = useState(false);

  const state = useAsync<Loaded>(async (signal) => {
    const [programme, ledger, fraud] = await Promise.all([
      request<AdminAmbassadorsResponse & { error?: string }>("/api/admin/ambassadors", { signal }),
      request<CommissionLedgerResponse & { error?: string }>("/api/admin/ambassador-commissions", { signal }),
      request<AmbassadorFraudResponse & { error?: string }>("/api/admin/ambassadors/fraud", { signal }),
    ]);
    const failure = [programme, ledger, fraud].find((result) => !result.ok);
    if (failure) throw new Error(failure.data.error || "Could not load the ambassador programme.");
    return {
      ambassadors: Array.isArray(programme.data.ambassadors) ? programme.data.ambassadors : [],
      policy: programme.data.policy ?? null,
      ledger: Array.isArray(ledger.data.commissions) ? ledger.data.commissions : [],
      fraud: fraud.data ?? null,
    };
  });

  const ambassadors = state.data?.ambassadors ?? [];
  const ledger = state.data?.ledger ?? [];
  const policy = state.data?.policy ?? null;

  const pending = useMemo(() => ambassadors.filter((item) => item.status === "pending"), [ambassadors]);
  const payableTotal = useMemo(
    () => ambassadors.reduce((sum, item) => sum + (Number(item.payableAmount) || 0), 0),
    [ambassadors],
  );
  const filteredLedger = useMemo(
    () => (status ? ledger.filter((row) => row.status === status) : ledger),
    [ledger, status],
  );

  /** One place for the POST plumbing so each action stays short. */
  const send = async (path: string, json: Record<string, unknown>, success: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await request<{ error?: string }>(path, { method: "POST", json });
      if (!result.ok) throw new Error(result.data.error || "The server rejected the request.");
      setFeedback({ tone: "success", text: success });
      state.reload();
      return true;
    } catch (cause) {
      setFeedback({ tone: "error", text: errorMessage(cause, "That action could not be completed.") });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const review = (
    ambassador: AdminAmbassador,
    decision: "approve" | "reject" | "suspend" | "reactivate",
    reason?: string,
  ) =>
    send(
      `/api/admin/ambassadors/${ambassador.id}/review`,
      { decision, reason },
      `${ambassador.studentEmail} is now ${
        decision === "approve" || decision === "reactivate" ? "active" : decision
      }.`,
    );


  return (
    <div className="admin ambassador-admin">
      <div className="page-head">
        <div>
          <p className="eyebrow">Administration</p>
          <h1 className="h1">Ambassador programme</h1>
          <p className="muted">
            Approve campuses, keep the commission ledger honest and record the M-Pesa payouts you have sent.
          </p>
        </div>
      </div>

      {state.loading ? (
        <div aria-busy="true" aria-label="Loading the ambassador programme">
          <Skeleton className="skeleton--block" style={{ height: 96 }} />
          <Skeleton className="skeleton--block" style={{ height: 320, marginTop: 16 }} />
        </div>
      ) : state.error ? (
        <Alert
          tone="error"
          title="Programme unavailable"
          action={
            <Button size="sm" variant="secondary" onClick={state.reload}>
              Try again
            </Button>
          }
        >
          {state.error}
        </Alert>
      ) : (
        <>
          <ul className="admin__stats" aria-label="Ambassador summary">
            <li className="card stat">
              <span className="stat__icon"><Icon name="users" size={18} /></span>
              <strong>{ambassadors.filter((item) => item.status === "active").length}</strong>
              <span className="muted">Active ambassadors</span>
            </li>
            <li className="card stat">
              <span className="stat__icon"><Icon name="clock" size={18} /></span>
              <strong>{pending.length}</strong>
              <span className="muted">Awaiting review</span>
            </li>
            <li className="card stat">
              <span className="stat__icon"><Icon name="target" size={18} /></span>
              <strong>{ambassadors.reduce((sum, item) => sum + (Number(item.referredSignups) || 0), 0)}</strong>
              <span className="muted">Referred signups</span>
            </li>
            <li className="card stat">
              <span className="stat__icon"><Icon name="share" size={18} /></span>
              <strong>{formatKsh(payableTotal)}</strong>
              <span className="muted">Payable right now</span>
            </li>
            <li className="card stat">
              <span className="stat__icon"><Icon name="alertTriangle" size={18} /></span>
              <strong>{state.data?.fraud?.exposure.count ?? 0}</strong>
              <span className="muted">Flagged commissions</span>
            </li>
          </ul>

          {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}

          <div className="seg admin__tabs" role="tablist" aria-label="Ambassador views">
            {(
              [
                ["applications", `Applications (${pending.length})`],
                ["ledger", `Commission ledger (${ledger.length})`],
                ["fraud", "Fraud & reconciliation"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`seg__btn ${tab === id ? "is-active" : ""}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === "applications" ? (
            <ApplicationsTab
              ambassadors={ambassadors}
              policy={policy}
              busy={busy}
              onReview={review}
              onReject={(ambassador) => setReviewTarget({ ambassador, decision: "reject" })}
              onSuspend={(ambassador) => setReviewTarget({ ambassador, decision: "suspend" })}
              onPayout={setPayoutTarget}
            />
          ) : tab === "ledger" ? (
            <LedgerTab
              rows={filteredLedger}
              total={ledger.length}
              status={status}
              onStatus={setStatus}
              onReverse={setReverseTarget}
              busy={busy}
            />
          ) : (
            <FraudTab fraud={state.data?.fraud ?? null} onReverse={setReverseTarget} busy={busy} />
          )}
        </>
      )}

      <PayoutDialog
        ambassador={payoutTarget}
        policy={policy}
        busy={busy}
        onClose={() => setPayoutTarget(null)}
        onSubmit={async (values) => {
          if (!payoutTarget) return;
          const ok = await send(
            `/api/admin/ambassadors/${payoutTarget.id}/payouts`,
            values,
            `Payout recorded for ${payoutTarget.studentEmail}.`,
          );
          if (ok) setPayoutTarget(null);
        }}
      />

      <ReviewDialog
        target={reviewTarget}
        busy={busy}
        onClose={() => setReviewTarget(null)}
        onSubmit={async (reason) => {
          if (!reviewTarget) return;
          const ok = await review(reviewTarget.ambassador, reviewTarget.decision, reason);
          if (ok) setReviewTarget(null);
        }}
      />

      <ReverseDialog
        row={reverseTarget}
        busy={busy}
        onClose={() => setReverseTarget(null)}
        onSubmit={async (reason) => {
          if (!reverseTarget) return;
          const ok = await send(
            `/api/admin/ambassador-commissions/${reverseTarget.id}/reverse`,
            { reason },
            `Commission #${reverseTarget.id} reversed.`,
          );
          if (ok) setReverseTarget(null);
        }}
      />
    </div>
  );
}


interface ApplicationsProps {
  ambassadors: AdminAmbassador[];
  policy: CommissionPolicy | null;
  busy: boolean;
  onReview: (ambassador: AdminAmbassador, decision: "approve" | "reactivate") => void;
  onReject: (ambassador: AdminAmbassador) => void;
  onSuspend: (ambassador: AdminAmbassador) => void;
  onPayout: (ambassador: AdminAmbassador) => void;
}

const STATUS_ORDER: Record<string, number> = { pending: 0, active: 1, suspended: 2, rejected: 3, ended: 4 };

function SearchBox({ value, onChange, label }: { value: string; onChange: (value: string) => void; label: string }) {
  return (
    <label className="adm-search">
      <Icon name="search" size={16} />
      <input type="search" value={value} placeholder={label} aria-label={label} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function ApplicationsTab({ ambassadors: all, policy, busy, onReview, onReject, onSuspend, onPayout }: ApplicationsProps) {
  const [query, setQuery] = useState("");
  const [only, setOnly] = useState<"all" | AdminAmbassador["status"]>("all");
  const ambassadors = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return all
      .filter((item) => only === "all" || item.status === only)
      .filter((item) =>
        !needle ||
        [item.displayName, item.studentEmail, item.campus, item.referralCode, item.payoutMpesaNumber]
          .some((field) => String(field ?? "").toLowerCase().includes(needle)),
      )
      .sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9));
  }, [all, query, only]);
  if (!all.length) {
    return (
      <EmptyState icon="users" title="No ambassador applications yet">
        Applications appear here as soon as a student submits the form on the ambassador page.
      </EmptyState>
    );
  }

  return (
    <>
      {policy ? (
        <p className="muted">
          Rates: {formatKsh(policy.cat)} per CAT, {formatKsh(policy.exam)} per exam · {policy.holdDays}-day hold ·
          {" "}
          {formatKsh(policy.payoutMinimum)} monthly minimum · payouts on day {policy.payoutDayOfMonth}.
        </p>
      ) : null}

      <div className="adm-toolbar">
        <SearchBox value={query} onChange={setQuery} label="Search name, email, campus or code" />
        <div className="seg" role="group" aria-label="Filter by status">
          {(["all", "pending", "active", "suspended", "rejected"] as const).map((id) => (
            <button key={id} type="button" className={`seg__btn ${only === id ? "is-active" : ""}`} aria-pressed={only === id} onClick={() => setOnly(id)}>
              {id === "all" ? "All" : id[0].toUpperCase() + id.slice(1)}
            </button>
          ))}
        </div>
      </div>
      <p className="muted" role="status" aria-live="polite">{ambassadors.length} of {all.length} ambassadors shown.</p>

      {ambassadors.length ? (
      <div className="table-wrap table-wrap--fit" role="region" aria-label="Ambassador applications">
        <table className="table table--wide ambassador-admin__table">
          <thead>
            <tr>
              <th scope="col">Ambassador</th>
              <th scope="col">Status</th>
              <th scope="col">Referrals</th>
              <th scope="col">Held</th>
              <th scope="col">Payable</th>
              <th scope="col">Paid</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {ambassadors.map((ambassador) => (
              <tr key={ambassador.id}>
                <th scope="row" data-label="Ambassador">
                  <span className="ambassador-admin__who">
                    <strong>{ambassador.displayName || ambassador.studentEmail}</strong>
                    <span className="muted">{ambassador.studentEmail}</span>
                    <span className="muted">
                      {ambassador.campus || "Campus not set"}
                      {ambassador.yearOfStudy ? ` · ${ambassador.yearOfStudy}` : ""}
                    </span>
                    <span className="muted">Code {ambassador.referralCode}</span>
                    {ambassador.status === "pending" && ambassador.planText ? (
                      <span className="ambassador-admin__plan">{ambassador.planText}</span>
                    ) : null}
                    {ambassador.rejectionReason ? (
                      <span className="muted">Reason: {ambassador.rejectionReason}</span>
                    ) : null}
                  </span>
                </th>
                <td data-label="Status">
                  <Badge tone={STATUS_TONE[ambassador.status] ?? "neutral"}>{ambassador.status}</Badge>
                  <span className="muted ambassador-admin__meta">
                    Applied {formatDate(ambassador.appliedAt, "—")}
                  </span>
                  {ambassador.termEndsOn ? (
                    <span className="muted ambassador-admin__meta">Ends {formatDate(ambassador.termEndsOn)}</span>
                  ) : null}
                </td>
                <td data-label="Referrals">
                  <strong>{ambassador.referredSignups}</strong>
                  <span className="muted ambassador-admin__meta">{ambassador.commissionCount} commissions</span>
                </td>
                <td data-label="Held">{formatKsh(ambassador.heldAmount)}</td>
                <td data-label="Payable">
                  <strong>{formatKsh(ambassador.payableAmount)}</strong>
                  <span className="muted ambassador-admin__meta">{ambassador.payoutMpesaNumber || "No M-Pesa"}</span>
                </td>
                <td data-label="Paid">{formatKsh(ambassador.paidAmount)}</td>
                <td data-label="Actions">
                  <div className="ambassador-admin__actions">
                    {ambassador.status === "pending" ? (
                      <>
                        <Button size="sm" disabled={busy} onClick={() => onReview(ambassador, "approve")}>
                          Approve
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onReject(ambassador)}>
                          Reject
                        </Button>
                      </>
                    ) : null}
                    {ambassador.status === "active" ? (
                      <>
                        <Button
                          size="sm"
                          disabled={busy || ambassador.payableAmount <= 0}
                          onClick={() => onPayout(ambassador)}
                        >
                          Record payout
                        </Button>
                        <Button size="sm" variant="ghost" disabled={busy} onClick={() => onSuspend(ambassador)}>
                          Suspend
                        </Button>
                      </>
                    ) : null}
                    {ambassador.status === "suspended" || ambassador.status === "ended" ? (
                      <Button size="sm" disabled={busy} onClick={() => onReview(ambassador, "reactivate")}>
                        Reactivate
                      </Button>
                    ) : null}
                    {ambassador.status === "rejected" ? (
                      <Button size="sm" disabled={busy} onClick={() => onReview(ambassador, "approve")}>
                        Approve
                      </Button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      ) : (
        <EmptyState icon="search" title="No ambassadors match">Try a different search or status filter.</EmptyState>
      )}
    </>
  );
}


interface LedgerProps {
  rows: CommissionLedgerRow[];
  total: number;
  status: "" | CommissionStatus;
  onStatus: (status: "" | CommissionStatus) => void;
  onReverse: (row: CommissionLedgerRow) => void;
  busy: boolean;
}

function LedgerTab({ rows: allRows, total, status, onStatus, onReverse, busy }: LedgerProps) {
  const [query, setQuery] = useState("");
  const rows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return allRows;
    return allRows.filter((row) =>
      [row.ambassador.name, row.ambassador.email, row.referred.name, row.referred.email, row.receiptNumber, row.payerPhone, String(row.id)]
        .some((field) => String(field ?? "").toLowerCase().includes(needle)),
    );
  }, [allRows, query]);
  return (
    <>
      <div className="adm-toolbar">
      <SearchBox value={query} onChange={setQuery} label="Search ambassador, student, receipt or #id" />
      <div className="seg" role="group" aria-label="Filter by commission status">
        {(
          [
            ["", "All"],
            ["held", "On hold"],
            ["payable", "Payable"],
            ["paid", "Paid"],
            ["reversed", "Reversed"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id || "all"}
            type="button"
            className={`seg__btn ${status === id ? "is-active" : ""}`}
            aria-pressed={status === id}
            onClick={() => onStatus(id)}
          >
            {label}
          </button>
        ))}
      </div>
      </div>

      <p className="muted" role="status" aria-live="polite">
        {status || query ? `${rows.length} of ${total} commissions shown.` : `${total} commissions shown.`}
      </p>

      {rows.length ? (
        <div className="table-wrap table-wrap--fit" role="region" aria-label="Commission ledger">
          <table className="table table--wide ambassador-admin__table">
            <thead>
              <tr>
                <th scope="col">Created</th>
                <th scope="col">Ambassador</th>
                <th scope="col">Referred student</th>
                <th scope="col">Payment</th>
                <th scope="col">Commission</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id}>
                  <th scope="row" data-label="Created">
                    {formatDate(row.createdAt, "—")}
                    <span className="muted ambassador-admin__meta">#{row.id}</span>
                  </th>
                  <td data-label="Ambassador">
                    <strong>{row.ambassador.name || row.ambassador.email}</strong>
                    <span className="muted ambassador-admin__meta">{row.ambassador.email}</span>
                    <span className="muted ambassador-admin__meta">{row.ambassador.campus || "Campus not set"}</span>
                  </td>
                  <td data-label="Referred student">
                    <strong>{row.referred.name || row.referred.email}</strong>
                    <span className="muted ambassador-admin__meta">{row.referred.email}</span>
                    <span className="muted ambassador-admin__meta">
                      {row.referred.verified ? "Verified" : "Not verified"} · joined{" "}
                      {formatDate(row.referred.joinedAt, "—")}
                    </span>
                  </td>
                  <td data-label="Payment">
                    {String(row.testType).toUpperCase()} · {formatKsh(row.paymentAmount)}
                    <span className="muted ambassador-admin__meta">{row.receiptNumber || "No receipt"}</span>
                    {row.payerPhone ? (
                      <span className="muted ambassador-admin__meta">Paid from {row.payerPhone}</span>
                    ) : null}
                  </td>
                  <td data-label="Commission">
                    <strong>{formatKsh(row.commissionAmount)}</strong>
                    {row.payout ? (
                      <span className="muted ambassador-admin__meta">Payout {row.payout.reference}</span>
                    ) : null}
                  </td>
                  <td data-label="Status">
                    <Badge tone={COMMISSION_TONE[row.status] ?? "neutral"}>{row.status}</Badge>
                    <span className="muted ambassador-admin__meta">
                      {row.status === "held" ? `Releases ${formatDate(row.holdUntil, "—")}` : null}
                      {row.status === "paid" ? `Paid ${formatDate(row.paidAt, "—")}` : null}
                      {row.status === "reversed" ? `Reversed ${formatDate(row.reversedAt, "—")}` : null}
                    </span>
                    {row.reversalReason ? (
                      <span className="muted ambassador-admin__meta">{row.reversalReason}</span>
                    ) : null}
                    {row.flags.length ? (
                      <span className="ambassador-admin__flags">
                        {row.flags.map((flag) => (
                          <Badge key={flag} tone="warning" icon="alertTriangle">
                            {flagLabel(flag)}
                          </Badge>
                        ))}
                      </span>
                    ) : null}
                  </td>
                  <td data-label="Actions">
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || row.status === "reversed"}
                      onClick={() => onReverse(row)}
                    >
                      Reverse
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState icon="fileText" title="Nothing in this view">
          Commissions appear here the moment a referred student pays for a CAT or an exam.
        </EmptyState>
      )}
    </>
  );
}


function FraudTab({
  fraud,
  onReverse,
  busy,
}: {
  fraud: AmbassadorFraudResponse | null;
  onReverse: (row: CommissionLedgerRow) => void;
  busy: boolean;
}) {
  if (!fraud) {
    return (
      <EmptyState icon="shieldCheck" title="Nothing reported">
        Fraud signals appear here when a referral attempt is blocked or a commission looks self-paid.
      </EmptyState>
    );
  }

  return (
    <>
      <ul className="admin__stats ambassador-admin__fraud-stats" aria-label="Fraud summary">
        <li className="card stat">
          <span className="stat__icon"><Icon name="flag" size={18} /></span>
          <strong>{fraud.exposure.count}</strong>
          <span className="muted">Suspicious commissions</span>
        </li>
        <li className="card stat">
          <span className="stat__icon"><Icon name="alertTriangle" size={18} /></span>
          <strong>{formatKsh(fraud.exposure.amount)}</strong>
          <span className="muted">Commission at risk</span>
        </li>
        <li className="card stat">
          <span className="stat__icon"><Icon name="xCircle" size={18} /></span>
          <strong>{fraud.blockedAttempts}</strong>
          <span className="muted">Blocked referral attempts</span>
        </li>
        <li className="card stat">
          <span className="stat__icon"><Icon name="clock" size={18} /></span>
          <strong>{fraud.unverifiedCommissions}</strong>
          <span className="muted">Unverified referred accounts</span>
        </li>
      </ul>

      <div className="card card--pad">
        <h2 className="h3">Blocked referral attempts</h2>
        <p className="muted">Signup attempts refused in the last {fraud.windowDays} days.</p>
        {fraud.referralAttempts.length ? (
          <ul className="ambassador-admin__attempts">
            {fraud.referralAttempts.map((attempt) => (
              <li key={attempt.reason}>
                <Badge tone={attempt.reason === "attributed" ? "success" : "warning"}>
                  {attempt.reason.replace(/_/g, " ")}
                </Badge>
                <strong>{attempt.count}</strong>
                <span className="muted">last seen {formatDateTime(attempt.lastSeenAt, "—")}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No referral attempts were refused in this window.</p>
        )}
      </div>

      <div className="card card--pad">
        <h2 className="h3">Commissions worth checking</h2>
        {fraud.suspicious.length ? (
          <div className="table-wrap table-wrap--fit" role="region" aria-label="Suspicious commissions">
            <table className="table table--wide ambassador-admin__table">
              <thead>
                <tr>
                  <th scope="col">Ambassador</th>
                  <th scope="col">Referred student</th>
                  <th scope="col">Commission</th>
                  <th scope="col">Flags</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {fraud.suspicious.map((row) => (
                  <tr key={row.id}>
                    <th scope="row" data-label="Ambassador">
                      {row.ambassador.name || row.ambassador.email}
                      <span className="muted ambassador-admin__meta">{row.ambassador.payoutMpesaNumber}</span>
                    </th>
                    <td data-label="Referred student">
                      {row.referred.name || row.referred.email}
                      <span className="muted ambassador-admin__meta">{row.referred.phone || "No number"}</span>
                    </td>
                    <td data-label="Commission">
                      <strong>{formatKsh(row.commissionAmount)}</strong>
                      <span className="muted ambassador-admin__meta">{row.status}</span>
                    </td>
                    <td data-label="Flags">
                      <span className="ambassador-admin__flags">
                        {row.flags.map((flag) => (
                          <Badge key={flag} tone="warning" icon="alertTriangle">
                            {flagLabel(flag)}
                          </Badge>
                        ))}
                      </span>
                    </td>
                    <td data-label="Actions">
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={busy || row.status === "reversed"}
                        onClick={() => onReverse(row)}
                      >
                        Reverse
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No commission currently matches a fraud rule. Unverified accounts are listed above.</p>
        )}
      </div>
    </>
  );
}


function PayoutDialog({
  ambassador,
  policy,
  busy,
  onClose,
  onSubmit,
}: {
  ambassador: AdminAmbassador | null;
  policy: CommissionPolicy | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (values: Record<string, unknown>) => void | Promise<void>;
}) {
  const [reference, setReference] = useState("");
  const [note, setNote] = useState("");
  const [force, setForce] = useState(false);

  const amount = ambassador?.payableAmount ?? 0;
  const minimum = policy?.payoutMinimum ?? 0;
  const belowMinimum = amount > 0 && amount < minimum;

  const close = () => {
    setReference("");
    setNote("");
    setForce(false);
    onClose();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await onSubmit({ reference, note, force });
  };

  return (
    <Dialog
      open={Boolean(ambassador)}
      onClose={close}
      title="Record an M-Pesa payout"
      description={ambassador ? `${ambassador.displayName || ambassador.studentEmail} · ${ambassador.payoutMpesaNumber || "no M-Pesa number on file"}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button type="submit" form="payout-form" loading={busy}>
            Mark as paid
          </Button>
        </>
      }
    >
      <form id="payout-form" className="form" onSubmit={submit} noValidate>
        <p className="muted">
          This pays <strong>{formatKsh(amount)}</strong> across {ambassador?.commissionCount ?? 0} commission rows and
          freezes them as paid. It does not send money — pay via M-Pesa first, then record the reference here.
        </p>
        {belowMinimum ? (
          <Alert tone="warning" title="Below the payout minimum">
            The payable balance is under {formatKsh(minimum)}. Leave it to carry over, or tick the override below if
            you have agreed to an early payout.
          </Alert>
        ) : null}
        <TextField
          label="M-Pesa reference"
          required
          value={reference}
          onChange={(event) => setReference(event.target.value.toUpperCase())}
          hint="The confirmation code from your M-Pesa message (6–20 letters or digits)."
          autoComplete="off"
          spellCheck={false}
        />
        <TextField
          label="Note"
          optional
          value={note}
          onChange={(event) => setNote(event.target.value)}
          hint="Kept in the payout history for reconciliation."
          autoComplete="off"
        />
        {belowMinimum ? (
          <label className="ambassador__terms">
            <input type="checkbox" checked={force} onChange={(event) => setForce(event.target.checked)} />
            <span>Pay early even though the balance is below the minimum.</span>
          </label>
        ) : null}
      </form>
    </Dialog>
  );
}

function ReviewDialog({
  target,
  busy,
  onClose,
  onSubmit,
}: {
  target: { ambassador: AdminAmbassador; decision: "reject" | "suspend" } | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog
      open={Boolean(target)}
      onClose={close}
      size="sm"
      title={target?.decision === "reject" ? "Reject application" : "Suspend ambassador"}
      description={target ? target.ambassador.studentEmail : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button
            variant="danger"
            loading={busy}
            onClick={() => onSubmit(reason.trim())}
          >
            {target?.decision === "reject" ? "Reject application" : "Suspend"}
          </Button>
        </>
      }
    >
      <TextField
        label="Reason"
        optional
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        hint="The ambassador sees this message, so keep it factual."
      />
    </Dialog>
  );
}

function ReverseDialog({
  row,
  busy,
  onClose,
  onSubmit,
}: {
  row: CommissionLedgerRow | null;
  busy: boolean;
  onClose: () => void;
  onSubmit: (reason: string) => void | Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const close = () => {
    setReason("");
    onClose();
  };
  return (
    <Dialog
      open={Boolean(row)}
      onClose={close}
      size="sm"
      title="Reverse a commission"
      description={row ? `${formatKsh(row.commissionAmount)} · ${row.ambassador.email} · #${row.id}` : undefined}
      footer={
        <>
          <Button variant="ghost" onClick={close} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" loading={busy} disabled={reason.trim().length < 3} onClick={() => onSubmit(reason.trim())}>
            Reverse commission
          </Button>
        </>
      }
    >
      {row?.status === "paid" ? (
        <Alert tone="warning" title="Already paid out">
          This commission is linked to a recorded payout. Reversing it keeps the audit trail but does not take the
          money back — recover it from the next payout instead.
        </Alert>
      ) : null}
      <TextField
        label="Reason"
        required
        value={reason}
        onChange={(event) => setReason(event.target.value)}
        hint="At least three characters. Shown in the ledger and the dashboard totals."
      />
    </Dialog>
  );
}

