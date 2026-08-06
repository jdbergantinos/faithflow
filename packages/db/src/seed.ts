// Seeds the demo church so every feature is instantly demoable (spec §9):
// Grace Fellowship Olongapo with 60 people, 6 groups, the default pathway
// (with progress), discipleship trees, and sample follow-up tasks.
// Events + service plan are appended when Phase 2/3 tables land.
//
// Usage: SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx packages/db/src/seed.ts

import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.");
  process.exit(1);
}

const admin = createClient<Database>(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DEMO = {
  email: "demo@faithflow.ph",
  password: "faithflow-demo-1234",
  church: {
    name: "Grace Fellowship Olongapo",
    slug: "grace-fellowship-olongapo",
    city: "Olongapo",
    province: "Zambales",
  },
};

const FIRST_NAMES = [
  "Juan", "Maria", "Jose", "Ana", "Pedro", "Luz", "Ramon", "Rosa", "Carlos",
  "Teresa", "Miguel", "Carmen", "Antonio", "Josefa", "Manuel", "Elena",
  "Francisco", "Cristina", "Ricardo", "Angelica", "Eduardo", "Marilou",
  "Roberto", "Divina", "Ernesto", "Lorna", "Danilo", "Evangeline", "Rodrigo",
  "Corazon", "Fernando", "Imelda", "Alfredo", "Remedios", "Arturo", "Gloria",
  "Vicente", "Aurora", "Salvador", "Erlinda", "Domingo", "Estrella", "Rogelio",
  "Milagros", "Armando", "Norma", "Renato", "Leticia", "Alberto", "Susana",
  "Marco", "Grace", "Joel", "Faith", "Nathan", "Joy", "Samuel", "Ruth",
  "David", "Esther",
];

const LAST_NAMES = [
  "Dela Cruz", "Santos", "Reyes", "Garcia", "Mendoza", "Bautista", "Ocampo",
  "Villanueva", "Ramos", "Aquino", "Castillo", "Flores", "Morales", "Torres",
  "Domingo", "Salazar", "Aguilar", "Navarro", "Mercado", "Santiago",
];

const STATUSES = ["visitor", "regular", "member", "inactive"] as const;

function statusFor(i: number): (typeof STATUSES)[number] {
  if (i < 8) return "visitor"; // 8 visitors
  if (i < 20) return "regular"; // 12 regulars
  if (i < 55) return "member"; // 35 members
  return "inactive"; // 5 inactive
}

const GROUPS: {
  name: string;
  type: "small_group" | "ministry" | "class" | "team";
  day: string;
}[] = [
  { name: "Kalayaan Small Group", type: "small_group", day: "wednesday" },
  { name: "Gordon Heights Small Group", type: "small_group", day: "thursday" },
  { name: "East Tapinac Small Group", type: "small_group", day: "friday" },
  { name: "Youth Ministry", type: "ministry", day: "saturday" },
  { name: "Worship Team", type: "team", day: "saturday" },
  { name: "New Believers Class", type: "class", day: "sunday" },
];

async function main() {
  const { data: existing } = await admin
    .from("churches")
    .select("id")
    .eq("slug", DEMO.church.slug)
    .maybeSingle();
  if (existing) {
    console.log(`Demo church already seeded (${existing.id}).`);
    await seedPhase2(existing.id);
    await seedPhase4(existing.id);
    return;
  }

  // demo owner login
  const { data: created, error: userErr } = await admin.auth.admin.createUser({
    email: DEMO.email,
    password: DEMO.password,
    email_confirm: true,
  });
  let userId = created?.user?.id;
  if (userErr) {
    const { data: list } = await admin.auth.admin.listUsers();
    userId = list?.users.find((u) => u.email === DEMO.email)?.id;
    if (!userId) throw userErr;
  }

  const { data: church, error: churchErr } = await admin
    .from("churches")
    .insert(DEMO.church)
    .select("id")
    .single();
  if (churchErr) throw churchErr;
  const churchId = church.id;

  const { error: memberErr } = await admin.from("church_memberships").insert({
    church_id: churchId,
    user_id: userId!,
    role: "owner",
    is_active: true,
  });
  if (memberErr) throw memberErr;

  // default pathway + milestone defs
  const { error: defaultsErr } = await admin.rpc("seed_church_defaults", {
    p_church_id: churchId,
  });
  if (defaultsErr) throw defaultsErr;

  // ---- 60 people ----
  const peopleRows = FIRST_NAMES.map((first, i) => ({
    church_id: churchId,
    first_name: first,
    last_name: LAST_NAMES[i % LAST_NAMES.length],
    gender: (i % 2 === 0 ? "male" : "female") as "male" | "female",
    phone: `+639${String(170000000 + i * 13579).slice(0, 9)}`,
    email: `${first.toLowerCase().replace(/\s/g, "")}.${i}@example.ph`,
    member_status: statusFor(i),
    first_visit_date: new Date(2025, (i * 7) % 12, (i % 27) + 1)
      .toISOString()
      .slice(0, 10),
  }));
  const { data: people, error: peopleErr } = await admin
    .from("people")
    .insert(peopleRows)
    .select("id, first_name, last_name");
  if (peopleErr) throw peopleErr;
  const ids = people.map((p) => p.id);

  // link the demo login to the first person
  await admin
    .from("church_memberships")
    .update({ person_id: ids[0] })
    .eq("church_id", churchId)
    .eq("user_id", userId!);

  // ---- 6 groups, leaders = members 20..25, ~8 members each ----
  const groupRows = GROUPS.map((g, gi) => ({
    church_id: churchId,
    name: g.name,
    type: g.type,
    meeting_day: g.day,
    meeting_time: "19:00",
    leader_person_id: ids[20 + gi],
  }));
  const { data: groups, error: groupErr } = await admin
    .from("groups")
    .insert(groupRows)
    .select("id, leader_person_id");
  if (groupErr) throw groupErr;

  const memberRows = groups.flatMap((g, gi) => [
    {
      church_id: churchId,
      group_id: g.id,
      person_id: g.leader_person_id!,
      role: "leader" as const,
    },
    ...Array.from({ length: 7 }, (_, j) => ({
      church_id: churchId,
      group_id: g.id,
      person_id: ids[(26 + gi * 7 + j) % 55],
      role: "member" as const,
    })),
  ]);
  // dedupe (person can land in the same group twice via modulo)
  const seen = new Set<string>();
  const uniqueMembers = memberRows.filter((m) => {
    const k = `${m.group_id}:${m.person_id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const { error: gmErr } = await admin.from("group_members").insert(uniqueMembers);
  if (gmErr) throw gmErr;

  // ---- meetings + attendance for the first small group ----
  const { data: meetings, error: meetErr } = await admin
    .from("group_meetings")
    .insert(
      [7, 14, 21].map((daysAgo) => ({
        church_id: churchId,
        group_id: groups[0].id,
        held_at: new Date(Date.now() - daysAgo * 86400_000).toISOString(),
      })),
    )
    .select("id");
  if (meetErr) throw meetErr;
  const firstGroupMembers = uniqueMembers
    .filter((m) => m.group_id === groups[0].id)
    .map((m) => m.person_id);
  await admin.from("attendance").insert(
    meetings.flatMap((m, mi) =>
      firstGroupMembers.slice(0, 6 - mi).map((pid) => ({
        church_id: churchId,
        person_id: pid,
        context_type: "group_meeting" as const,
        context_id: m.id,
      })),
    ),
  );

  // ---- milestones + pathway progress ----
  const { data: defs } = await admin
    .from("milestone_defs")
    .select("id, key")
    .eq("church_id", churchId);
  const defByKey = new Map((defs ?? []).map((d) => [d.key, d.id]));
  const { data: pathway } = await admin
    .from("pathways")
    .select("id, pathway_stages(id, sort_order)")
    .eq("church_id", churchId)
    .eq("is_default", true)
    .single();
  const stagesBySort = new Map(
    (pathway?.pathway_stages ?? []).map((s) => [s.sort_order, s.id]),
  );

  // members 8..54 are saved; 12..54 baptized; group members get "In a Group" etc.
  const milestoneRows = [];
  const progressRows = [];
  for (let i = 8; i < 55; i++) {
    milestoneRows.push({
      church_id: churchId,
      person_id: ids[i],
      milestone_def_id: defByKey.get("salvation")!,
      achieved_on: "2024-06-15",
    });
    let sort = 2;
    if (i >= 12) {
      milestoneRows.push({
        church_id: churchId,
        person_id: ids[i],
        milestone_def_id: defByKey.get("baptism")!,
        achieved_on: "2024-09-01",
      });
      sort = 3;
    }
    if (i >= 26 && i < 55) sort = 4; // in a group
    if (i >= 20 && i < 26) sort = 6; // group leaders → Leading
    progressRows.push({
      church_id: churchId,
      person_id: ids[i],
      pathway_id: pathway!.id,
      current_stage_id: stagesBySort.get(sort) ?? null,
    });
  }
  // visitors sit at Seeker
  for (let i = 0; i < 8; i++) {
    progressRows.push({
      church_id: churchId,
      person_id: ids[i],
      pathway_id: pathway!.id,
      current_stage_id: stagesBySort.get(1) ?? null,
    });
  }
  const { error: msErr } = await admin
    .from("person_milestones")
    .insert(milestoneRows);
  if (msErr) throw msErr;
  const { error: ppErr } = await admin
    .from("person_pathway_progress")
    .insert(progressRows);
  if (ppErr) throw ppErr;

  // ---- discipleship trees (3 generations) ----
  const relationships = [
    // Tree 1: leader 20 → leaders 21,22 → members
    { d: 20, m: 21 }, { d: 20, m: 22 },
    { d: 21, m: 26 }, { d: 21, m: 27 }, { d: 22, m: 28 }, { d: 22, m: 29 },
    { d: 26, m: 30 }, { d: 27, m: 31 },
    // Tree 2: leader 23 → 24,25 → members
    { d: 23, m: 24 }, { d: 23, m: 25 },
    { d: 24, m: 32 }, { d: 24, m: 33 }, { d: 25, m: 34 },
  ];
  const { error: relErr } = await admin.from("discipleship_relationships").insert(
    relationships.map((r) => ({
      church_id: churchId,
      discipler_id: ids[r.d],
      disciple_id: ids[r.m],
      started_at: "2025-01-15",
    })),
  );
  if (relErr) throw relErr;

  // ---- follow-up tasks ----
  const { data: ownerMembership } = await admin
    .from("church_memberships")
    .select("id")
    .eq("church_id", churchId)
    .eq("user_id", userId!)
    .single();
  await admin.from("follow_up_tasks").insert([
    {
      church_id: churchId,
      title: "Call first-time visitor",
      person_id: ids[1],
      assigned_to: ownerMembership?.id,
      due_date: new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10),
      source: "first_visit" as const,
    },
    {
      church_id: churchId,
      title: "Schedule baptism orientation",
      person_id: ids[9],
      assigned_to: ownerMembership?.id,
      due_date: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
    },
    {
      church_id: churchId,
      title: "Visit inactive family",
      person_id: ids[56],
      due_date: new Date(Date.now() - 86400_000).toISOString().slice(0, 10),
    },
  ]);

  await seedPhase2(churchId);
  await seedPhase4(churchId);

  console.log(
    `Seeded ${DEMO.church.name} (${churchId}): 60 people, 6 groups, pathway progress, ${relationships.length} discipleship links. Login: ${DEMO.email} / ${DEMO.password}`,
  );
}

// Phase 4 demo data: a few sermons so the public /c/[slug]/sermons feed
// and admin library show content. Idempotent top-up.
async function seedPhase4(churchId: string) {
  const { count } = await admin
    .from("sermons")
    .select("id", { count: "exact", head: true })
    .eq("church_id", churchId);
  if ((count ?? 0) > 0) {
    console.log("Phase 4 demo data already present.");
    return;
  }

  const daysAgo = (n: number) =>
    new Date(Date.now() - n * 86400_000).toISOString().slice(0, 10);

  const { error } = await admin.from("sermons").insert([
    {
      church_id: churchId,
      title: "The Heart of a Disciple-Maker",
      speaker: "Ptr. Danilo Reyes",
      preached_on: daysAgo(6),
      series: "Multiply",
      passage: "Matthew 28:18-20",
      video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      description:
        "What does it really mean to make disciples who make disciples?",
    },
    {
      church_id: churchId,
      title: "Grace That Sustains",
      speaker: "Ptr. Danilo Reyes",
      preached_on: daysAgo(13),
      series: "Multiply",
      passage: "2 Corinthians 12:9",
      video_url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    },
    {
      church_id: churchId,
      title: "A Church on Mission",
      speaker: "Ptr. Grace Santiago",
      preached_on: daysAgo(20),
      series: "Sent",
      passage: "Acts 1:8",
    },
  ]);
  if (error) throw error;

  console.log("Phase 4 demo data: 3 sermons.");
}

// Phase 2 demo data (2 events per spec §9, a serving team, a check-in
// session). Idempotent top-up so re-running the seed after Phase 2 works
// on an already-seeded church.
async function seedPhase2(churchId: string) {
  const { count } = await admin
    .from("events")
    .select("id", { count: "exact", head: true })
    .eq("church_id", churchId);
  if ((count ?? 0) > 0) {
    console.log("Phase 2 demo data already present.");
    return;
  }

  const in7days = new Date(Date.now() + 7 * 86400_000);
  const in21days = new Date(Date.now() + 21 * 86400_000);

  const { data: events, error: eventsErr } = await admin
    .from("events")
    .insert([
      {
        church_id: churchId,
        title: "Youth Night: Ablaze",
        description:
          "An evening of worship, games, and a message for the youth of Olongapo. Bring a friend!",
        location: "Grace Fellowship Main Hall",
        starts_at: new Date(in7days.setHours(18, 0, 0, 0)).toISOString(),
        capacity: 80,
        // multi-row inserts null-fill missing keys (no column default),
        // so price_cents must be explicit on every row
        price_cents: 0,
        visibility: "public" as const,
      },
      {
        church_id: churchId,
        title: "Marriage Enrichment Seminar",
        description: "A half-day seminar for couples. Lunch included.",
        location: "Fellowship Annex",
        starts_at: new Date(in21days.setHours(9, 0, 0, 0)).toISOString(),
        capacity: 30,
        price_cents: 25000, // ₱250 per seat, paid at the venue
        visibility: "public" as const,
      },
    ])
    .select("id, title");
  if (eventsErr) throw eventsErr;

  // a few guest registrations on the first event
  await admin.from("event_registrations").insert(
    ["Liza Manalo", "Ramil Bonifacio", "Krista Yap"].map((name, i) => ({
      church_id: churchId,
      event_id: events[0].id,
      guest_name: name,
      guest_phone: `+63918000000${i}`,
      quantity: i === 0 ? 2 : 1,
    })),
  );

  // serving team with positions
  const { data: team, error: teamErr } = await admin
    .from("teams")
    .insert({ church_id: churchId, name: "Welcome Team", ministry_area: "Hospitality" })
    .select("id")
    .single();
  if (teamErr) throw teamErr;
  await admin.from("team_positions").insert([
    { church_id: churchId, team_id: team.id, name: "Greeter" },
    { church_id: churchId, team_id: team.id, name: "Usher" },
  ]);

  console.log(
    `Phase 2 demo data: ${events.map((e) => e.title).join(", ")} + Welcome Team.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
