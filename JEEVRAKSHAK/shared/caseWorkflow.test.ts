import { describe, expect, it } from "vitest";
import { isValidCaseStatusTransition, nextCaseStatus } from "./caseWorkflow";

describe("case workflow", () => {
  it("advances cases through the defined care sequence", () => {
    expect(nextCaseStatus("REPORTED")).toBe("ACCEPTED");
    expect(nextCaseStatus("UNDER TREATMENT")).toBe("FOLLOW-UP");
    expect(nextCaseStatus("RESOLVED")).toBeNull();
  });

  it("rejects skipped or reversed case-status transitions", () => {
    expect(isValidCaseStatusTransition("ACCEPTED", "ON THE WAY")).toBe(true);
    expect(isValidCaseStatusTransition("REPORTED", "UNDER TREATMENT")).toBe(false);
    expect(isValidCaseStatusTransition("FOLLOW-UP", "REACHED")).toBe(false);
  });
});
