import { expect } from 'vitest';
import type { Request } from './requests.js';
import type { Changes } from './world.js';

/**
 * What is wrong with how a request was handled, or nothing. It looks at what was
 * saved and said, not at which tools were used, because several ways can be right.
 */
export function findProblems(
  { added = [], changed = {}, replies = [] }: Request,
  changes: Changes,
  reply: string,
): string[] {
  const problems = replies
    .filter((pattern) => !pattern.test(reply))
    .map((pattern) => `The reply does not match ${String(pattern)}`);
  try {
    // Exact, so that anything else that was changed is a problem too.
    expect(changes).toEqual({ added, changed });
  } catch {
    problems.push(`It changed ${JSON.stringify(changes)}`);
  }
  return problems;
}
