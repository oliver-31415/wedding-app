import { asc, eq } from "drizzle-orm";
import { HouseholdForm } from "@/components/admin/guests/household-form";
import { BackLink, PageHeader } from "@/components/ui";
import { db, schema } from "@/db";
import { requireHost } from "@/lib/auth";

export default async function NewHouseholdPage({ searchParams }: PageProps<"/admin/guests/new">) {
  const { wedding } = await requireHost();
  const ceremonyOnly = (await searchParams).invitedTo === "ceremony";
  const allTags = await db
    .select({ id: schema.tags.id, name: schema.tags.name })
    .from(schema.tags)
    .where(eq(schema.tags.weddingId, wedding.id))
    .orderBy(asc(schema.tags.name));

  return (
    <div>
      <PageHeader
        back={
          <BackLink href="/admin/guests">Guest list</BackLink>
        }
        title={ceremonyOnly ? "Add ceremony-only guests" : "Add household"}
        description={
          ceremonyOnly
            ? "Add one person or a family invited to the ceremony but not the reception."
            : "Add one person or a family who will RSVP together."
        }
      />
      <HouseholdForm mode="create" tags={allTags} defaultInvitedTo={ceremonyOnly ? "ceremony" : "ceremony_reception"} />
    </div>
  );
}
