import { roleAtLeast } from "@faithflow/core";
import { createClient } from "@/lib/supabase/server";
import { getActiveChurch } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

function csvField(value: string | null): string {
  if (value === null || value === "") return "";
  // Neutralize spreadsheet formula injection: a cell starting with = + - @
  // (or tab/CR) executes as a formula when the CSV is opened in Excel.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET() {
  const active = await getActiveChurch();
  if (!active || !roleAtLeast(active.role, "staff")) {
    return new Response("Forbidden", { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: people } = await supabase
    .from("people")
    .select(
      "first_name, last_name, nickname, gender, birthdate, email, phone, member_status, marital_status, occupation, first_visit_date, joined_date",
    )
    .is("archived_at", null)
    .order("last_name")
    .limit(10000);

  const header =
    "first_name,last_name,nickname,gender,birthdate,email,phone,member_status,marital_status,occupation,first_visit_date,joined_date";
  const rows = (people ?? []).map((p) =>
    [
      p.first_name,
      p.last_name,
      p.nickname,
      p.gender,
      p.birthdate,
      p.email,
      p.phone,
      p.member_status,
      p.marital_status,
      p.occupation,
      p.first_visit_date,
      p.joined_date,
    ]
      .map((v) => csvField(v ?? null))
      .join(","),
  );

  // exports are a sensitive action (spec guardrails + DPA 2012)
  if (user) {
    await logAudit(supabase, {
      churchId: active.churchId,
      userId: user.id,
      action: "people.export",
      entity: "person",
      entityId: "-",
      details: { rows: rows.length },
    });
  }

  return new Response([header, ...rows].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": 'attachment; filename="people.csv"',
    },
  });
}
