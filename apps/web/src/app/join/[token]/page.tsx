import type { Metadata } from "next";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/server";
import { t } from "@/lib/i18n";
import { acceptInvite, inviteSignUp } from "./actions";

export const metadata: Metadata = { title: "You're invited" };

const messages: Record<string, string> = {
  "confirm-email": t.auth.confirmEmailSent,
};
const errors: Record<string, string> = {
  terms: t.auth.mustAgree,
  credentials: t.auth.invalidCredentials,
  claim: t.join.claimError,
  generic: t.auth.genericError,
  rate: t.auth.tooManyRequests,
};

export default async function JoinPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { token } = await params;
  const sp = await searchParams;

  const supabase = await createClient();
  const [{ data: info }, { data: userData }] = await Promise.all([
    supabase.rpc("get_invite_info", { p_token: token }),
    supabase.auth.getUser(),
  ]);
  const invite = info?.[0];
  const user = userData?.user ?? null;

  return (
    <div className="flex min-h-svh flex-col items-center justify-center bg-muted/40 p-6">
      <main className="w-full max-w-md">
        <Card>
          {!invite ? (
            <CardContent className="p-8 text-center text-sm text-muted-foreground">
              {t.join.invalid}
            </CardContent>
          ) : (
            <>
              <CardHeader className="text-center">
                <CardTitle>{t.join.title(invite.church_name)}</CardTitle>
                <CardDescription>
                  {t.join.invitedAs(invite.first_name)}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {sp.message && messages[sp.message] && (
                  <Alert>
                    <AlertDescription>{messages[sp.message]}</AlertDescription>
                  </Alert>
                )}
                {sp.error && errors[sp.error] && (
                  <Alert variant="destructive">
                    <AlertDescription>{errors[sp.error]}</AlertDescription>
                  </Alert>
                )}

                {user ? (
                  <form
                    action={async () => {
                      "use server";
                      await acceptInvite(token);
                    }}
                    className="flex flex-col gap-2"
                  >
                    <Button type="submit" className="w-full">
                      {t.join.acceptAs(invite.church_name)}
                    </Button>
                    <p className="text-center text-xs text-muted-foreground">
                      {user.email}
                    </p>
                  </form>
                ) : (
                  <>
                    <form
                      action={inviteSignUp.bind(null, token)}
                      className="flex flex-col gap-4"
                    >
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="email">{t.auth.email}</Label>
                        <Input
                          id="email"
                          name="email"
                          type="email"
                          autoComplete="email"
                          required
                        />
                      </div>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor="password">{t.auth.password}</Label>
                        <Input
                          id="password"
                          name="password"
                          type="password"
                          autoComplete="new-password"
                          required
                        />
                        <p className="text-xs text-muted-foreground">
                          {t.auth.passwordHint}
                        </p>
                      </div>
                      <label className="flex items-start gap-2 text-xs">
                        <input
                          type="checkbox"
                          name="agree"
                          className="mt-0.5 size-4"
                        />
                        <span>
                          {t.auth.agreePrefix}{" "}
                          <Link
                            href="/legal/terms"
                            className="underline underline-offset-4"
                          >
                            {t.auth.termsLink}
                          </Link>{" "}
                          {t.auth.agreeAnd}{" "}
                          <Link
                            href="/legal/privacy"
                            className="underline underline-offset-4"
                          >
                            {t.auth.privacyLink}
                          </Link>
                        </span>
                      </label>
                      <Button type="submit" className="w-full">
                        {t.auth.signUp}
                      </Button>
                    </form>
                    <p className="text-center text-sm text-muted-foreground">
                      {t.join.haveAccount}{" "}
                      <Link
                        href={`/login?next=${encodeURIComponent(`/join/${token}`)}`}
                        className="underline underline-offset-4"
                      >
                        {t.auth.signIn}
                      </Link>
                    </p>
                  </>
                )}

              </CardContent>
            </>
          )}
        </Card>
      </main>
    </div>
  );
}
