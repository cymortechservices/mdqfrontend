import { useEffect, useState, type FormEvent } from "react";
import { Alert, Badge, EmptyState, Skeleton } from "../../components/ui/Feedback";
import { Button } from "../../components/ui/Button";
import { TextField, TextareaField } from "../../components/ui/Field";
import { Icon } from "../../components/ui/Icon";
import { request, errorMessage } from "../../lib/api";
import { formatDate, formatKsh } from "../../lib/format";
import { usePageMeta } from "../../lib/meta";
import { useAsync } from "../../hooks/useAsync";
import type {
  AmbassadorApplicationInput,
  AmbassadorDashboard,
  AmbassadorProfile,
  AmbassadorResponse,
} from "../../types/api";

const EMPTY_FORM: AmbassadorApplicationInput = {
  campus: "",
  yearOfStudy: "",
  whatsappNumber: "",
  payoutMpesaNumber: "",
  planText: "",
  termsAccepted: false,
};

const STATUS_TONE = {
  pending: "warning",
  active: "success",
  suspended: "danger",
  rejected: "danger",
  ended: "neutral",
} as const;

function referralUrl(profile: AmbassadorProfile): string {
  const path = profile.referralPath || (profile.referralCode ? `/signup?ref=${profile.referralCode}` : "");
  if (!path) return "";
  if (typeof window === "undefined") return path;
  return `${window.location.origin}${path}`;
}

/** Copy to clipboard with a textarea fallback for browsers without the async API. */
async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // fall through to the legacy path
  }
  try {
    const area = document.createElement("textarea");
    area.value = value;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

export default function AmbassadorPage() {
  usePageMeta({ title: "Ambassador programme | MDQ", path: "/ambassador" });
  const state = useAsync<AmbassadorResponse>(async (signal) => {
    const result = await request<AmbassadorResponse & { error?: string }>("/api/ambassador/me", { signal });
    if (!result.ok) throw new Error(result.data.error || "Could not load your ambassador page.");
    return { ambassador: result.data.ambassador ?? null, dashboard: result.data.dashboard ?? null };
  });

  const profile = state.data?.ambassador ?? null;
  const dashboard = state.data?.dashboard ?? null;

  return (
    <div className="ambassador amb">
      <header className="amb-hero">
        <div className="amb-hero__copy">
          <p className="eyebrow">Ambassador programme</p>
          <h1 className="h1">
            Earn while you help <span className="amb-grad">classmates pass</span>
          </h1>
          <p className="muted">
            Share your referral link. When a classmate you referred pays for a CAT or a full exam, you earn a
            commission. Commissions become payable after a short hold and are paid out by M-Pesa once a month.
          </p>
        </div>
        <div className="amb-hero__art" aria-hidden="true">
          <span className="amb-orb amb-orb--1" />
          <span className="amb-orb amb-orb--2" />
          <span className="amb-coin amb-coin--1">KSh</span>
          <span className="amb-coin amb-coin--2">5</span>
          <span className="amb-coin amb-coin--3">20</span>
          <span className="amb-core"><Icon name="heartPulse" size={44} /></span>
        </div>
      </header>

      {state.loading ? (
        <div aria-busy="true" aria-label="Loading your ambassador page">
          <Skeleton className="skeleton--block" style={{ height: 96 }} />
          <Skeleton className="skeleton--block" style={{ height: 280, marginTop: 16 }} />
        </div>
      ) : state.error ? (
        <Alert
          tone="error"
          title="Ambassador page unavailable"
          action={
            <Button size="sm" variant="secondary" onClick={state.reload}>
              Try again
            </Button>
          }
        >
          {state.error}
        </Alert>
      ) : profile && profile.status === "active" && dashboard ? (
        <ActiveAmbassador profile={profile} dashboard={dashboard} onSaved={state.reload} />
      ) : profile ? (
        <PendingAmbassador profile={profile} onSaved={state.reload} />
      ) : (
        <ApplicationForm onApplied={state.reload} />
      )}
    </div>
  );
}

function ApplicationForm({ onApplied }: { onApplied: () => void }) {
  const [form, setForm] = useState<AmbassadorApplicationInput>(EMPTY_FORM);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = (key: keyof AmbassadorApplicationInput, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setFields({});
    try {
      const result = await request<{ error?: string; fields?: Record<string, string> }>("/api/ambassador/apply", {
        method: "POST",
        json: form,
      });
      if (!result.ok) {
        setFields(result.data.fields ?? {});
        setError(result.data.error || "Could not submit your application.");
        return;
      }
      onApplied();
    } catch (cause) {
      setError(errorMessage(cause, "Could not submit your application. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <ol className="amb-steps" aria-label="How it works">
        {["Apply", "Get approved", "Share your link", "Get paid by M-Pesa"].map((label, index) => (
          <li key={label} style={{ ["--i" as string]: index }}>
            <span className="amb-steps__n">{index + 1}</span>
            <span>{label}</span>
          </li>
        ))}
      </ol>

      <ul className="ambassador__perks" aria-label="How the programme works">
        <li className="card card--pad amb-perk">
          <span className="stat__icon"><Icon name="target" size={18} /></span>
          <strong>KSh 5 per CAT</strong>
          <span className="muted">Every paid CAT from a student you referred.</span>
        </li>
        <li className="card card--pad amb-perk">
          <span className="stat__icon"><Icon name="graduationCap" size={18} /></span>
          <strong>KSh 20 per full exam</strong>
          <span className="muted">Full exams are worth four times a CAT.</span>
        </li>
        <li className="card card--pad amb-perk">
          <span className="stat__icon"><Icon name="calendar" size={18} /></span>
          <strong>Paid monthly</strong>
          <span className="muted">A 7-day hold, then a payout every month once you reach KSh 200.</span>
        </li>
      </ul>

      <form className="card card--pad form ambassador__form" onSubmit={submit} noValidate>
        <h2 className="h3">Apply to become a campus ambassador</h2>
        <p className="muted">
          We review every application manually. Once approved you get a referral link you can share on WhatsApp and
          in your class groups.
        </p>

        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="form--grid form">
          <TextField
            label="Campus or college"
            required
            value={form.campus}
            error={fields.campus}
            onChange={(event) => update("campus", event.target.value)}
            autoComplete="organization"
          />
          <TextField
            label="Year of study"
            required
            value={form.yearOfStudy}
            error={fields.yearOfStudy}
            onChange={(event) => update("yearOfStudy", event.target.value)}
            hint="For example: 3rd year"
          />
          <TextField
            label="WhatsApp number"
            required
            type="tel"
            inputMode="tel"
            value={form.whatsappNumber}
            error={fields.whatsappNumber}
            onChange={(event) => update("whatsappNumber", event.target.value)}
            autoComplete="tel"
            hint="The number your referrals can reach you on."
          />
          <TextField
            label="M-Pesa payout number"
            required
            type="tel"
            inputMode="tel"
            value={form.payoutMpesaNumber}
            error={fields.payoutMpesaNumber}
            onChange={(event) => update("payoutMpesaNumber", event.target.value)}
            hint="Commissions are sent to this number."
          />
        </div>

        <TextareaField
          label="How will you share MDQ?"
          required
          rows={4}
          value={form.planText}
          error={fields.planText}
          onChange={(event) => update("planText", event.target.value)}
          hint="Class WhatsApp groups, study sessions, posters — tell us what you have in mind."
        />

        <label className="ambassador__terms">
          <input
            type="checkbox"
            checked={form.termsAccepted}
            onChange={(event) => update("termsAccepted", event.target.checked)}
          />
          <span>
            I accept the ambassador terms: commissions are paid only on paid referrals, self-referrals are not
            rewarded, and any suspicious activity can be reversed.
          </span>
        </label>
        {fields.termsAccepted ? (
          <p className="field__error" role="alert">
            <Icon name="alertCircle" size={15} />
            <span>{fields.termsAccepted}</span>
          </p>
        ) : null}

        <Button type="submit" loading={saving} iconRight="arrowRight">
          Submit application
        </Button>
      </form>
    </>
  );
}


function PendingAmbassador({ profile, onSaved }: { profile: AmbassadorProfile; onSaved: () => void }) {
  const notes: Record<string, { title: string; body: string }> = {
    pending: {
      title: "Application received",
      body: `We are reviewing your application${profile.appliedAt ? ` from ${formatDate(profile.appliedAt)}` : ""}. You will get an email as soon as a decision is made.`,
    },
    rejected: {
      title: "Application not approved",
      body: profile.rejectionReason || "Your application was not approved this time. Reply to the decision email if you would like us to look at it again.",
    },
    suspended: {
      title: "Account on hold",
      body: "Your ambassador account is paused while we review recent activity. Existing payable commissions are still yours.",
    },
    ended: {
      title: "Term finished",
      body: "Your ambassador term has ended. Any commission already earned can still be paid out — contact support if a payout is outstanding.",
    },
    active: { title: "Active", body: "" },
  };
  const note = notes[profile.status] ?? notes.pending;

  return (
    <>
      <div className="card card--pad ambassador__status">
        <div className="ambassador__status-head">
          <Badge tone={STATUS_TONE[profile.status] ?? "neutral"} icon="shieldCheck">
            {profile.status}
          </Badge>
          <span className="muted">{profile.campus || "Campus not set"}</span>
        </div>
        <h2 className="h3">{note.title}</h2>
        <p className="muted">{note.body}</p>
        {profile.referralCode ? (
          <p className="muted">
            Your referral code is <strong>{profile.referralCode}</strong>. It becomes live as soon as the
            application is approved.
          </p>
        ) : null}
      </div>
      <PayoutDetails profile={profile} onSaved={onSaved} />
    </>
  );
}

function PayoutDetails({ profile, onSaved }: { profile: AmbassadorProfile; onSaved: () => void }) {
  const [whatsappNumber, setWhatsappNumber] = useState(profile.whatsappNumber);
  const [payoutMpesaNumber, setPayoutMpesaNumber] = useState(profile.payoutMpesaNumber);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setWhatsappNumber(profile.whatsappNumber);
    setPayoutMpesaNumber(profile.payoutMpesaNumber);
  }, [profile.whatsappNumber, profile.payoutMpesaNumber]);

  const dirty = whatsappNumber !== profile.whatsappNumber || payoutMpesaNumber !== profile.payoutMpesaNumber;

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const result = await request<{ error?: string }>("/api/ambassador/me", {
        method: "PUT",
        json: { whatsappNumber, payoutMpesaNumber },
      });
      if (!result.ok) throw new Error(result.data.error || "Could not save your payout details.");
      setFeedback({ tone: "success", text: "Payout details saved." });
      onSaved();
    } catch (cause) {
      setFeedback({ tone: "error", text: errorMessage(cause, "Could not save your payout details.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card card--pad form" onSubmit={save} noValidate>
      <h2 className="h3">Payout details</h2>
      <p className="muted">Commissions are sent to this M-Pesa number on payout day.</p>
      {feedback ? <Alert tone={feedback.tone}>{feedback.text}</Alert> : null}
      <div className="form--grid form">
        <TextField
          label="WhatsApp number"
          type="tel"
          inputMode="tel"
          value={whatsappNumber}
          onChange={(event) => setWhatsappNumber(event.target.value)}
          autoComplete="tel"
        />
        <TextField
          label="M-Pesa payout number"
          type="tel"
          inputMode="tel"
          value={payoutMpesaNumber}
          onChange={(event) => setPayoutMpesaNumber(event.target.value)}
          hint="Changing this number does not affect commissions already paid."
        />
      </div>
      <Button type="submit" variant="secondary" loading={saving} disabled={!dirty}>
        Save payout details
      </Button>
    </form>
  );
}

function ReferralCard({ profile }: { profile: AmbassadorProfile }) {
  const link = referralUrl(profile);
  const [copied, setCopied] = useState<"idle" | "ok" | "fail">("idle");

  const share = async () => {
    const ok = await copyText(link);
    setCopied(ok ? "ok" : "fail");
  };

  return (
    <div className="card card--pad ambassador__referral">
      <div className="ambassador__referral-head">
        <div>
          <p className="eyebrow">Your referral link</p>
          <p className="ambassador__code">{profile.referralCode}</p>
        </div>
        <Badge tone="accent" icon="link">
          {profile.termEndsOn ? `Until ${formatDate(profile.termEndsOn)}` : "Active"}
        </Badge>
      </div>
      <p className="ambassador__link" title={link}>
        {link}
      </p>
      <div className="ambassador__referral-actions">
        <Button onClick={share} iconLeft="copy" variant="secondary">
          Copy link
        </Button>
        <a
          className="btn btn--primary btn--md amb-wa"
          href={`https://wa.me/?text=${encodeURIComponent(`Prepare for your MBChB exams with MDQ — sign up with my link: ${link}`)}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="share" size={16} /> Share on WhatsApp
        </a>
        <span className="muted" role="status" aria-live="polite">
          {copied === "ok" ? "Copied to clipboard." : copied === "fail" ? "Copy failed — select the link and copy it manually." : ""}
        </span>
      </div>
    </div>
  );
}


function ActiveAmbassador({
  profile,
  dashboard,
  onSaved,
}: {
  profile: AmbassadorProfile;
  dashboard: AmbassadorDashboard;
  onSaved: () => void;
}) {
  const { counts, commissions, nextPayout, monthly, payouts } = dashboard;
  const stats = [
    { label: "Referred signups", value: counts.signups, icon: "users" as const },
    { label: "Verified students", value: counts.verifiedStudents, icon: "shieldCheck" as const },
    { label: "Paying students", value: counts.payingStudents, icon: "target" as const },
    { label: "Total earned", value: formatKsh(commissions.lifetime), icon: "trophy" as const },
  ];

  return (
    <>
      <ul className="admin__stats ambassador__stats" aria-label="Ambassador summary">
        {stats.map((item) => (
          <li key={item.label} className="card stat">
            <span className="stat__icon">
              <Icon name={item.icon} size={18} />
            </span>
            <strong>{item.value}</strong>
            <span className="muted">{item.label}</span>
          </li>
        ))}
      </ul>

      <div className="ambassador__split">
        <ReferralCard profile={profile} />
        <div className="card card--pad ambassador__payout">
          <div className="ambassador__payout-head">
            <div>
              <p className="eyebrow">Next payout</p>
              <p className="stat__value">{formatKsh(nextPayout.amount)}</p>
            </div>
            <Badge
              tone={nextPayout.eligible ? "success" : "warning"}
              icon={nextPayout.eligible ? "checkCircle" : "clock"}
            >
              {nextPayout.eligible ? "Ready" : "Below minimum"}
            </Badge>
          </div>
          <p className="muted">{nextPayout.note}</p>
          <p className="muted">
            Expected on <strong>{formatDate(nextPayout.expectedOn)}</strong> · Minimum{" "}
            {formatKsh(nextPayout.minimum)}
          </p>
        </div>
      </div>

      <div className="card card--pad ambassador__balances">
        <h2 className="h3">Commission balance</h2>
        <ul className="ambassador__balance-list">
          <li className="is-held">
            <span className="muted">On hold ({dashboard.policy.holdDays}-day review)</span>
            <strong>{formatKsh(commissions.held)}</strong>
          </li>
          <li className="is-payable">
            <span className="muted">Payable now</span>
            <strong>{formatKsh(commissions.payable)}</strong>
          </li>
          <li className="is-paid">
            <span className="muted">Paid to you</span>
            <strong>{formatKsh(commissions.paid)}</strong>
          </li>
          <li className="is-reversed">
            <span className="muted">Reversed</span>
            <strong>{formatKsh(commissions.reversed)}</strong>
          </li>
        </ul>
        <div className="amb-progress" role="img" aria-label={`Payable ${formatKsh(commissions.payable)} of the ${formatKsh(nextPayout.minimum)} monthly minimum`}>
          <span style={{ width: `${Math.min(100, Math.round((commissions.payable / Math.max(1, nextPayout.minimum)) * 100))}%` }} />
        </div>
        <p className="muted amb-progress__note">
          {formatKsh(commissions.payable)} payable of the {formatKsh(nextPayout.minimum)} monthly minimum.
        </p>
        <p className="muted">
          You earn {formatKsh(dashboard.policy.cat)} per paid CAT and {formatKsh(dashboard.policy.exam)} per paid full
          exam. Commissions are held for {dashboard.policy.holdDays} days before they can be paid out.
        </p>
      </div>

      <div className="card card--pad">
        <h2 className="h3">Monthly statement</h2>
        {monthly.length ? (
          <div className="table-wrap table-wrap--fit" role="region" aria-label="Monthly statement">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th scope="col">Month</th>
                  <th scope="col">CATs paid</th>
                  <th scope="col">Exams paid</th>
                  <th scope="col">On hold</th>
                  <th scope="col">Payable</th>
                  <th scope="col">Paid</th>
                  <th scope="col">Commission</th>
                </tr>
              </thead>
              <tbody>
                {monthly.map((row) => (
                  <tr key={row.month}>
                    <th scope="row" data-label="Month">
                      {new Date(`${row.month}-01T00:00:00`).toLocaleDateString(undefined, {
                        month: "long",
                        year: "numeric",
                      })}
                    </th>
                    <td data-label="CATs paid">
                      {row.cat.payments} · {formatKsh(row.cat.commission)}
                    </td>
                    <td data-label="Exams paid">
                      {row.exam.payments} · {formatKsh(row.exam.commission)}
                    </td>
                    <td data-label="On hold">{row.statuses.held}</td>
                    <td data-label="Payable">{row.statuses.payable}</td>
                    <td data-label="Paid">{row.statuses.paid}</td>
                    <td data-label="Commission">
                      <strong>{formatKsh(row.commission)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState icon="chartLine" title="No commissions yet">
            Share your referral link — your first paid CAT will appear here.
          </EmptyState>
        )}
      </div>

      <div className="card card--pad">
        <h2 className="h3">Payout history</h2>
        {payouts.length ? (
          <div className="table-wrap table-wrap--fit" role="region" aria-label="Payout history">
            <table className="table table--stack">
              <thead>
                <tr>
                  <th scope="col">Paid on</th>
                  <th scope="col">M-Pesa reference</th>
                  <th scope="col">Commissions</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id}>
                    <th scope="row" data-label="Paid on">{formatDate(payout.paidAt, "Pending")}</th>
                    <td data-label="M-Pesa reference">{payout.reference}</td>
                    <td data-label="Commissions">{payout.commissionCount}</td>
                    <td data-label="Amount">
                      <strong>{formatKsh(payout.amount)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted">No payouts yet. Your first payout will show here with its M-Pesa reference.</p>
        )}
      </div>

      <PayoutDetails profile={profile} onSaved={onSaved} />
    </>
  );
}

