import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { respond } from "./actions";

export const metadata: Metadata = { title: "Serving request" };

// One-tap volunteer accept/decline — the token in the URL is the only
// credential, so this page works logged-out (link arrives by SMS later).
export default async function RespondPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const { data } = await supabase.rpc("get_assignment_by_token", {
    p_token: token,
  });
  const assignment = data?.[0] ?? null;

  const accept = respond.bind(null, token, true);
  const decline = respond.bind(null, token, false);

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted/40 p-6">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>
            {assignment ? assignment.church_name : t.volunteers.respondTitle}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {!assignment ? (
            <p className="text-sm text-muted-foreground">
              {t.volunteers.invalidLink}
            </p>
          ) : (
            <>
              {sp.error && (
                <Alert variant="destructive">
                  <AlertDescription>{t.auth.genericError}</AlertDescription>
                </Alert>
              )}

              <p className="text-sm">
                {t.volunteers.respondQuestion(assignment.person_first_name)}
              </p>
              <div className="rounded-md border p-3 text-sm">
                <p className="font-medium">
                  {[assignment.team_name, assignment.position_name]
                    .filter(Boolean)
                    .join(" — ")}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-muted-foreground">
                  <CalendarDays className="size-4" />
                  {assignment.event_title
                    ? `${assignment.event_title} · ${formatDateTime(assignment.event_starts_at!)}`
                    : assignment.serve_on}
                </p>
              </div>

              {assignment.status === "accepted" ? (
                <Alert>
                  <AlertDescription>
                    {t.volunteers.respondedAccepted}
                  </AlertDescription>
                </Alert>
              ) : assignment.status === "declined" ? (
                <Alert>
                  <AlertDescription>
                    {t.volunteers.respondedDeclined}
                  </AlertDescription>
                </Alert>
              ) : (
                <div className="flex flex-col gap-2">
                  <form action={accept}>
                    <Button type="submit" className="w-full">
                      {t.volunteers.accept}
                    </Button>
                  </form>
                  <form action={decline}>
                    <Button type="submit" variant="outline" className="w-full">
                      {t.volunteers.decline}
                    </Button>
                  </form>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      <p className="mt-4 text-xs text-muted-foreground">
        {t.publicPage.poweredBy}
      </p>
    </div>
  );
}
