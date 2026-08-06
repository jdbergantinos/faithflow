import { NextResponse } from "next/server";
import { runWorkflows } from "@/lib/workflows/runner";

export const maxDuration = 60;

// Cron target (vercel.json). Vercel sends Authorization: Bearer CRON_SECRET.
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const result = await runWorkflows();
  return NextResponse.json(result);
}
