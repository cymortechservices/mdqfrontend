import { useMemo, useState } from "react";
import { Alert, Badge, EmptyState, Skeleton } from "../../components/ui/Feedback";
import { Button, ButtonLink } from "../../components/ui/Button";
import { Icon } from "../../components/ui/Icon";
import { useAsync } from "../../hooks/useAsync";
import { api, errorMessage } from "../../lib/api";
import { usePageMeta } from "../../lib/meta";
import { plural } from "../../lib/format";
import type {
  DailyQuestion,
  DailyQuiz,
  DailyQuizResult,
  DailyQuizSubmission,
  StreakSummary,
} from "../../types/api";

async function loadDailyQuiz(signal: AbortSignal): Promise<DailyQuiz> {
  return api<DailyQuiz>("/api/daily-quiz", {
    signal,
    fallbackMessage: "Could not load today's quiz.",
  });
}

function StreakBar({ streak }: { streak: StreakSummary }) {
  return (
    <section className="daily__streak" aria-label="Your daily streak">
      <div className="daily__streak-main">
        <span className="stat__icon" aria-hidden="true">
          <Icon name="activity" size={20} />
        </span>
        <div>
          <p className="stat__value">{streak.currentStreak}</p>
          <p className="muted">
            {plural(streak.currentStreak, "day")} in a row
            {streak.atRisk && !streak.completedToday ? " · complete today to keep it" : ""}
          </p>
        </div>
      </div>
      <ul className="daily__facts">
        <li>
          <strong>{streak.longestStreak}</strong>
          <span>Best streak</span>
        </li>
        <li>
          <strong>
            {streak.freezes}/{streak.maxFreezes}
          </strong>
          <span>Freezes held</span>
        </li>
        <li>
          <strong>{streak.completedToday ? "Done" : "Pending"}</strong>
          <span>Today</span>
        </li>
      </ul>
    </section>
  );
}

interface QuestionCardProps {
  question: DailyQuestion;
  index: number;
  value?: string;
  onChange: (ref: string, key: string) => void;
  result?: DailyQuizResult;
  disabled?: boolean;
  onReport?: (ref: string) => void;
  reported?: boolean;
  reporting?: boolean;
}

function QuestionCard({
  question,
  index,
  value,
  onChange,
  result,
  disabled,
  onReport,
  reported,
  reporting,
}: QuestionCardProps) {
  return (
    <li className="daily__q">
      <div className="daily__q-head">
        <Badge tone={question.source === "missed" ? "warning" : "accent"} icon={question.source === "missed" ? "target" : "bookOpen"}>
          {question.source === "missed" ? "From your missed questions" : question.subject}
        </Badge>
        <span className="daily__q-index">Question {index + 1}</span>
      </div>
      <h3 className="h4">{question.prompt}</h3>
      <div className="options" role="radiogroup" aria-label={`Question ${index + 1}`}>
        {question.options.map((option) => {
          const selected = value === option.key;
          const state = result
            ? option.key === result.correctAnswer
              ? "is-correct"
              : selected
                ? "is-wrong"
                : ""
            : selected
              ? "is-selected"
              : "";
          return (
            <label key={option.key} className={`option ${state}`.trim()}>
              <input
                type="radio"
                name={question.ref}
                value={option.key}
                checked={selected}
                disabled={disabled}
                onChange={() => onChange(question.ref, option.key)}
              />
              <span className="option__letter" aria-hidden="true">
                {option.key}
              </span>
              <span className="option__text">{option.text}</span>
              <Icon name="check" size={18} className="option__tick" />
            </label>
          );
        })}
      </div>
      {result ? (
        <div className={`daily__feedback ${result.correct ? "is-correct" : "is-wrong"}`}>
          <p>
            <strong>
              {result.correct
                ? "Correct."
                : `Not quite — the correct answer is ${result.correctAnswer}.`}
            </strong>
          </p>
          {result.explanation ? <p className="muted">{result.explanation}</p> : null}
          {onReport ? (
            <Button
              variant="ghost"
              size="sm"
              iconLeft="flag"
              loading={reporting}
              disabled={reported}
              onClick={() => onReport(question.ref)}
            >
              {reported ? "Reported for review" : "Report a problem"}
            </Button>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

export default function DailyQuizPage() {
  usePageMeta({ title: "Daily quiz | MDQ", path: "/daily-quiz" });
  const { data, error, loading, reload } = useAsync(loadDailyQuiz, []);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submission, setSubmission] = useState<DailyQuizSubmission | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reported, setReported] = useState<string[]>([]);
  const [reportError, setReportError] = useState<string | null>(null);

  const results = submission?.results ?? data?.results ?? null;
  const resultsByRef = useMemo(
    () => new Map((results || []).map((result) => [result.ref, result])),
    [results],
  );
  const streak = submission?.streak ?? data?.streak ?? null;
  const questions = data?.questions ?? [];
  const completed = Boolean(submission) || Boolean(data?.completed);
  const score = submission?.score ?? data?.score ?? null;
  const answeredCount = questions.filter((question) => answers[question.ref]).length;
  const allAnswered = questions.length > 0 && answeredCount === questions.length;

  function choose(ref: string, key: string) {
    setAnswers((current) => ({ ...current, [ref]: key }));
  }

  async function submit() {
    if (!data || !allAnswered) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const payload = await api<DailyQuizSubmission>("/api/daily-quiz/submit", {
        method: "POST",
        json: { day: data.day, answers },
        fallbackMessage: "Could not save your answers.",
      });
      setSubmission(payload);
    } catch (cause) {
      setSubmitError(errorMessage(cause, "Could not save your answers. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  async function report(ref: string) {
    setReporting(ref);
    setReportError(null);
    try {
      await api("/api/daily-quiz/report", {
        method: "POST",
        json: { questionRef: ref, reason: "Flagged by student from the daily quiz" },
        fallbackMessage: "Could not send the report.",
      });
      setReported((current) => [...current, ref]);
    } catch (cause) {
      setReportError(errorMessage(cause, "Could not send the report. Please try again."));
    } finally {
      setReporting(null);
    }
  }


  return (
    <div className="daily">
      <div className="page-head">
        <div>
          <p className="eyebrow">Daily practice</p>
          <h2 className="h2">Today&rsquo;s quiz</h2>
          <p className="muted">
            Three questions a day, built from your missed questions and a curated vignette bank.
            Days change at midnight East Africa Time.
          </p>
        </div>
        <ButtonLink to="/portal" variant="secondary" iconLeft="arrowLeft">
          Back to overview
        </ButtonLink>
      </div>

      {error ? (
        <Alert
          tone="error"
          title="We couldn’t load today’s quiz"
          action={
            <Button size="sm" variant="secondary" iconLeft="refresh" onClick={reload}>
              Try again
            </Button>
          }
        >
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <>
          <Skeleton className="skeleton--stat" />
          <Skeleton className="skeleton--block" />
          <Skeleton className="skeleton--block" />
        </>
      ) : data ? (
        <>
          {streak ? <StreakBar streak={streak} /> : null}

          {completed ? (
            <Alert
              tone={score === data.total && data.total > 0 ? "success" : "info"}
              title={
                data.total
                  ? `You scored ${score ?? 0} of ${data.total} today.`
                  : "Today’s quiz is complete."
              }
            >
              <p>
                {submission?.freezeUsed
                  ? "A freeze covered the day you missed, so your streak continues."
                  : submission?.freezeEarned
                    ? "You earned a freeze at seven days. It protects one missed day."
                    : streak
                      ? `${plural(streak.currentStreak, "day")} in a row. Come back tomorrow for a fresh set.`
                      : "Come back tomorrow for a fresh set."}
              </p>
              {!submission && streak?.completedToday ? (
                <p>Your answers from earlier today are shown below.</p>
              ) : null}
            </Alert>
          ) : null}

          {reportError ? (
            <Alert tone="error" title="Report not sent">
              {reportError}
            </Alert>
          ) : null}

          {submitError ? (
            <Alert tone="error" title="Answers not saved">
              {submitError}
            </Alert>
          ) : null}

          {questions.length ? (
            <ul className="daily__list">
              {questions.map((question, index) => (
                <QuestionCard
                  key={question.ref}
                  question={question}
                  index={index}
                  value={answers[question.ref]}
                  onChange={choose}
                  result={resultsByRef.get(question.ref)}
                  disabled={completed || submitting}
                  onReport={completed ? report : undefined}
                  reported={reported.includes(question.ref)}
                  reporting={reporting === question.ref}
                />
              ))}
            </ul>
          ) : (
            <EmptyState
              icon="calendar"
              title="No questions available today"
              action={
                <ButtonLink to="/examroom" size="sm">
                  Take a CAT
                </ButtonLink>
              }
            >
              Your daily quiz is built from your practice history and the vignette bank. A CAT gives
              us questions to work with tomorrow.
            </EmptyState>
          )}

          {!completed && questions.length ? (
            <div className="daily__actions">
              <p className="muted">
                {answeredCount} of {questions.length} answered
                {streak?.atRisk ? " · your streak needs today’s quiz" : ""}
              </p>
              <Button
                size="lg"
                iconRight="arrowRight"
                loading={submitting}
                disabled={!allAnswered}
                onClick={submit}
              >
                Submit quiz
              </Button>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

