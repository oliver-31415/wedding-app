import type { GuestInvitedTo, GuestListPart, GuestListStatus } from "@/db/schema";
import { normalizeName } from "@/lib/rsvp/lookup";
import type { GuestEventStatus, HouseholdRsvpState } from "@/lib/rsvp/model";

export type GuestListEventStatus = {
  eventId: string;
  eventName: string;
  status: GuestEventStatus;
};

export type GuestListMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  ageGroup: "adult" | "child";
  isPlusOne: boolean;
  tagIds: string[];
  eventStatuses: GuestListEventStatus[];
  /** On the couple's planning list for the ceremony + reception, or the ceremony only. */
  invitedTo: GuestInvitedTo;
  /** The couple's Coming / Maybe invite / Can't come tags; null = not set. */
  ceremonyStatus: GuestListStatus | null;
  receptionStatus: GuestListStatus | null;
};

export type GuestListHousehold = {
  id: string;
  label: string;
  plusOnesAllowed: number;
  plusOnesRemaining: number;
  rsvpState: HouseholdRsvpState;
  members: GuestListMember[];
};

export type GuestFilter = {
  query?: string;
  tagId?: string;
  rsvpState?: HouseholdRsvpState | "all" | "";
  /** Households with at least one person on this part of the list. */
  invitedTo?: GuestInvitedTo | "all" | "";
  /**
   * Households with at least one person tagged this way for the ceremony or
   * reception, e.g. "reception:maybe" ("…:none" = not set yet). Only people
   * invited to the reception count for reception filters.
   */
  listStatus?: `${GuestListPart}:${GuestListStatus | "none"}` | "all" | "";
};

/**
 * Filters households on /admin/guests by search query (name, household label or
 * email), tag, and household RSVP state.
 */
export function filterHouseholds(households: GuestListHousehold[], filter: GuestFilter): GuestListHousehold[] {
  const rawQuery = (filter.query ?? "").trim().toLowerCase();
  const normQuery = rawQuery ? normalizeName(rawQuery) : "";
  const tagId = filter.tagId && filter.tagId !== "all" ? filter.tagId : null;
  const rsvpState = filter.rsvpState && filter.rsvpState !== "all" ? filter.rsvpState : null;
  const invitedTo = filter.invitedTo && filter.invitedTo !== "all" ? filter.invitedTo : null;
  const [statusPart, statusValue] =
    filter.listStatus && filter.listStatus !== "all" ? (filter.listStatus.split(":") as [GuestListPart, string]) : [null, null];

  return households.filter((h) => {
    if (rsvpState && h.rsvpState !== rsvpState) return false;

    if (tagId && !h.members.some((m) => m.tagIds.includes(tagId))) return false;

    if (invitedTo && !h.members.some((m) => m.invitedTo === invitedTo)) return false;

    if (
      statusPart &&
      !h.members.some((m) =>
        statusPart === "ceremony"
          ? (m.ceremonyStatus ?? "none") === statusValue
          : m.invitedTo === "ceremony_reception" && (m.receptionStatus ?? "none") === statusValue,
      )
    )
      return false;

    if (rawQuery) {
      const labelMatches =
        h.label.toLowerCase().includes(rawQuery) || (normQuery !== "" && normalizeName(h.label).includes(normQuery));
      if (labelMatches) return true;

      const memberMatches = h.members.some((m) => {
        const full = `${m.firstName} ${m.lastName}`;
        if (full.toLowerCase().includes(rawQuery)) return true;
        if (normQuery !== "" && normalizeName(full).includes(normQuery)) return true;
        if (m.email && m.email.toLowerCase().includes(rawQuery)) return true;
        return false;
      });
      if (!memberMatches) return false;
    }

    return true;
  });
}
