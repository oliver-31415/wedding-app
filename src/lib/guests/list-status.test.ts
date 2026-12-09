import { describe, expect, it } from "vitest";
import { countListStatuses, parseListStatus } from "./list-status";

describe("countListStatuses", () => {
  it("totals coming, maybe and coming + maybe", () => {
    expect(countListStatuses(["coming", "coming", "maybe", "cant_come", null])).toEqual({
      coming: 2,
      maybe: 1,
      cantCome: 1,
      notSet: 1,
      comingOrMaybe: 3,
      total: 5,
    });
  });
  it("is all zeros for an empty list", () => {
    expect(countListStatuses([]).comingOrMaybe).toBe(0);
  });
});

describe("parseListStatus", () => {
  it("accepts the three statuses, clears on blank and rejects junk", () => {
    expect(parseListStatus("maybe")).toBe("maybe");
    expect(parseListStatus("")).toBeNull();
    expect(parseListStatus(null)).toBeNull();
    expect(parseListStatus("yes")).toBeUndefined();
  });
});
