"use client";

import { useTransition } from "react";
import { setInvitedToAction, setListStatusAction } from "@/app/admin/guests/actions";
import { Card, CardBody, cn } from "@/components/ui";
import type { GuestInvitedTo, GuestListPart, GuestListStatus } from "@/db/schema";
import type { GuestListPlanTotals, ListStatusTotals } from "@/lib/guests/list-status";
import { GUEST_INVITED_TO, GUEST_LIST_STATUS } from "@/lib/status-words";

const TONE_CLASS: Record<GuestListStatus | "none", string> = {
  coming: "border-good/40 bg-good-soft text-good",
  maybe: "border-warn/40 bg-warn-soft text-warn",
  cant_come: "border-bad/40 bg-bad-soft text-bad",
  none: "border-control bg-surface text-ink-muted",
};

const PILL =
  "h-9 rounded-full border px-3 pr-7 text-sm font-medium pointer-coarse:text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:opacity-60";

export const PART_LABEL: Record<GuestListPart, string> = { ceremony: "Ceremony", reception: "Reception" };

/** Coming / Maybe invite / Can't come picker for the ceremony or reception; saves as soon as it changes. */
export function ListStatusSelect({
  guestIds,
  part,
  value,
  label,
  placeholder = "Set status…",
}: {
  guestIds: string[];
  part: GuestListPart;
  value: GuestListStatus | null;
  label: string;
  placeholder?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      disabled={pending}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const fd = new FormData();
        for (const id of guestIds) fd.append("guestId", id);
        fd.set("part", part);
        fd.set("status", e.target.value);
        startTransition(() => setListStatusAction(fd));
      }}
      className={cn(PILL, TONE_CLASS[value ?? "none"])}
    >
      <option value="">{placeholder}</option>
      {(Object.keys(GUEST_LIST_STATUS) as GuestListStatus[]).map((s) => (
        <option key={s} value={s}>
          {GUEST_LIST_STATUS[s].label}
        </option>
      ))}
    </select>
  );
}

/** "Ceremony + reception" / "Ceremony only" picker; saves as soon as it changes. */
export function InvitedToSelect({
  guestIds,
  value,
  label,
  placeholder,
}: {
  guestIds: string[];
  value: GuestInvitedTo | null;
  label: string;
  /** Shown when the guests don't all match (household "set everyone" pickers). */
  placeholder?: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label={label}
      value={value ?? ""}
      disabled={pending}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        if (!e.target.value) return;
        const fd = new FormData();
        for (const id of guestIds) fd.append("guestId", id);
        fd.set("invitedTo", e.target.value);
        startTransition(() => setInvitedToAction(fd));
      }}
      className={cn(
        PILL,
        value === "ceremony" ? "border-info/40 bg-info-soft text-info" : "border-control bg-surface text-ink",
      )}
    >
      {value === null && <option value="">{placeholder ?? "Mixed"}</option>}
      {(Object.keys(GUEST_INVITED_TO) as GuestInvitedTo[]).map((s) => (
        <option key={s} value={s}>
          {GUEST_INVITED_TO[s]}
        </option>
      ))}
    </select>
  );
}

/** A small caption + picker pair, so "Coming" is clearly for the ceremony or the reception. */
export function PartPicker({ part, children }: { part: GuestListPart; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="text-xs font-medium text-ink-muted">{PART_LABEL[part]}</span>
      {children}
    </span>
  );
}

/** The value everyone shares, or null when they differ. */
export function shared<T>(values: T[]): T | null {
  return values.length > 0 && values.every((v) => v === values[0]) ? values[0] : null;
}

function TotalsRow({ title, detail, totals }: { title: string; detail: string; totals: ListStatusTotals }) {
  const tile = (label: string, value: number, sub: string, strong = false) => (
    <div className={cn("rounded-lg px-4 py-3", strong ? "bg-brand-soft" : "bg-sunken/60")}>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="font-serif text-3xl leading-tight font-medium text-ink tabular-nums">{value}</p>
      <p className="text-xs text-ink-muted">{sub}</p>
    </div>
  );
  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-serif text-lg font-medium text-ink">{title}</h2>
        <p className="text-xs text-ink-muted">{detail}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tile("Coming", totals.coming, "people", true)}
        {tile("Coming + maybe", totals.comingOrMaybe, `incl. ${totals.maybe} maybe`, true)}
        {tile("Maybe invite", totals.maybe, "people")}
        {tile("Invited – can’t come", totals.cantCome, "people")}
      </div>
      {totals.notSet > 0 && (
        <p className="text-sm text-ink-muted">
          {totals.notSet} of {totals.total} {totals.total === 1 ? "person has" : "people have"} no {title.toLowerCase()}{" "}
          status yet.
        </p>
      )}
    </section>
  );
}

/** Head counts for the ceremony and the reception: coming, and coming + maybe. */
export function ListStatusTotalsCard({ totals }: { totals: GuestListPlanTotals }) {
  const n = (count: number) => `${count} ${count === 1 ? "person" : "people"}`;
  return (
    <Card className="mb-4">
      <CardBody className="space-y-5 py-4">
        <TotalsRow
          title="Ceremony"
          detail={`Everyone on the list · ${n(totals.ceremony.total)}${totals.ceremonyOnly > 0 ? ` (${totals.ceremonyOnly} ceremony only)` : ""}`}
          totals={totals.ceremony}
        />
        <div className="border-t border-line" />
        <TotalsRow
          title="Reception"
          detail={`Ceremony + reception guests · ${n(totals.reception.total)}`}
          totals={totals.reception}
        />
      </CardBody>
    </Card>
  );
}
