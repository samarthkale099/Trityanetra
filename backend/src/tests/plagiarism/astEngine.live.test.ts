import { describe, it, expect } from 'vitest';
import { callAstEngine } from '../../modules/plagiarism/plagiarism.astClient';
import { PlagiarismResponseSchema } from '../../modules/plagiarism/plagiarism.schema';

/**
 * Talks to a RUNNING AST engine over HTTP. Skipped unless AST_ENGINE_LIVE=1, so the
 * normal test run needs no engine. CI starts the engine on AST_ENGINE_URL with the
 * same secret as tests/setup.ts and sets AST_ENGINE_LIVE=1.
 */
const LIVE = process.env.AST_ENGINE_LIVE === '1';

const PROGRAM = 'total = 0\nfor i in range(10):\n    total += i\nprint(total)\n';
const UNRELATED = 'def greet(name):\n    return "hello " + name\n\nprint(greet("world"))\n';

describe.runIf(LIVE)('AST engine (live, over HTTP)', () => {
  it('rejects a request with the wrong internal secret', async () => {
    const res = await fetch(`${process.env.AST_ENGINE_URL}/api/v1/plagiarism/check`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': 'wrong-secret' },
      body: JSON.stringify({ submissions: [] }),
    });
    expect([401, 403]).toContain(res.status);
  });

  it('flags two identical programs as high similarity', async () => {
    const raw = await callAstEngine([
      { id: 'a', code: PROGRAM, language: 'python', studentId: 's1' },
      { id: 'b', code: PROGRAM, language: 'python', studentId: 's2' },
    ]);
    const parsed = PlagiarismResponseSchema.parse(raw);
    expect(parsed.summary.totalPairs).toBe(1);
    expect(parsed.pairs[0].metrics.combined_score).toBeGreaterThanOrEqual(0.8);
    expect(parsed.pairs[0].flagLevel).toBe('high');
  });

  it('does not flag two unrelated programs as high', async () => {
    const raw = await callAstEngine([
      { id: 'a', code: PROGRAM, language: 'python', studentId: 's1' },
      { id: 'b', code: UNRELATED, language: 'python', studentId: 's2' },
    ]);
    const parsed = PlagiarismResponseSchema.parse(raw);
    expect(parsed.pairs[0].flagLevel).not.toBe('high');
  });
});
