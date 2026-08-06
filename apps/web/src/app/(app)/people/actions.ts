"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { normalizePhonePH } from "@faithflow/core";
import { requireRole } from "@/lib/auth";
import { peopleCapExceeded } from "@/lib/plan";
import { logAudit } from "@/lib/audit";

const personSchema = z.object({
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  nickname: z.string().trim().max(40).optional().or(z.literal("")),
  gender: z.enum(["male", "female"]).optional().or(z.literal("")),
  birthdate: z.iso.date().optional().or(z.literal("")),
  email: z.email().optional().or(z.literal("")),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  marital_status: z
    .enum(["single", "married", "widowed", "separated"])
    .optional()
    .or(z.literal("")),
  occupation: z.string().trim().max(120).optional().or(z.literal("")),
  member_status: z.enum(["visitor", "regular", "member", "inactive"]),
  household_role: z
    .enum(["head", "spouse", "child", "other"])
    .optional()
    .or(z.literal("")),
  first_visit_date: z.iso.date().optional().or(z.literal("")),
  joined_date: z.iso.date().optional().or(z.literal("")),
});

function parsePersonForm(formData: FormData) {
  return personSchema.safeParse({
    first_name: formData.get("first_name"),
    last_name: formData.get("last_name"),
    nickname: formData.get("nickname"),
    gender: formData.get("gender"),
    birthdate: formData.get("birthdate"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    marital_status: formData.get("marital_status"),
    occupation: formData.get("occupation"),
    member_status: formData.get("member_status") ?? "visitor",
    household_role: formData.get("household_role"),
    first_visit_date: formData.get("first_visit_date"),
    joined_date: formData.get("joined_date"),
  });
}

// Returns the row without church_id — inserts add it, updates never
// touch it (tenancy comes from the session, not the form).
function toRow(data: z.infer<typeof personSchema>) {
  return {
    first_name: data.first_name,
    last_name: data.last_name,
    nickname: data.nickname || null,
    gender: data.gender || null,
    birthdate: data.birthdate || null,
    email: data.email || null,
    phone: data.phone ? normalizePhonePH(data.phone) : null,
    marital_status: data.marital_status || null,
    occupation: data.occupation || null,
    member_status: data.member_status,
    household_role: data.household_role || null,
    first_visit_date: data.first_visit_date || null,
    joined_date: data.joined_date || null,
  };
}

export interface CreatePersonState {
  error?: "invalid" | "invalid-phone" | "generic";
  duplicates?: { id: string; name: string; phone: string | null }[];
  /** Plan people-cap hit — value is the cap (spec §6 tier limits). */
  capReached?: number;
}

export async function createPerson(
  _prev: CreatePersonState,
  formData: FormData,
): Promise<CreatePersonState> {
  const { supabase, churchId } = await requireRole("staff");

  const parsed = parsePersonForm(formData);
  if (!parsed.success) return { error: "invalid" };
  if (parsed.data.phone && !normalizePhonePH(parsed.data.phone)) {
    return { error: "invalid-phone" };
  }
  const row = toRow(parsed.data);

  const cap = await peopleCapExceeded(supabase, churchId);
  if (cap !== null) return { capReached: cap };

  // Duplicate check (same phone, or same first+last name) unless confirmed.
  if (formData.get("confirm") !== "1") {
    const filters = [
      `and(first_name.ilike.${escapeFilter(row.first_name)},last_name.ilike.${escapeFilter(row.last_name)})`,
    ];
    if (row.phone) filters.push(`phone.eq.${row.phone}`);
    const { data: dups } = await supabase
      .from("people")
      .select("id, first_name, last_name, phone")
      .is("archived_at", null)
      .or(filters.join(","))
      .limit(5);
    if (dups && dups.length > 0) {
      return {
        duplicates: dups.map((d) => ({
          id: d.id,
          name: `${d.first_name} ${d.last_name}`,
          phone: d.phone,
        })),
      };
    }
  }

  const { data: person, error } = await supabase
    .from("people")
    .insert({ church_id: churchId, ...row })
    .select("id")
    .single();
  if (error || !person) return { error: "generic" };

  revalidatePath("/people");
  redirect(`/people/${person.id}`);
}

/** PostgREST or() filters break on commas/parens — strip them from user input. */
function escapeFilter(value: string) {
  return value.replace(/[(),.]/g, " ").trim();
}

export async function updatePerson(personId: string, formData: FormData) {
  const { supabase } = await requireRole("staff");

  const parsed = parsePersonForm(formData);
  if (!parsed.success) redirect(`/people/${personId}?error=invalid`);
  if (parsed.data.phone && !normalizePhonePH(parsed.data.phone)) {
    redirect(`/people/${personId}?error=invalid-phone`);
  }

  const { error } = await supabase
    .from("people")
    .update(toRow(parsed.data))
    .eq("id", personId);
  if (error) redirect(`/people/${personId}?error=generic`);

  revalidatePath(`/people/${personId}`);
  revalidatePath("/people");
  redirect(`/people/${personId}?message=saved`);
}

export async function setArchived(personId: string, archived: boolean) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase
    .from("people")
    .update({ archived_at: archived ? new Date().toISOString() : null })
    .eq("id", personId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: archived ? "person.archive" : "person.unarchive",
    entity: "person",
    entityId: personId,
  });
  revalidatePath("/people");
  revalidatePath(`/people/${personId}`);
}

export async function assignHousehold(personId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const choice = String(formData.get("household_id") ?? "");
  const newName = String(formData.get("new_household_name") ?? "").trim();

  let householdId: string | null = null;
  if (choice === "__new__" && newName) {
    const { data: created } = await supabase
      .from("households")
      .insert({ church_id: churchId, name: newName })
      .select("id")
      .single();
    householdId = created?.id ?? null;
  } else if (choice && choice !== "__none__") {
    householdId = choice;
  }

  const role = String(formData.get("household_role") ?? "");
  await supabase
    .from("people")
    .update({
      household_id: householdId,
      household_role: (["head", "spouse", "child", "other"].includes(role)
        ? role
        : null) as "head" | "spouse" | "child" | "other" | null,
    })
    .eq("id", personId);
  revalidatePath(`/people/${personId}`);
  redirect(`/people/${personId}`);
}

export async function addNote(personId: string, formData: FormData) {
  const { supabase, churchId, user } = await requireRole("staff");

  const body = String(formData.get("body") ?? "").trim();
  if (!body || body.length > 5000) redirect(`/people/${personId}?error=invalid`);

  const visibility = String(formData.get("visibility") ?? "staff");
  const category = String(formData.get("category") ?? "general");

  await supabase.from("notes").insert({
    church_id: churchId,
    person_id: personId,
    author_user_id: user.id,
    body,
    visibility: (["staff", "leaders", "private"].includes(visibility)
      ? visibility
      : "staff") as "staff" | "leaders" | "private",
    category: (["pastoral", "prayer", "follow_up", "general"].includes(category)
      ? category
      : "general") as "pastoral" | "prayer" | "follow_up" | "general",
  });
  revalidatePath(`/people/${personId}`);
  redirect(`/people/${personId}`);
}

export async function deleteNote(personId: string, noteId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase.from("notes").delete().eq("id", noteId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "note.delete",
    entity: "note",
    entityId: noteId,
    details: { person_id: personId },
  });
  revalidatePath(`/people/${personId}`);
}

export async function addTag(personId: string, formData: FormData) {
  const { supabase, churchId } = await requireRole("staff");

  const name = String(formData.get("tag_name") ?? "").trim();
  if (!name || name.length > 60) redirect(`/people/${personId}?error=invalid`);

  // find-or-create in one race-free upsert (same pattern as the workflow
  // runner's add_tag step — keep the two in sync)
  const { data: tag } = await supabase
    .from("tags")
    .upsert({ church_id: churchId, name }, { onConflict: "church_id,name" })
    .select("id")
    .single();

  const tagId = tag?.id;
  if (tagId) {
    await supabase.from("person_tags").upsert({
      church_id: churchId,
      person_id: personId,
      tag_id: tagId,
    });
  }
  revalidatePath(`/people/${personId}`);
  redirect(`/people/${personId}`);
}

export async function removeTag(personId: string, tagId: string) {
  const { supabase } = await requireRole("staff");
  await supabase
    .from("person_tags")
    .delete()
    .eq("person_id", personId)
    .eq("tag_id", tagId);
  revalidatePath(`/people/${personId}`);
}

// ---------- portal invites ----------

export async function createInvite(personId: string) {
  const { supabase, churchId, user } = await requireRole("staff");

  // two UUIDs of entropy; the token IS the credential in the link
  const token =
    crypto.randomUUID().replace(/-/g, "") +
    crypto.randomUUID().replace(/-/g, "");
  const { error } = await supabase.from("member_invites").insert({
    church_id: churchId,
    person_id: personId,
    token,
    created_by: user.id,
  });
  if (error) redirect(`/people/${personId}?error=generic`);

  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "invite.create",
    entity: "person",
    entityId: personId,
  });
  revalidatePath(`/people/${personId}`);
  redirect(`/people/${personId}?message=invited`);
}

export async function revokeInvite(personId: string, inviteId: string) {
  const { supabase, churchId, user } = await requireRole("staff");
  await supabase.from("member_invites").delete().eq("id", inviteId);
  await logAudit(supabase, {
    churchId,
    userId: user.id,
    action: "invite.revoke",
    entity: "person",
    entityId: personId,
  });
  revalidatePath(`/people/${personId}`);
}

// ---------- CSV import ----------

export interface ImportState {
  done?: { ok: number; failed: number };
  error?: "empty" | "generic";
  capReached?: number;
}

/** Minimal CSV parser: handles quoted fields and commas inside quotes. */
function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((f) => f !== "")) rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

export async function importPeople(
  _prev: ImportState,
  formData: FormData,
): Promise<ImportState> {
  const { supabase, churchId } = await requireRole("staff");

  const csv = String(formData.get("csv") ?? "").trim();
  if (!csv) return { error: "empty" };

  const rows = parseCsv(csv);
  if (rows.length < 2) return { error: "empty" };

  const header = rows[0].map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name);
  const iFirst = idx("first_name");
  const iLast = idx("last_name");
  if (iFirst === -1 || iLast === -1) return { error: "generic" };
  const iEmail = idx("email");
  const iPhone = idx("phone");
  const iStatus = idx("member_status");

  let ok = 0;
  let failed = 0;
  const inserts = [];
  for (const row of rows.slice(1, 501)) {
    const first = row[iFirst]?.trim();
    const last = row[iLast]?.trim();
    // same limits as the manual form (personSchema)
    if (!first || !last || first.length > 80 || last.length > 80) {
      failed++;
      continue;
    }
    const rawStatus = iStatus >= 0 ? row[iStatus]?.trim().toLowerCase() : "";
    const status = ["visitor", "regular", "member", "inactive"].includes(
      rawStatus,
    )
      ? rawStatus
      : "visitor";
    const rawPhone = iPhone >= 0 ? row[iPhone]?.trim() : "";
    const rawEmail = (iEmail >= 0 && row[iEmail]?.trim()) || "";
    inserts.push({
      church_id: churchId,
      first_name: first,
      last_name: last,
      // silently drop malformed emails rather than failing the whole row
      email: z.email().safeParse(rawEmail).success ? rawEmail : null,
      phone: rawPhone ? normalizePhonePH(rawPhone) : null,
      member_status: status as "visitor" | "regular" | "member" | "inactive",
    });
  }

  if (inserts.length > 0) {
    const cap = await peopleCapExceeded(supabase, churchId, inserts.length);
    if (cap !== null) return { error: "generic", capReached: cap };
    const { error, data } = await supabase
      .from("people")
      .insert(inserts)
      .select("id");
    if (error) return { error: "generic" };
    ok = data?.length ?? 0;
  }

  revalidatePath("/people");
  return { done: { ok, failed } };
}
