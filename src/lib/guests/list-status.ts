import { GUEST_LIST_STATUSES, type GuestListStatus } from "@/db/schema";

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
