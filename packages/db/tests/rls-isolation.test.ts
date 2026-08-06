// Cross-tenant RLS isolation tests (spec §9: mandatory for every table).
// Runs against a real Supabase instance; skips when env vars are absent.
//
// Required env (e.g. in packages/db/.env):
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "../src/database.types";

const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const hasEnv = Boolean(url && anonKey && serviceKey);

const run = Date.now();
const password = "rls-test-password-1234";

interface Tenant {
  client: SupabaseClient<Database>;
  userId: string;
  churchId: string;
  email: string;
}

let admin: SupabaseClient<Database>;
let a: Tenant;
let b: Tenant;

// Track created ids the moment they exist, not via the tenant objects:
// when makeTenant fails partway, the tenant is never assigned and a
// cleanup that only looks at tenants leaks the church (this happened —
// a stray rls-test church survived in the live DB until 2026-07-12).
const createdUserIds: string[] = [];
const createdChurchIds: string[] = [];

async function makeTenant(label: string): Promise<Tenant> {
  const email = `rls-${label}-${run}@test.faithflow.ph`;
  const { data: created, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const userId = created.user.id;
  createdUserIds.push(userId);

  const client = createClient<Database>(url!, anonKey!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { error: signInErr } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (signInErr) throw signInErr;

  const { data: churchId, error: rpcErr } = await client.rpc("create_church", {
    p_name: `RLS Test Church ${label.toUpperCase()} ${run}`,
    p_slug: `rls-test-${label}-${run}`,
  });
  if (rpcErr) throw rpcErr;
  createdChurchIds.push(churchId as string);

  // re-sign-in so the access token picks up the church_id claim from the hook
  await client.auth.signOut();
  const { error: reErr } = await client.auth.signInWithPassword({
    email,
    password,
  });
  if (reErr) throw reErr;

  return { client, userId, churchId: churchId as string, email };
}

describe.skipIf(!hasEnv)("cross-tenant RLS isolation", () => {
  beforeAll(async () => {
    admin = createClient<Database>(url!, serviceKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    a = await makeTenant("a");
    b = await makeTenant("b");
  }, 60_000);

  afterAll(async () => {
    if (!admin) return;

    // Fail loudly: a silent delete error is how the original leak
    // survived (church delete failed pre-cascade, user delete succeeded).
    for (const churchId of createdChurchIds) {
      const { error } = await admin.from("churches").delete().eq("id", churchId);
      if (error) {
        throw new Error(`cleanup: church ${churchId}: ${error.message}`);
      }
    }
    for (const userId of createdUserIds) {
      const { error } = await admin.auth.admin.deleteUser(userId);
      if (error) {
        throw new Error(`cleanup: user ${userId}: ${error.message}`);
      }
    }

    // Sweep strays from earlier crashed runs. Ours are gone by now, so
    // anything still matching is stale. (Assumes one runner at a time —
    // fine for a solo project; revisit if tests ever run concurrently.)
    const { data: staleChurches } = await admin
      .from("churches")
      .select("id")
      .like("slug", "rls-test-%");
    for (const c of staleChurches ?? []) {
      await admin.from("churches").delete().eq("id", c.id);
    }
    const { data: userPage } = await admin.auth.admin.listUsers({
      perPage: 200,
    });
    for (const u of userPage?.users ?? []) {
      if (u.email?.startsWith("rls-") && u.email.endsWith("@test.faithflow.ph")) {
        await admin.auth.admin.deleteUser(u.id);
      }
    }
  }, 60_000);

  it("a member sees their own church", async () => {
    const { data } = await a.client
      .from("churches")
      .select("id")
      .eq("id", a.churchId);
    expect(data).toHaveLength(1);
  });

  it("church A cannot read church B's row", async () => {
    const { data } = await a.client
      .from("churches")
      .select("id")
      .eq("id", b.churchId);
    expect(data).toHaveLength(0);
  });

  it("church A cannot read church B's memberships", async () => {
    const { data } = await a.client
      .from("church_memberships")
      .select("id")
      .eq("church_id", b.churchId);
    expect(data).toHaveLength(0);
  });

  it("church A cannot update church B", async () => {
    await a.client
      .from("churches")
      .update({ name: "hacked" })
      .eq("id", b.churchId);
    const { data } = await admin
      .from("churches")
      .select("name")
      .eq("id", b.churchId)
      .single();
    expect(data?.name).not.toBe("hacked");
  });

  it("church A cannot insert a membership into church B", async () => {
    const { error } = await a.client.from("church_memberships").insert({
      church_id: b.churchId,
      user_id: a.userId,
      role: "admin",
    });
    expect(error).not.toBeNull();
  });

  it("staff can insert a person in their own church only", async () => {
    const { data: person, error } = await a.client
      .from("people")
      .insert({
        church_id: a.churchId,
        first_name: "Juan",
        last_name: "Dela Cruz",
      })
      .select("id")
      .single();
    expect(error).toBeNull();
    expect(person).not.toBeNull();

    const { error: crossErr } = await b.client.from("people").insert({
      church_id: a.churchId,
      first_name: "Intruder",
      last_name: "User",
    });
    expect(crossErr).not.toBeNull();
  });

  it("church B cannot read church A's people", async () => {
    const { data } = await b.client
      .from("people")
      .select("id")
      .eq("church_id", a.churchId);
    expect(data).toHaveLength(0);
  });

  it("private notes are author-only even within the same church", async () => {
    const { data: person } = await a.client
      .from("people")
      .select("id")
      .limit(1)
      .single();
    const {
      data: { user: userA },
    } = await a.client.auth.getUser();

    const { error } = await a.client.from("notes").insert({
      church_id: a.churchId,
      person_id: person!.id,
      author_user_id: userA!.id,
      body: "private pastoral note",
      visibility: "private",
    });
    expect(error).toBeNull();

    // Author sees it…
    const { data: mine } = await a.client
      .from("notes")
      .select("id")
      .eq("person_id", person!.id);
    expect(mine).toHaveLength(1);

    // …other churches see nothing at all.
    const { data: theirs } = await b.client
      .from("notes")
      .select("id")
      .eq("person_id", person!.id);
    expect(theirs).toHaveLength(0);
  });

  it("groups are isolated between churches", async () => {
    const { data: group, error } = await a.client
      .from("groups")
      .insert({ church_id: a.churchId, name: "Test Small Group" })
      .select("id")
      .single();
    expect(error).toBeNull();

    const { data: crossRead } = await b.client
      .from("groups")
      .select("id")
      .eq("id", group!.id);
    expect(crossRead).toHaveLength(0);

    const { error: crossInsert } = await b.client.from("group_members").insert({
      church_id: a.churchId,
      group_id: group!.id,
      person_id: b.userId, // any uuid — must fail on RLS before FK matters
    });
    expect(crossInsert).not.toBeNull();
  });

  it("default pathway is seeded per church and isolated", async () => {
    const { data: mine } = await a.client
      .from("pathways")
      .select("id, church_id")
      .eq("is_default", true);
    expect(mine).toHaveLength(1);
    expect(mine![0].church_id).toBe(a.churchId);

    const { data: theirs } = await b.client
      .from("pathways")
      .select("id")
      .eq("church_id", a.churchId);
    expect(theirs).toHaveLength(0);
  });

  it("follow-up tasks are isolated between churches", async () => {
    const { data: task, error } = await a.client
      .from("follow_up_tasks")
      .insert({ church_id: a.churchId, title: "Call visitor" })
      .select("id")
      .single();
    expect(error).toBeNull();

    const { data: crossRead } = await b.client
      .from("follow_up_tasks")
      .select("id")
      .eq("id", task!.id);
    expect(crossRead).toHaveLength(0);
  });

  it("events are isolated; anon registers only via the RPC", async () => {
    const { data: event, error } = await a.client
      .from("events")
      .insert({
        church_id: a.churchId,
        title: "RLS Test Event",
        starts_at: new Date(Date.now() + 86400_000).toISOString(),
        capacity: 2,
      })
      .select("id")
      .single();
    expect(error).toBeNull();

    const { data: crossRead } = await b.client
      .from("events")
      .select("id")
      .eq("id", event!.id);
    expect(crossRead).toHaveLength(0);

    // anon cannot insert registrations directly…
    const anon = createClient<Database>(url!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: directErr } = await anon.from("event_registrations").insert({
      church_id: a.churchId,
      event_id: event!.id,
      guest_name: "Sneaky Guest",
    });
    expect(directErr).not.toBeNull();

    // …but the public RPC works and respects capacity → waitlist
    const { data: s1 } = await anon.rpc("register_for_event", {
      p_event_id: event!.id,
      p_name: "Guest One",
      p_quantity: 2,
    });
    expect(s1).toBe("confirmed");
    const { data: s2 } = await anon.rpc("register_for_event", {
      p_event_id: event!.id,
      p_name: "Guest Two",
    });
    expect(s2).toBe("waitlist");
  });

  it("check-ins are isolated and idempotent by client_uuid", async () => {
    const { data: session } = await a.client
      .from("checkin_sessions")
      .insert({ church_id: a.churchId, name: "RLS Test Session" })
      .select("id")
      .single();
    const { data: person } = await a.client
      .from("people")
      .select("id")
      .limit(1)
      .single();

    const clientUuid = crypto.randomUUID();
    const { data: first } = await a.client.rpc("checkin_person", {
      p_session_id: session!.id,
      p_person_id: person!.id,
      p_client_uuid: clientUuid,
    });
    expect(first?.[0]?.already).toBe(false);

    // offline-queue retry with the same client uuid → no duplicate
    const { data: retry } = await a.client.rpc("checkin_person", {
      p_session_id: session!.id,
      p_person_id: person!.id,
      p_client_uuid: clientUuid,
    });
    expect(retry?.[0]?.already).toBe(true);
    expect(retry?.[0]?.checkin_id).toBe(first?.[0]?.checkin_id);

    const { data: crossRead } = await b.client
      .from("checkins")
      .select("id")
      .eq("session_id", session!.id);
    expect(crossRead).toHaveLength(0);
  });

  it("volunteer assignments are isolated; token respond works anonymously", async () => {
    const { data: team } = await a.client
      .from("teams")
      .insert({ church_id: a.churchId, name: "RLS Test Team" })
      .select("id")
      .single();
    const { data: person } = await a.client
      .from("people")
      .select("id")
      .limit(1)
      .single();

    const { data: assignment, error } = await a.client
      .from("volunteer_assignments")
      .insert({
        church_id: a.churchId,
        team_id: team!.id,
        person_id: person!.id,
        serve_on: new Date(Date.now() + 7 * 86400_000)
          .toISOString()
          .slice(0, 10),
      })
      .select("id, respond_token")
      .single();
    expect(error).toBeNull();

    const { data: crossRead } = await b.client
      .from("volunteer_assignments")
      .select("id")
      .eq("id", assignment!.id);
    expect(crossRead).toHaveLength(0);

    const anon = createClient<Database>(url!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: respondErr } = await anon.rpc("respond_to_assignment", {
      p_token: assignment!.respond_token,
      p_accept: true,
    });
    expect(respondErr).toBeNull();

    const { data: updated } = await a.client
      .from("volunteer_assignments")
      .select("status")
      .eq("id", assignment!.id)
      .single();
    expect(updated?.status).toBe("accepted");
  });

  it("giving is isolated; default funds are seeded per church", async () => {
    // create_church seeds default funds
    const { data: myFunds } = await a.client
      .from("funds")
      .select("id, is_default");
    expect((myFunds ?? []).length).toBeGreaterThan(0);

    const { data: donation, error } = await a.client
      .from("donations")
      .insert({
        church_id: a.churchId,
        fund_id: myFunds![0].id,
        amount_cents: 50000,
        method: "cash",
        source: "batch",
      })
      .select("id")
      .single();
    expect(error).toBeNull();

    const { data: crossRead } = await b.client
      .from("donations")
      .select("id")
      .eq("id", donation!.id);
    expect(crossRead).toHaveLength(0);

    // cross-tenant fund reference must fail even with own church_id
    const { error: crossFund } = await b.client.from("donations").insert({
      church_id: b.churchId,
      fund_id: myFunds![0].id,
      amount_cents: 100,
      method: "cash",
    });
    expect(crossFund).not.toBeNull();
  });

  it("workflows enqueue runs via DB trigger and stay isolated", async () => {
    const { data: workflow } = await a.client
      .from("workflows")
      .insert({
        church_id: a.churchId,
        name: "RLS Test Visitor Flow",
        trigger_type: "person_created",
      })
      .select("id")
      .single();

    const { data: person } = await a.client
      .from("people")
      .insert({
        church_id: a.churchId,
        first_name: "Trigger",
        last_name: "Test",
      })
      .select("id")
      .single();

    const { data: runs } = await a.client
      .from("workflow_runs")
      .select("id")
      .eq("workflow_id", workflow!.id)
      .eq("person_id", person!.id);
    expect(runs).toHaveLength(1);

    const { data: crossRead } = await b.client
      .from("workflow_runs")
      .select("id")
      .eq("workflow_id", workflow!.id);
    expect(crossRead).toHaveLength(0);
  });

  it("anon client sees nothing", async () => {
    const anon = createClient<Database>(url!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await anon.from("churches").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("announcements are isolated between churches", async () => {
    const { error } = await a.client.from("announcements").insert({
      church_id: a.churchId,
      title: "RLS Test Announcement",
      body: "Hello church A",
    });
    expect(error).toBeNull();

    const { data: mine } = await a.client.from("announcements").select("id");
    expect((mine ?? []).length).toBeGreaterThan(0);

    const { data: theirs } = await b.client
      .from("announcements")
      .select("id")
      .eq("church_id", a.churchId);
    expect(theirs).toHaveLength(0);
  });

  it("directory is opt-in only and church-scoped; join flow works end to end", async () => {
    // Link tenant A's login to a person record (the portal linkage).
    const { data: personA } = await a.client
      .from("people")
      .insert({
        church_id: a.churchId,
        first_name: "Portal",
        last_name: "UserA",
        directory_visible: true,
      })
      .select("id")
      .single();
    await admin
      .from("church_memberships")
      .update({ person_id: personA!.id })
      .eq("user_id", a.userId)
      .eq("church_id", a.churchId);

    // A person who did NOT opt in must never appear.
    await a.client.from("people").insert({
      church_id: a.churchId,
      first_name: "Hidden",
      last_name: "PersonA",
      directory_visible: false,
    });

    const { data: dirA } = await a.client.rpc("get_member_directory");
    expect((dirA ?? []).some((p) => p.first_name === "Portal")).toBe(true);
    expect((dirA ?? []).some((p) => p.first_name === "Hidden")).toBe(false);

    // Church B's directory never contains church A's people.
    const { data: dirB } = await b.client.rpc("get_member_directory");
    expect((dirB ?? []).some((p) => p.last_name === "UserA")).toBe(false);

    // Open-group browsing + request-to-join + approval.
    const { data: openGroup } = await a.client
      .from("groups")
      .insert({ church_id: a.churchId, name: "RLS Browse Group", is_open: true })
      .select("id")
      .single();

    const { data: browse } = await a.client.rpc("get_open_groups");
    expect((browse ?? []).some((g) => g.id === openGroup!.id)).toBe(true);

    const { data: status, error: joinErr } = await a.client.rpc(
      "request_group_join",
      { p_group_id: openGroup!.id },
    );
    expect(joinErr).toBeNull();
    expect(status).toBe("pending");

    // B cannot see A's join requests.
    const { data: reqB } = await b.client
      .from("group_join_requests")
      .select("id")
      .eq("group_id", openGroup!.id);
    expect(reqB).toHaveLength(0);

    // Staff approves → membership created + requester notified.
    const { data: reqA } = await a.client
      .from("group_join_requests")
      .select("id")
      .eq("group_id", openGroup!.id)
      .eq("status", "pending")
      .single();
    const { error: respondErr } = await a.client.rpc("respond_group_join", {
      p_request_id: reqA!.id,
      p_approve: true,
    });
    expect(respondErr).toBeNull();

    const { data: gm } = await a.client
      .from("group_members")
      .select("id")
      .eq("group_id", openGroup!.id)
      .eq("person_id", personA!.id);
    expect(gm).toHaveLength(1);

    const { data: notifsA } = await a.client
      .from("notifications")
      .select("id, type");
    expect((notifsA ?? []).some((n) => n.type === "join_approved")).toBe(true);

    // B cannot read A's notifications.
    const { data: notifsB } = await b.client
      .from("notifications")
      .select("id")
      .eq("church_id", a.churchId);
    expect(notifsB).toHaveLength(0);
  });

  it("member invites are isolated, single-use, and link the person on claim", async () => {
    const { data: invitee } = await a.client
      .from("people")
      .insert({ church_id: a.churchId, first_name: "Invited", last_name: "Member" })
      .select("id")
      .single();

    const token = `rls-invite-${run}-${crypto.randomUUID()}`;
    const { error: invErr } = await a.client.from("member_invites").insert({
      church_id: a.churchId,
      person_id: invitee!.id,
      token,
    });
    expect(invErr).toBeNull();

    // other churches can't see the invite row
    const { data: crossRead } = await b.client
      .from("member_invites")
      .select("id")
      .eq("church_id", a.churchId);
    expect(crossRead).toHaveLength(0);

    // anon can resolve the landing-page info from the token
    const anon = createClient<Database>(url!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: info } = await anon.rpc("get_invite_info", { p_token: token });
    expect(info?.[0]?.first_name).toBe("Invited");

    // a brand-new login claims it → membership with person link
    const email = `rls-claim-${run}@test.faithflow.ph`;
    const { data: newUser, error: nuErr } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    expect(nuErr).toBeNull();
    createdUserIds.push(newUser!.user.id);

    const claimer = createClient<Database>(url!, anonKey!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    await claimer.auth.signInWithPassword({ email, password });
    const { data: churchId, error: claimErr } = await claimer.rpc(
      "claim_invite",
      { p_token: token },
    );
    expect(claimErr).toBeNull();
    expect(churchId).toBe(a.churchId);

    const { data: membership } = await admin
      .from("church_memberships")
      .select("person_id, role, is_active")
      .eq("user_id", newUser!.user.id)
      .eq("church_id", a.churchId)
      .single();
    expect(membership?.person_id).toBe(invitee!.id);
    expect(membership?.role).toBe("member");
    expect(membership?.is_active).toBe(true);

    // single-use: a second claim of the same token fails
    const { error: reclaimErr } = await claimer.rpc("claim_invite", {
      p_token: token,
    });
    expect(reclaimErr).not.toBeNull();
  });

  it("member↔staff inbox threads are private and tenant-isolated", async () => {
    // tenant A's login was linked to a person in the directory test
    const { data: myPerson } = await admin
      .from("church_memberships")
      .select("person_id")
      .eq("user_id", a.userId)
      .eq("church_id", a.churchId)
      .single();

    const { data: convo, error: convoErr } = await a.client
      .from("conversations")
      .insert({
        church_id: a.churchId,
        person_id: myPerson!.person_id!,
        subject: "RLS Test Prayer Request",
        category: "prayer",
      })
      .select("id")
      .single();
    expect(convoErr).toBeNull();

    const { error: msgErr } = await a.client
      .from("conversation_messages")
      .insert({
        church_id: a.churchId,
        conversation_id: convo!.id,
        sender: "member",
        sender_user_id: a.userId,
        body: "Please pray for my family.",
      });
    expect(msgErr).toBeNull();

    // church B sees neither the thread nor its messages
    const { data: crossConvo } = await b.client
      .from("conversations")
      .select("id")
      .eq("church_id", a.churchId);
    expect(crossConvo).toHaveLength(0);
    const { data: crossMsg } = await b.client
      .from("conversation_messages")
      .select("id")
      .eq("conversation_id", convo!.id);
    expect(crossMsg).toHaveLength(0);

    // B cannot inject a message into A's thread even with matching ids
    const { error: injectErr } = await b.client
      .from("conversation_messages")
      .insert({
        church_id: a.churchId,
        conversation_id: convo!.id,
        sender: "member",
        body: "intruder",
      });
    expect(injectErr).not.toBeNull();

    // staff (owner of A) replies; the message trigger bumps the thread
    const { error: replyErr } = await a.client
      .from("conversation_messages")
      .insert({
        church_id: a.churchId,
        conversation_id: convo!.id,
        sender: "staff",
        sender_user_id: a.userId,
        body: "Praying with you!",
      });
    expect(replyErr).toBeNull();

    const { data: thread } = await a.client
      .from("conversation_messages")
      .select("sender")
      .eq("conversation_id", convo!.id);
    expect(thread).toHaveLength(2);
  });

  it("sermon watch progress is private to the member", async () => {
    // A's login is linked to a person by the directory test above.
    const { data: sermon } = await a.client
      .from("sermons")
      .insert({ church_id: a.churchId, title: "RLS Test Sermon" })
      .select("id")
      .single();
    const { data: me } = await a.client.rpc("my_person_id");

    const { error } = await a.client.from("sermon_progress").insert({
      church_id: a.churchId,
      person_id: me as unknown as string,
      sermon_id: sermon!.id,
      position_seconds: 120,
    });
    expect(error).toBeNull();

    const { data: mine } = await a.client
      .from("sermon_progress")
      .select("position_seconds")
      .eq("sermon_id", sermon!.id);
    expect(mine?.[0]?.position_seconds).toBe(120);

    // church B cannot read A's watch progress
    const { data: theirs } = await b.client
      .from("sermon_progress")
      .select("id")
      .eq("sermon_id", sermon!.id);
    expect(theirs).toHaveLength(0);
  });

  it("member RSVP respects capacity/waitlist, is isolated, and cancels", async () => {
    const { data: ev } = await a.client
      .from("events")
      .insert({
        church_id: a.churchId,
        title: "RLS RSVP Event",
        starts_at: new Date(Date.now() + 86400_000).toISOString(),
        capacity: 1,
        visibility: "members",
      })
      .select("id")
      .single();

    // fill the single seat with a guest (staff insert)
    await a.client.from("event_registrations").insert({
      church_id: a.churchId,
      event_id: ev!.id,
      guest_name: "Seat Filler",
      status: "confirmed",
    });

    // A's linked member RSVPs → waitlist (capacity full)
    const { data: status, error } = await a.client.rpc("rsvp_to_event", {
      p_event_id: ev!.id,
    });
    expect(error).toBeNull();
    expect(status).toBe("waitlist");

    // A sees their own registration; B sees nothing
    const { data: mine } = await a.client
      .from("event_registrations")
      .select("status")
      .eq("event_id", ev!.id)
      .not("person_id", "is", null);
    expect(mine?.[0]?.status).toBe("waitlist");
    const { data: crossRead } = await b.client
      .from("event_registrations")
      .select("id")
      .eq("event_id", ev!.id);
    expect(crossRead).toHaveLength(0);

    // cancel
    await a.client.rpc("cancel_rsvp", { p_event_id: ev!.id });
    const { data: afterCancel } = await a.client
      .from("event_registrations")
      .select("status")
      .eq("event_id", ev!.id)
      .not("person_id", "is", null);
    expect(afterCancel?.[0]?.status).toBe("cancelled");
  });

  it("pledge campaigns, pledges and recurring gifts are church-isolated", async () => {
    const { data: campaign, error: cErr } = await a.client
      .from("pledge_campaigns")
      .insert({
        church_id: a.churchId,
        name: "RLS Building Fund",
        goal_cents: 50_000_000,
        starts_on: "2026-01-01",
        ends_on: "2026-12-31",
      })
      .select("id")
      .single();
    expect(cErr).toBeNull();

    const { data: person } = await a.client
      .from("people")
      .insert({ church_id: a.churchId, first_name: "Pledger", last_name: "Test" })
      .select("id")
      .single();
    await a.client.from("pledges").insert({
      church_id: a.churchId,
      campaign_id: campaign!.id,
      person_id: person!.id,
      amount_cents: 100_000,
    });
    const { data: funds } = await a.client.from("funds").select("id").limit(1);
    await a.client.from("recurring_gifts").insert({
      church_id: a.churchId,
      person_id: person!.id,
      fund_id: funds![0].id,
      amount_cents: 50_000,
      interval: "monthly",
    });

    // church B sees none of it
    const { data: cB } = await b.client
      .from("pledge_campaigns")
      .select("id")
      .eq("church_id", a.churchId);
    expect(cB).toHaveLength(0);
    const { data: pB } = await b.client
      .from("pledges")
      .select("id")
      .eq("campaign_id", campaign!.id);
    expect(pB).toHaveLength(0);
    const { data: rB } = await b.client
      .from("recurring_gifts")
      .select("id")
      .eq("church_id", a.churchId);
    expect(rB).toHaveLength(0);
  });

  it("prayer wall is church-scoped and pray_count tracks reactions", async () => {
    const { data: me } = await a.client.rpc("my_person_id");
    const { data: pr } = await a.client
      .from("prayer_requests")
      .insert({
        church_id: a.churchId,
        person_id: me as unknown as string,
        body: "Please pray for my family.",
        visibility: "church",
      })
      .select("id, pray_count")
      .single();
    expect(pr?.pray_count).toBe(0);

    // reacting bumps the denormalized count via trigger
    await a.client.from("prayer_reactions").insert({
      church_id: a.churchId,
      prayer_id: pr!.id,
      person_id: me as unknown as string,
    });
    const { data: after } = await a.client
      .from("prayer_requests")
      .select("pray_count")
      .eq("id", pr!.id)
      .single();
    expect(after?.pray_count).toBe(1);

    // church B sees neither the request nor the reactions
    const { data: bView } = await b.client
      .from("prayer_requests")
      .select("id")
      .eq("church_id", a.churchId);
    expect(bView).toHaveLength(0);
    const { data: bReact } = await b.client
      .from("prayer_reactions")
      .select("id")
      .eq("prayer_id", pr!.id);
    expect(bReact).toHaveLength(0);
  });
});

if (!hasEnv) {
  describe("cross-tenant RLS isolation (skipped)", () => {
    it.skip("set SUPABASE_URL / SUPABASE_ANON_KEY / SUPABASE_SERVICE_ROLE_KEY to run", () => {});
  });
}
