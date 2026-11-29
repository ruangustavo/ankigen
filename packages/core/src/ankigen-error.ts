export type SpecIssue = {
  readonly path: string;
  readonly message: string;
};

function describe(issues: readonly SpecIssue[]): string {
  return issues.map((issue) => (issue.path === "" ? issue.message : `${issue.path}: ${issue.message}`)).join("\n");
}

export class AnkigenError extends Error {
  readonly issues: readonly SpecIssue[];

  constructor(issues: readonly SpecIssue[]) {
    super(describe(issues));
    this.name = "AnkigenError";
    this.issues = issues;
  }
}

export function prefixIssues(prefix: string, issues: readonly SpecIssue[]): readonly SpecIssue[] {
  return issues.map((issue) => ({ path: issue.path === "" ? prefix : `${prefix}.${issue.path}`, message: issue.message }));
}
