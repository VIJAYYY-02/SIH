export const CASE_STEPS = [
  "REPORTED",
  "ACCEPTED",
  "ON THE WAY",
  "REACHED",
  "UNDER TREATMENT",
  "FOLLOW-UP",
  "RESOLVED",
] as const;

export type CaseStatus = (typeof CASE_STEPS)[number];

export function nextCaseStatus(status: CaseStatus): CaseStatus | null {
  const currentIndex = CASE_STEPS.indexOf(status);
  return CASE_STEPS[currentIndex + 1] ?? null;
}

export function isValidCaseStatusTransition(current: CaseStatus, next: CaseStatus): boolean {
  return nextCaseStatus(current) === next;
}
