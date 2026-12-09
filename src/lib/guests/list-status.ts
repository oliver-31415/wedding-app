import { GUEST_INVITED_TO, GUEST_LIST_STATUSES, type GuestInvitedTo, type GuestListStatus } from "@/db/schema";

export type ListStatusTotals = {
  coming: number;
  maybe: number;
  cantCome: number;
  notSet: number;
  /** Coming plus maybe: the most you might need to cater for. */
  comingOrMaybe: number;
  total: number;
};

/** Head counts for the guest list's Coming / Maybe invite / Can't come tags. One person = one. */
export function countListStatuses(statuses: (GuestListStatus | null)[]): ListStatusTotals {
  const coming = statuses.filter((s) => s === "coming").length;
  const maybe = statuses.filter((s) => s === "maybe").length;
  const cantCome = statuses.filter((s) => s === "cant_come").length;
  return {
    coming,
    maybe,
    cantCome,
    notSet: statuses.length - coming - maybe - cantCome,
    comingOrMaybe: coming + maybe,
    total: statuses.length,
  };
}

/** Form value → status. "" means clear it; anything unknown is rejected (undefined). */
export function parseListStatus(raw: string | null): GuestListStatus | null | undefined {
  if (raw === null || raw === "" || raw === "none") return null;
  return (GUEST_LIST_STATUSES as readonly string[]).includes(raw) ? (raw as GuestListStatus) : undefined;
}

export type GuestListPlanRow = {
  invitedTo: GuestInvitedTo;
  ceremonyStatus: GuestListStatus | null;
  receptionStatus: GuestListStatus | null;
};

export type GuestListPlanTotals = {
  /** Everyone on the list is invited to the ceremony. */
  ceremony: ListStatusTotals;
  /** Only people invited to the ceremony + reception count here. */
  reception: ListStatusTotals;
  ceremonyOnly: number;
};

/** Separate head counts for the ceremony and the reception. */
export function countGuestListPlan(rows: GuestListPlanRow[]): GuestListPlanTotals {
  const both = rows.filter((r) => r.invitedTo === "ceremony_reception");
  return {
    ceremony: countListStatuses(rows.map((r) => r.ceremonyStatus)),
    reception: countListStatuses(both.map((r) => r.receptionStatus)),
    ceremonyOnly: rows.length - both.length,
  };
}

/** Form value → invited-to choice; anything unknown is rejected (undefined). */
export function parseInvitedTo(raw: string | null | undefined): GuestInvitedTo | undefined {
  return raw && (GUEST_INVITED_TO as readonly string[]).includes(raw) ? (raw as GuestInvitedTo) : undefined;
}