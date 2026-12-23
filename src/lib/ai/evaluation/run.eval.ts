// @vitest-environment node
import { mkdirSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { inputFor } from "@/lib/suggestions/build.fixture";
import { preparePoint } from "../prepare";
import { buildMessages } from "../prompts";
import { complete, getAiEnv, ProviderError } from "../provider";
import { ANSWER_SCHEMAS, TASK_LIMITS } from "../tasks";
import { EVALUATION_POINTS, type EvaluatedField, type EvaluationPoint } from "./points";
import { scorePoint, workspaceFor, type PointScore } from "./score";

/**
 * Sends the evaluation set to the provider in .env.local and writes a report to
 * evaluation-results/. Costs money, so it is never part of the normal tests.
 *
 *   npm run eval:ai                 all 90 points
 *   AI_EVAL_LIMIT=5 npm run eval:ai the first 5 of each field
 */
const AT_ONCE = 6;
const limit = Number(process.env.AI_EVAL_LIMIT) || Infinity;

interface Result {
  field: EvaluatedField;
  point: EvaluationPoint;
  options: string[];
  score?: PointScore;
  error?: string;
}

async function evaluate(field: EvaluatedField, point: EvaluationPoint): Promise<Result> {
  const { body } = preparePoint(inputFor(workspaceFor(field, point)), "job1-p1")!;
  try {
    const { options } = await complete(getAiEnv(), {
      messages: buildMessages(body),
      schema: ANSWER_SCHEMAS.point,
      name: "resume_point",
      ...TASK_LIMITS.point,
    });
    return { field, point, options, score: scorePoint(field, point, options) };
  } catch (error) {
    return { field, point, options: [], error: error instanceof ProviderError ? error.code : String(error) };
  }
}

function report(results: Result[]): { table: string; full: string } {
  const row = (name: string, list: Result[]) => {
    const scored = list.flatMap(({ score }) => score ?? []);
    const share = (test: (score: PointScore) => boolean) => `${scored.filter(test).length}/${scored.length}`;
    return `| ${name} | ${share((s) => s.format)} | ${share((s) => s.useful)} | ${share((s) => s.invented.length > 0)} | ${share((s) => s.missed.length > 0)} | ${list.length - scored.length} |`;
  };
  const fields = Object.keys(EVALUATION_POINTS) as EvaluatedField[];
  const table = [
    "| Field | Format right | Useful | Invented, caught by the guard | Invented, missed | Failed |",
    "|---|---|---|---|---|---|",
    ...fields.map((field) => row(field, results.filter((result) => result.field === field))),
    row("All", results),
  ].join("\n");
  const details = results.map(({ field, point, options, score, error }) =>
    [
      `### ${field}: ${point.text}`,
      ...options.map((option) => `- ${option}`),
      error ? `Failed: ${error}` : "",
      score?.invented.length ? `Caught: ${score.invented.join(", ")}` : "",
      score?.missed.length ? `**Missed: ${score.missed.join(", ")}**` : "",
      score && !score.useful ? "Not useful" : "",
      score && !score.format ? "Format wrong" : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
  );
  return { table, full: `# ${getAiEnv().model}\n\n${table}\n\n${details.join("\n\n")}\n` };
}

it("scores the provider's wordings", async () => {
  if (!getAiEnv().apiKey) throw new Error("Set OPENAI_API_KEY in .env.local first. This sends 90 requests.");
  const queue = (Object.keys(EVALUATION_POINTS) as EvaluatedField[]).flatMap((field) =>
    EVALUATION_POINTS[field].slice(0, limit).map((point) => ({ field, point })),
  );
  const results: Result[] = new Array(queue.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      while (next < queue.length) {
        const at = next++;
        results[at] = await evaluate(queue[at].field, queue[at].point);
      }
    }),
  );
  const { table, full } = report(results);
  mkdirSync("evaluation-results", { recursive: true });
  const file = `evaluation-results/${new Date().toISOString().slice(0, 16).replace(":", "")}.md`;
  writeFileSync(file, full);
  // Vitest hides console output from tests that pass.
  process.stdout.write(
    `\n${table}\n\nEvery answer is in ${file}. Read some: a score cannot tell whether a sentence is good.\n`,
  );
  expect(results.some(({ score }) => score)).toBe(true);
});
