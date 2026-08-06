import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { KioskClient } from "./kiosk-client";

export default async function KioskPage({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { supabase } = await requireRole("volunteer");
  const { sessionId } = await params;

  const { data: session } = await supabase
    .from("checkin_sessions")
    .select("id, name, ends_at, security_codes")
    .eq("id", sessionId)
    .maybeSingle();

  if (!session || session.ends_at !== null) notFound();

  return <KioskClient sessionId={session.id} sessionName={session.name} />;
}
