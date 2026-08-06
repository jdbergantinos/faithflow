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
import { getT, getLocale } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { signUp } from "../actions";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string }>;
}) {
  const params = await searchParams;
  const t = await getT();
  const locale = await getLocale();

  const messages: Record<string, string> = {
    "confirm-email": t.auth.confirmEmailSent,
  };
  const errors: Record<string, string> = {
    credentials: t.auth.invalidCredentials,
    generic: t.auth.genericError,
    terms: t.auth.mustAgree,
  };

  return (
    <Card>
      <CardHeader>
        <div className="mb-2 flex justify-end">
          <LanguageSwitcher current={locale} />
        </div>
        <CardTitle>{t.auth.signUpTitle}</CardTitle>
        <CardDescription>
          {t.auth.haveAccount}{" "}
          <Link href="/login" className="underline underline-offset-4">
            {t.auth.signIn}
          </Link>
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {params.message && messages[params.message] && (
          <Alert>
            <AlertDescription>{messages[params.message]}</AlertDescription>
          </Alert>
        )}
        {params.error && errors[params.error] && (
          <Alert variant="destructive">
            <AlertDescription>{errors[params.error]}</AlertDescription>
          </Alert>
        )}

        <form action={signUp} className="flex flex-col gap-4">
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
              minLength={8}
              required
            />
            <p className="text-xs text-muted-foreground">
              {t.auth.passwordHint}
            </p>
          </div>
          <label className="flex items-start gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              name="agree"
              value="on"
              className="mt-0.5 size-4 shrink-0"
              required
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
              .
            </span>
          </label>
          <Button type="submit" className="w-full">
            {t.auth.signUp}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
