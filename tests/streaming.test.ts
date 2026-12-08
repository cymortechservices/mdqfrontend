/// <reference types="node" />
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { ApiError, NETWORK_ERROR_MESSAGE } from "../src/lib/api";
import {
  applyMessage,
  drainEvents,
  finishStream,
  newStreamState,
  receivedCount,
  requestAssessment,
  type StreamProgress,
} from "../src/features/exams/assessmentStream";

/**
 * Reproduces exactly how `beginGenerationStream()` frames the SSE body in
 * backend/server.js (`event: <name>\ndata: <json>\n\n`).
 */
function serverFrame(event: string, data: unknown): string {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

/** Same buffer loop as requestAssessment: split on blank lines, keep the remainder. */
function drainAll(buffer: string): { events: { event: string; data: string }[]; rest: string } {
  const events: { event: string; data: string }[] = [];
  const drained = drainEvents(buffer.replace(/\r\n/g, "\n"));
  events.push(...drained.events);
  return { events, rest: drained.rest };
}

function foldFrames(frames: string) {
  const state = newStreamState();
  for (const { event, data } of drainAll(frames).events) {
    applyMessage(state, event, data ? JSON.parse(data) : {});
  }
  return state;
}

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

function stubFetch(response: Response) {
  globalThis.fetch = (async () => response) as typeof fetch;
}

/** A Response whose body arrives in the given pieces, like a real socket. */
function sseResponse(pieces: string[]): Response {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const piece of pieces) controller.enqueue(encoder.encode(piece));
      controller.close();
    },
  });
  return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
}

function form() {
  const data = new FormData();
  data.set("testType", "cat");
  return data;
}

test("parses the backend's progress/chunk/done frames", () => {
  const body =
    serverFrame("progress", { stage: "stream_opened" }) +
    serverFrame("progress", { stage: "chunk_retry_policy", section: "mcqs", attempt: 1, maxAttempts: 3 }) +
    serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }] }) +
    serverFrame("done", { examId: "abc" });

  const { events, rest } = drainAll(body);
  assert.equal(rest, "");
  assert.deepEqual(events.map((e) => e.event), ["progress", "progress", "chunk", "done"]);
  assert.equal(JSON.parse(events[0]!.data).stage, "stream_opened");
  assert.equal(JSON.parse(events[1]!.data).maxAttempts, 3);
});

test("ignores heartbeats and keeps frames split across network chunks", () => {
  const body = ": ping\n\n" + serverFrame("progress", { stage: "deepseek_generation_started" });
  // Deliver the body one character at a time, as a real socket would.
  let buffer = "";
  const events: { event: string; data: string }[] = [];
  for (const character of body) {
    buffer += character;
    const drained = drainEvents(buffer);
    events.push(...drained.events);
    buffer = drained.rest;
  }
  assert.equal(buffer, "");
  assert.deepEqual(events, [{ event: "progress", data: '{"stage":"deepseek_generation_started"}' }]);
});

test("tolerates CRLF line endings", () => {
  const frame = "event: progress\r\ndata: {\"stage\":\"exam_persisted\"}\r\n\r\n";
  const [event] = drainEvents(frame).events;
  assert.equal(event?.event, "progress");
  assert.equal(JSON.parse(event!.data).stage, "exam_persisted");
});

test("keeps a frame that has not finished arriving in the buffer", () => {
  const { events, rest } = drainEvents('event: chunk\ndata: {"mcqs"');
  assert.equal(events.length, 0);
  assert.equal(rest, 'event: chunk\ndata: {"mcqs"');
});

test("routes question batches by section and ignores replayed duplicates", () => {
  const state = foldFrames(
    serverFrame("meta", { examId: "e1", title: "Anatomy", total: 4 }) +
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1, question: "a" }, { id: 2, question: "b" }] }) +
      // A retried chunk replays ids 1-2 and adds 3: nothing may appear twice.
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }, { id: 2 }, { id: 3 }] }) +
      serverFrame("chunk", { section: "essay", questions: [{ id: 4, question: "e", totalMarks: 20 }] }),
  );
  assert.equal(state.mcqs.length, 3);
  assert.equal(state.essay.length, 1);
  assert.equal(receivedCount(state), 4);
  assert.equal(state.expected, 4);
  assert.equal(state.meta.examId, "e1");
  assert.equal(state.done, false);
});

test("finishes only when the server says it is done", () => {
  const early = foldFrames(serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }] }));
  assert.throws(() => finishStream(early, "cat"), /ended before your assessment was complete/);

  const empty = foldFrames(serverFrame("progress", { stage: "stream_opened" }));
  assert.throws(() => finishStream(empty, "cat"), /ended before any questions were ready/);

  const failed = foldFrames(serverFrame("error", { error: "Could not set up the assessment." }));
  assert.throws(() => finishStream(failed, "cat"), /Could not set up/);

  const done = foldFrames(
    serverFrame("meta", { examId: "e1" }) +
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }] }) +
      serverFrame("done", {}),
  );
  const exam = finishStream(done, "cat");
  assert.equal(exam.examId, "e1");
  assert.equal(exam.examType, "cat");
});

test("requestAssessment streams batches and reports progress as they arrive", async () => {
  stubFetch(
    sseResponse([
      serverFrame("meta", { examId: "e1", title: "Anatomy", total: 3 }),
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }] }),
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 2 }, { id: 3 }] }),
      serverFrame("done", {}),
    ]),
  );

  const progress: StreamProgress[] = [];
  const exam = await requestAssessment(form(), {
    signal: new AbortController().signal,
    fallbackType: "cat",
    onProgress: (update) => progress.push(update),
  });

  assert.equal(exam.examId, "e1");
  assert.equal(exam.mcqs?.length, 3);
  assert.deepEqual(progress.at(-1), { received: 3, expected: 3 });
});

test("accepts the backend's terminal `assessment` frame as the finished exam", () => {
  // Exact shape backend/server.js writes in beginGenerationStream().succeed():
  // preview chunks first (no answer keys), then one `assessment` frame whose
  // data IS the persisted exam.
  const state = foldFrames(
    serverFrame("meta", { examId: "e1", total: 1 }) +
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1, question: "Preview stem", options: ["A", "B"] }] }) +
      serverFrame("assessment", {
        examId: "e1",
        examType: "cat",
        title: "CAT",
        mcqs: [{ id: 1, question: "Preview stem", options: ["A", "B"], correctAnswer: "A", explanation: "Because." }],
      }),
  );

  assert.equal(state.done, true);
  const exam = finishStream(state, "cat");
  assert.equal(exam.examId, "e1");
  assert.equal(exam.examType, "cat");
  assert.equal(exam.mcqs?.length, 1);
  // The terminal frame is authoritative: it carries the marking scheme that the
  // preview chunk deliberately omitted.
  assert.equal(exam.mcqs?.[0]?.correctAnswer, "A");
});

test("requestAssessment completes on the `assessment` frame, not just on `done`", async () => {
  stubFetch(
    sseResponse([
      serverFrame("progress", { stage: "stream_opened" }),
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1, question: "Preview stem" }] }),
      serverFrame("assessment", { examId: "e2", examType: "cat", mcqs: [{ id: 1, question: "Preview stem", correctAnswer: "B" }] }),
    ]),
  );

  const exam = await requestAssessment(form(), {
    signal: new AbortController().signal,
    fallbackType: "cat",
    onProgress: () => undefined,
  });

  assert.equal(exam.examId, "e2");
  assert.equal(exam.mcqs?.[0]?.correctAnswer, "B");
});

test("a 50-question paper whose last frame is `assessment` completes without an interruption notice", async () => {
  // Regression: production sends preview chunks and then `event: assessment` (never `done`).
  // The reader used to ignore that terminal frame, so all 50 questions were on screen and the
  // interface still warned "Not every question arrived" / "The connection ended before…".
  const mcqs = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, offset) => {
      const id = from + offset;
      return { id, question: `Q${id}`, options: ["A", "B", "C", "D"] };
    });

  stubFetch(
    sseResponse([
      serverFrame("progress", { stage: "stream_opened", totalQuestions: 50 }),
      serverFrame("chunk", { section: "mcqs", questions: mcqs(1, 15), totalQuestions: 50 }),
      serverFrame("chunk", { section: "mcqs", questions: mcqs(16, 30), totalQuestions: 50 }),
      serverFrame("chunk", { section: "mcqs", questions: mcqs(31, 50), totalQuestions: 50 }),
      serverFrame("assessment", {
        examId: "real-1",
        examType: "cat",
        title: "Embryology CAT",
        mcqs: mcqs(1, 50).map((mcq) => ({ ...mcq, correctAnswer: "A" })),
      }),
    ]),
  );

  const progress: StreamProgress[] = [];
  const exam = await requestAssessment(form(), {
    signal: new AbortController().signal,
    fallbackType: "cat",
    onProgress: (update) => progress.push(update),
  });

  assert.equal(exam.examId, "real-1");
  assert.equal(exam.mcqs?.length, 50);
  // The terminal frame is authoritative: it restores the marking scheme the previews omit.
  assert.equal(exam.mcqs?.[49]?.correctAnswer, "A");
  // Preview chunks are never double-counted by the terminal frame.
  assert.equal(progress.at(-1)?.received, 50);
  assert.equal(progress.at(-1)?.expected, 50);
});

test("requestAssessment never fabricates an exam when the stream closes early", async () => {
  stubFetch(
    sseResponse([
      serverFrame("meta", { examId: "e1" }),
      serverFrame("chunk", { section: "mcqs", questions: [{ id: 1 }] }),
      // No `done` frame: the connection just ended.
    ]),
  );

  await assert.rejects(
    requestAssessment(form(), { signal: new AbortController().signal, fallbackType: "cat", onProgress: () => undefined }),
    /ended before your assessment was complete/,
  );
});

test("requestAssessment still accepts the original single JSON response", async () => {
  stubFetch(
    new Response(JSON.stringify({ examId: "json-1", examType: "cat", mcqs: [{ id: 1 }] }), {
      status: 200,
      headers: { "content-type": "application/json" },
    }),
  );

  const progress: StreamProgress[] = [];
  const exam = await requestAssessment(form(), {
    signal: new AbortController().signal,
    fallbackType: "cat",
    onProgress: (update) => progress.push(update),
  });
  assert.equal(exam.examId, "json-1");
  assert.deepEqual(progress, [{ received: 1, expected: 1 }]);
});

test("requestAssessment turns an unreachable backend into a readable error", async () => {
  globalThis.fetch = (async () => {
    throw new TypeError("fetch failed");
  }) as typeof fetch;

  await assert.rejects(
    requestAssessment(form(), { signal: new AbortController().signal, fallbackType: "cat", onProgress: () => undefined }),
    (error: unknown) => error instanceof ApiError && error.message === NETWORK_ERROR_MESSAGE,
  );
});



