// Development data: `pnpm db:seed` (after `pnpm db:migrate`). Wipes and recreates
// the demo wedding. Sign in as demo@example.com / wedding-demo.
import { createClient } from "@libsql/client";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "../src/db/schema.ts";
import { newId, newToken } from "../src/lib/ids.ts";

const client = createClient({ url: process.env.DATABASE_URL ?? "file:./data/wedding.db" });
await client.execute("PRAGMA foreign_keys = ON");
const db = drizzle(client, { schema });

const EMAIL = "demo@example.com";
const existing = await db.select().from(schema.users).where(eq(schema.users.email, EMAIL));
for (const u of existing) {
  const members = await db.select().from(schema.weddingMembers).where(eq(schema.weddingMembers.userId, u.id));
  for (const m of members) await db.delete(schema.weddings).where(eq(schema.weddings.id, m.weddingId));
  await db.delete(schema.users).where(eq(schema.users.id, u.id));
}

const userId = newId();
await db.insert(schema.users).values({ id: userId, email: EMAIL, name: "Alex", passwordHash: await bcrypt.hash("wedding-demo", 10) });

const weddingId = newId();
await db.insert(schema.weddings).values({
  id: weddingId,
  slug: "alex-and-sam",
  partnerOne: "Alex",
  partnerTwo: "Sam",
  date: "2027-03-13",
  locationName: "Bowral, NSW",
  rsvpDeadline: "2027-01-31",
  sitePassword: "bowral",
});
await db.insert(schema.weddingMembers).values({ weddingId, userId, role: "owner" });

// tags
const tag = async (name: string) => {
  const id = newId();
  await db.insert(schema.tags).values({ id, weddingId, name });
  return id;
};
const family = await tag("Family");
const bridalParty = await tag("Wedding party");
const friends = await tag("Friends");

// events
const ev = async (position: number, v: Partial<typeof schema.events.$inferInsert> & { name: string }) => {
  const id = newId();
  await db.insert(schema.events).values({ id, weddingId, position, ...v });
  return id;
};
const rehearsal = await ev(0, {
  name: "Rehearsal dinner",
  startsAt: "2027-03-12T18:30",
  endsAt: "2027-03-12T21:30",
  venueName: "The Bowral Hotel",
  address: "Bong Bong St, Bowral NSW 2576",
  audience: { mode: "tags", tagIds: [family, bridalParty] },
});
const ceremony = await ev(1, {
  name: "Ceremony",
  startsAt: "2027-03-13T15:00",
  endsAt: "2027-03-13T15:45",
  venueName: "Centennial Vineyards",
  address: "252 Centennial Rd, Bowral NSW 2576",
  dressCode: "Garden formal",
});
const reception = await ev(2, {
  name: "Reception",
  startsAt: "2027-03-13T17:00",
  endsAt: "2027-03-13T23:00",
  venueName: "Centennial Vineyards",
  address: "252 Centennial Rd, Bowral NSW 2576",
});

// questions
const meal = newId();
const dietary = newId();
await db.insert(schema.questions).values([
  {
    id: meal,
    weddingId,
    type: "choice",
    label: "Main course",
    required: true,
    eventId: reception,
    options: [
      { id: "beef", label: "Slow-cooked beef" },
      { id: "fish", label: "Barramundi" },
      { id: "veg", label: "Mushroom risotto (V)" },
    ],
    position: 0,
  },
  {
    id: dietary,
    weddingId,
    type: "dietary",
    label: "Any dietary requirements?",
    required: true,
    eventId: reception,
    position: 1,
  },
  { id: newId(), weddingId, type: "text", label: "A song that will get you dancing", scope: "household", position: 2 },
]);

// guests
type G = { first: string; last: string; email?: string; tags?: string[]; child?: boolean };
const households: { id: string; guests: string[] }[] = [];
const house = async (members: G[], opts: { envelope?: string; plusOnes?: number; city?: string } = {}) => {
  const id = newId();
  await db.insert(schema.households).values({
    id,
    weddingId,
    envelopeName: opts.envelope ?? null,
    plusOnesAllowed: opts.plusOnes ?? 0,
    inviteToken: newToken(),
    city: opts.city ?? null,
  });
  const ids: string[] = [];
  for (const [i, m] of members.entries()) {
    const gid = newId();
    ids.push(gid);
    await db.insert(schema.guests).values({
      id: gid,
      weddingId,
      householdId: id,
      firstName: m.first,
      lastName: m.last,
      email: m.email ?? null,
      ageGroup: m.child ? "child" : "adult",
      position: i,
    });
    for (const t of m.tags ?? []) await db.insert(schema.guestTags).values({ guestId: gid, tagId: t });
  }
  households.push({ id, guests: ids });
  return { id, guests: ids };
};

const jones = await house(
  [
    { first: "David", last: "Jones", email: "david.jones@example.com", tags: [family] },
    { first: "Susan", last: "Jones", email: "susan.jones@example.com", tags: [family] },
    { first: "Nathan", last: "Jones", tags: [family], child: true },
  ],
  { envelope: "The Jones Family", city: "Sydney" },
);
const callahan = await house(
  [
    { first: "Robert", last: "Callahan", email: "rob@example.com", tags: [bridalParty, friends] },
    { first: "Maria", last: "Callahan", email: "maria@example.com", tags: [friends] },
  ],
  { city: "Melbourne" },
);
const priya = await house([{ first: "Priya", last: "Natarajan", email: "priya@example.com", tags: [friends] }], { plusOnes: 1 });
const tom = await house([{ first: "Tom", last: "Nguyen", email: "tom@example.com", tags: [friends] }], { plusOnes: 1 });
await house([{ first: "Grace", last: "Liu", email: "grace@example.com", tags: [bridalParty, friends] }]);
await house([
  { first: "Margaret", last: "Smith", tags: [family] },
  { first: "John", last: "Smith", tags: [family] },
]);
const ellie = await house([{ first: "Ellie", last: "Brooks", email: "ellie@example.com", tags: [friends] }]);

// responses
const now = new Date();
const respond = async (guestId: string, eventId: string, attending: boolean) =>
  db.insert(schema.eventResponses).values({ weddingId, guestId, eventId, attending, updatedAt: now });
const answer = async (questionId: string, guestId: string | null, householdId: string | null, value: string) =>
  db.insert(schema.answers).values({ id: newId(), weddingId, questionId, guestId, householdId, value, updatedAt: now });
const activity = async (householdId: string, note: string | null = null) =>
  db.insert(schema.rsvpActivity).values({ id: newId(), weddingId, householdId, source: "guest", kind: "first", note });

for (const g of jones.guests) {
  await respond(g, rehearsal, true);
  await respond(g, ceremony, true);
  await respond(g, reception, true);
}
await answer(meal, jones.guests[0], null, "beef");
await answer(meal, jones.guests[1], null, "fish");
await answer(meal, jones.guests[2], null, "veg");
await answer(dietary, jones.guests[0], null, '{"needs":[]}');
await answer(dietary, jones.guests[1], null, '{"needs":["coeliac"],"note":"Even crumbs make me sick, so please no shared fryer"}');
await answer(dietary, jones.guests[2], null, '{"needs":["vegetarian"]}');
await activity(jones.id, "Can't wait! Nathan is very excited about the dance floor.");

// Robert is in the wedding party (invited to the rehearsal); Maria isn't.
await respond(callahan.guests[0], rehearsal, true);
for (const g of callahan.guests) {
  await respond(g, ceremony, true);
  await respond(g, reception, true);
}
await answer(meal, callahan.guests[0], null, "beef");
await answer(meal, callahan.guests[1], null, "beef");
await answer(dietary, callahan.guests[0], null, '{"needs":[]}');
await answer(dietary, callahan.guests[1], null, '{"needs":["dairy_free","nut_allergy"],"note":"Anaphylactic to peanuts"}');
await activity(callahan.id);

await respond(ellie.guests[0], ceremony, false);
await respond(ellie.guests[0], reception, false);
await activity(ellie.id, "So sorry to miss it — we'll be overseas. Have the best day!");

const plusOne = newId();
await db.insert(schema.guests).values({ id: plusOne, weddingId, householdId: priya.id, firstName: "Dev", lastName: "Patel", isPlusOne: true, position: 1 });
for (const g of [priya.guests[0], plusOne]) {
  await respond(g, ceremony, true);
  await respond(g, reception, true);
}
await answer(meal, priya.guests[0], null, "veg");
await answer(meal, plusOne, null, "fish");
await activity(priya.id);
void tom;

// pages (opt-in: only these exist)
const page = async (position: number, type: schema.PageType, title: string, slug: string, body: string | null = null, visibility: schema.PageVisibility = "public") => {
  const id = newId();
  await db.insert(schema.pages).values({ id, weddingId, type, title, slug, body, position, visibility });
  return id;
};
await page(0, "home", "Home", "", "We're getting married in the Southern Highlands and we'd love you to be there.");
await page(1, "schedule", "Schedule", "schedule");
const faq = await page(2, "faq", "Q&A", "faq");
await db.insert(schema.pageItems).values([
  { id: newId(), weddingId, pageId: faq, title: "Is there parking?", body: "Yes — free parking at the vineyard.", position: 0 },
  { id: newId(), weddingId, pageId: faq, title: "Are children welcome?", body: "Yes! There's a kids' table and an earlier menu.", position: 1 },
]);
await page(3, "gifts", "Gift list", "gifts");
await page(4, "rsvp", "RSVP", "rsvp", null, "password");

// gifts
await db.insert(schema.giftItems).values([
  { id: newId(), weddingId, name: "Le Creuset casserole dish", storeName: "David Jones", url: "https://www.davidjones.com", priceCents: 54900, mostWanted: true, position: 0 },
  { id: newId(), weddingId, name: "Linen sheet set", storeName: "Bed Threads", priceCents: 34000, quantityWanted: 2, position: 1 },
]);
const fund = newId();
await db.insert(schema.cashFunds).values({
  id: fund,
  weddingId,
  name: "Honeymoon in Japan",
  description: "Ramen, onsen and too many train rides.",
  goalCents: 500000,
  paymentInstructions: "PayID: alex.sam@example.com",
});
await db.insert(schema.fundContributions).values({ id: newId(), weddingId, fundId: fund, giverName: "Grace Liu", amountCents: 20000, message: "For the onsen!", received: true });

// planning tools (host only)
await db.update(schema.weddings).set({ budgetCents: 4_000_000 }).where(eq(schema.weddings.id, weddingId));
const cat = async (position: number, name: string, estimateCents: number) => {
  const id = newId();
  await db.insert(schema.budgetCategories).values({ id, weddingId, name, estimateCents, position });
  return id;
};
const venueCat = await cat(0, "Venue", 1_500_000);
const cateringCat = await cat(1, "Catering & drinks", 1_200_000);
const photoCat = await cat(2, "Photography & video", 450_000);
const flowersCat = await cat(3, "Flowers & styling", 250_000);
await cat(4, "Attire & rings", 500_000);
const vendor = async (v: Omit<typeof schema.vendors.$inferInsert, "id" | "weddingId">) => {
  const id = newId();
  await db.insert(schema.vendors).values({ id, weddingId, ...v });
  return id;
};
const hartley = await vendor({ name: "Hartley Estate", categoryId: venueCat, status: "booked", quoteCents: 1_400_000, contactName: "Jo Hartley", phone: "02 4861 0000", website: "https://example.com" });
const cedar = await vendor({ name: "Cedar & Vine Catering", categoryId: cateringCat, status: "booked", quoteCents: 1_320_000, contactName: "Marco" });
const wild = await vendor({ name: "Wildbloom Florals", categoryId: flowersCat, status: "booked", quoteCents: 169_000 });
await vendor({ name: "Golden Hour Photography", categoryId: photoCat, status: "considering", quoteCents: 420_000, notes: "8 hours, second shooter, online gallery." });
await vendor({ name: "Lens & Light Studio", categoryId: photoCat, status: "considering", quoteCents: 380_000 });
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
await db.insert(schema.vendorPayments).values([
  { id: newId(), weddingId, vendorId: hartley, label: "Deposit", amountCents: 700_000, dueDate: inDays(-120), paidOn: inDays(-120) },
  { id: newId(), weddingId, vendorId: hartley, label: "Final balance", amountCents: 700_000, dueDate: inDays(14) },
  { id: newId(), weddingId, vendorId: cedar, label: "Deposit", amountCents: 330_000, dueDate: inDays(-60), paidOn: inDays(-58) },
  { id: newId(), weddingId, vendorId: cedar, label: "Progress payment", amountCents: 330_000, dueDate: inDays(9) },
  { id: newId(), weddingId, vendorId: cedar, label: "Final balance", amountCents: 660_000, dueDate: "2027-03-01" },
  { id: newId(), weddingId, vendorId: wild, label: "Full payment", amountCents: 169_000, dueDate: inDays(-2) },
]);
await db.insert(schema.tasks).values([
  { id: newId(), weddingId, title: "Book the venue", dueDate: inDays(-150), doneAt: new Date(Date.now() - 140 * 86_400_000) },
  { id: newId(), weddingId, title: "Book photographer", dueDate: inDays(3), assigneeId: userId },
  { id: newId(), weddingId, title: "Send save-the-dates", dueDate: inDays(5) },
  { id: newId(), weddingId, title: "Final menu tasting", dueDate: inDays(-1), notes: "Ask about the kids' menu." },
  { id: newId(), weddingId, title: "Lodge the Notice of Intended Marriage (at least one month before)", dueDate: "2026-12-13" },
  { id: newId(), weddingId, title: "Write vows and speeches", dueDate: "2027-02-13" },
]);
const table = async (position: number, name: string, capacity: number, notes: string | null = null) => {
  const id = newId();
  await db.insert(schema.seatingTables).values({ id, weddingId, name, capacity, notes, position });
  return id;
};
const head = await table(0, "Head table", 8, "Facing the room");
await table(1, "Table 1", 10);
await table(2, "Table 2", 10);
const seededGuests = await db.select().from(schema.guests).where(eq(schema.guests.weddingId, weddingId));
await db.insert(schema.seatAssignments).values(seededGuests.slice(0, 3).map((g) => ({ guestId: g.id, weddingId, tableId: head })));
const runItem = async (v: Omit<typeof schema.runSheetItems.$inferInsert, "id" | "weddingId">) => {
  const id = newId();
  await db.insert(schema.runSheetItems).values({ id, weddingId, ...v });
  return id;
};
await runItem({ time: "09:00", title: "Hair and makeup", location: "Bridal suite", who: "Wedding party" });
const ceremonyItem = await runItem({ time: "15:00", title: "Ceremony begins", location: "Garden lawn", who: "Celebrant, photographer" });
await runItem({ time: "15:45", title: "Group photos", location: "Vineyard rows", who: "Photographer — family list in notes", notes: "Immediate family first, then wedding party." });
const doorsItem = await runItem({ time: "18:00", title: "Reception doors open", location: "Barrel hall" });
const danceItem = await runItem({ time: "21:00", title: "First dance", who: "DJ" });
await db.insert(schema.songs).values([
  { id: newId(), weddingId, moment: "Walking down the aisle", title: "Canon in D", artist: "Pachelbel", position: 0 },
  { id: newId(), weddingId, moment: "First dance", title: "La Vie en rose", artist: "Louis Armstrong", position: 1 },
  { id: newId(), weddingId, title: "Macarena", artist: "Los del Río", doNotPlay: true, position: 2 },
]);

// helpers and their jobs on the run sheet (each helper's page is /helper/{token})
const helper = async (position: number, name: string, role: string | null, email: string | null, phone: string | null) => {
  const id = newId();
  await db.insert(schema.helpers).values({ id, weddingId, name, role, email, phone, token: newToken(), position });
  return id;
};
const rob = await helper(0, "Robert Callahan", "Best man", "rob@example.com", "0412 345 678");
const grace = await helper(1, "Grace Liu", "Bridesmaid", "grace@example.com", "0423 456 789");
const david = await helper(2, "David Jones", "Alex's dad", "david.jones@example.com", null);
const job = async (runSheetItemId: string, position: number, v: { title: string; notes?: string; startTime?: string; endTime?: string }, helperIds: string[]) => {
  const id = newId();
  await db.insert(schema.jobs).values({ id, weddingId, runSheetItemId, position, ...v });
  if (helperIds.length) await db.insert(schema.jobHelpers).values(helperIds.map((helperId) => ({ jobId: id, helperId })));
};
await job(ceremonyItem, 0, { title: "Put out the welcome sign and chair ribbons", startTime: "13:30", endTime: "14:15", notes: "Everything's in the two white tubs in Sam's car boot." }, [rob, david]);
await job(ceremonyItem, 1, { title: "Hand out the order of service", startTime: "14:30", endTime: "15:00", notes: "Programs are in the blue box by the entrance." }, [grace]);
await job(ceremonyItem, 2, { title: "Look after the rings", startTime: "14:00" }, [rob]);
await job(doorsItem, 0, { title: "Best man speech", startTime: "19:30", endTime: "19:40" }, [rob]);
await job(danceItem, 0, { title: "Hand the DJ the playlist", startTime: "20:45" }, [grace]);
await job(doorsItem, 1, { title: "Collect the gifts and cards", notes: "Take them to Alex's mum's car." }, []);

// guest list planning statuses (host only)
{
  const everyone = await db.select({ id: schema.guests.id }).from(schema.guests).where(eq(schema.guests.weddingId, weddingId));
  const pattern = ["coming", "coming", "coming", "maybe", "coming", "cant_come", "maybe", "coming"] as const;
  for (const [i, g] of everyone.entries()) {
    if (i < pattern.length) {
      await db
        .update(schema.guests)
        .set({ ceremonyStatus: pattern[i] === "cant_come" ? "maybe" : pattern[i], receptionStatus: pattern[i] })
        .where(eq(schema.guests.id, g.id));
    }
  }
  // One ceremony-only household so the demo shows both sections.
  const [h] = await db
    .insert(schema.households)
    .values({ id: newId(), weddingId, envelopeName: "Mr & Mrs Okafor", inviteToken: newToken() })
    .returning();
  for (const [position, firstName] of ["Grace", "Samuel"].entries()) {
    await db.insert(schema.guests).values({
      id: newId(),
      weddingId,
      householdId: h.id,
      firstName,
      lastName: "Okafor",
      invitedTo: "ceremony",
      ceremonyStatus: position === 0 ? "coming" : "maybe",
      position,
    });
  }
}

console.log("Seeded demo wedding /w/alex-and-sam — sign in as demo@example.com / wedding-demo (site password: bowral)");
