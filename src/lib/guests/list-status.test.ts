import { describe, expect, it } from "vitest";
import { countGuestListPlan, countListStatuses, parseInvitedTo, parseListStatus } from "./list-status";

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

describe("countGuestListPlan", () => {
  it("counts the ceremony for everyone and the reception only for people invited to both", () => {
    const totals = countGuestListPlan([
      { invitedTo: "ceremony_reception", ceremonyStatus: "coming", receptionStatus: "coming" },
      { invitedTo: "ceremony_reception", ceremonyStatus: "coming", receptionStatus: "maybe" },
      { invitedTo: "ceremony", ceremonyStatus: "maybe", receptionStatus: "coming" },
      { invitedTo: "ceremony", ceremonyStatus: "cant_come", receptionStatus: null },
    ]);
    expect(totals.ceremonyOnly).toBe(2);
    expect(totals.ceremony).toMatchObject({ coming: 2, maybe: 1, cantCome: 1, comingOrMaybe: 3, total: 4 });
    expect(totals.reception).toMatchObject({ coming: 1, maybe: 1, comingOrMaybe: 2, total: 2 });
  });
});

describe("parseInvitedTo", () => {
  it("accepts the two choices only", () => {
    expect(parseInvitedTo("ceremony")).toBe("ceremony");
    expect(parseInvitedTo("ceremony_reception")).toBe("ceremony_reception");
    expect(parseInvitedTo("reception")).toBeUndefined();
    expect(parseInvitedTo(null)).toBeUndefined();
  });
});
