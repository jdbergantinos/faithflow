"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function respond(token: string, accept: boolean) {
  const supabase = await createClient();
  const { error } = await supabase.rpc("respond_to_assignment", {
    p_token: token,
    p_accept: accept,
  });
  redirect(`/respond/${token}${error ? "?error=generic" : ""}`);
}
