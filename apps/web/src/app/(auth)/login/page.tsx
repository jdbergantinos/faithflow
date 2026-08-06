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
import { Separator } from "@/components/ui/separator";
import { getT, getLocale } from "@/lib/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { sendMagicLink, signIn } from "../actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next ?? "";
  const t = await getT();
  const locale = await getLocale();

  const messages: Record<string, string> = {
    "magic-link-sent": t.auth.magicLinkSent,
  };
  const errors: Record<string, string> = {
    credentials: t.auth.invalidCredentials,
    auth: t.auth.genericError,
    generic: t.auth.genericError,
    rate: t.auth.tooManyRequests,
  };

  return (
    <Card>
      <CardHeader>
        <div className="mb-2 flex justify-end">
          <LanguageSwitcher current={locale} />
        </div>
        <CardTitle>{t.auth.signInTitle}</CardTitle>
        <CardDescription>
          {t.auth.noAccount}{" "}
          <Link href="/signup" className="underline underline-offset-4">
            {t.auth.signUp}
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

        <form action={signIn} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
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
              autoComplete="current-password"
              required
            />
          </div>
          <Button type="submit" className="w-full">
            {t.auth.signIn}
          </Button>
        </form>

        <div className="flex items-center gap-3">
          <Separator className="flex-1" />
          <span className="text-xs text-muted-foreground">or</span>
          <Separator className="flex-1" />
        </div>

        <form action={sendMagicLink} className="flex flex-col gap-4">
          <input type="hidden" name="next" value={next} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="magic-email">{t.auth.email}</Label>
            <Input
              id="magic-email"
              name="email"
              type="email"
              autoComplete="email"
              required
            />
          </div>
          <Button type="submit" variant="outline" className="w-full">
            {t.auth.magicLink}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
