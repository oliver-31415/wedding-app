"use client";

import { useTransition } from "react";
import { setListStatusAction } from "@/app/admin/guests/actions";
import { Card, CardBody, cn } from "@/components/ui";
import type { GuestListStatus } from "@/db/schema";
import type { ListStatusTotals } from "@/lib/guests/list-status";
import { GUEST_LIST_STATUS } from "@/lib/status-words";

const TONE_CLASS: Record<GuestListStatus | "none", string> = {
  coming: "border-good/40 bg-good-soft text-good",
  maybe: "border-warn/40 bg-warn-soft text-warn",
  cant_come: "border-bad/40 bg-bad-soft text-bad",
  none: "border-control bg-surface text-ink-muted",
};

/** Coming / Maybe invite / Can't come picker that saves as soon as it changes. */
export function ListStatusSelect({
  guestIds,
  value,
  label,
  placeholder = "Set status…",
}: {
  guestIds: string[];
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
        fd.set("status", e.target.value);
        startTransition(() => setListStatusAction(fd));
      }}
      className={cn(
        "h-9 rounded-full border px-3 pr-7 text-sm font-medium pointer-coarse:text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:opacity-60",
        TONE_CLASS[value ?? "none"],
      )}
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

/** The guest list's head counts: coming, and coming + maybe. */
export function ListStatusTotalsCard({ totals }: { totals: ListStatusTotals }) {
  const tile = (label: string, value: number, detail: string, strong = false) => (
    <div className={cn("rounded-lg px-4 py-3", strong ? "bg-brand-soft" : "bg-sunken/60")}>
      <p className="text-sm text-ink-muted">{label}</p>
      <p className="font-serif text-3xl leading-tight font-medium text-ink tabular-nums">{value}</p>
      <p className="text-xs text-ink-muted">{detail}</p>
    </div>
  );
  return (
    <Card className="mb-4">
      <CardBody className="space-y-3 py-4">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {tile("Coming", totals.coming, "people", true)}
          {tile("Coming + maybe", totals.comingOrMaybe, `incl. ${totals.maybe} maybe`, true)}
          {tile("Maybe invite", totals.maybe, "people")}
          {tile("Invited – can’t come", totals.cantCome, "people")}
        </div>
        {totals.notSet > 0 && (
          <p className="text-sm text-ink-muted">
            {totals.notSet} of {totals.total} {totals.total === 1 ? "person has" : "people have"} no status yet — pick one next to each name below.
          </p>
        )}
      </CardBody>
    </Card>
  );
}
