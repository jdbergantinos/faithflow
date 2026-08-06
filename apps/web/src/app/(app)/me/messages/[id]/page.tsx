import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { requireChurch } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { replyToConversation } from "../../actions";

// Member view of one conversation thread (RLS: own threads only).
export default async function MemberThreadPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireChurch();
  const { id } = await params;
  const sp = await searchParams;

  const { data: convo } = await supabase
    .from("conversations")
    .select(
      "id, subject, category, status, conversation_messages(id, sender, body, created_at)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!convo) notFound();

  const messages = (convo.conversation_messages ?? []).sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  );
  const reply = replyToConversation.bind(null, convo.id);

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <Link
        href="/me?tab=messages"
        className="text-sm text-muted-foreground underline-offset-4 hover:underline"
      >
        {t.portal.backToMessages}
      </Link>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            {convo.subject}
            <Badge variant={convo.status === "open" ? "secondary" : "outline"}>
              {convo.status === "open"
                ? t.portal.conversationOpen
                : t.portal.conversationClosed}
            </Badge>
          </CardTitle>
          <CardDescription>
            {t.portal.messageCategories[
              convo.category as keyof typeof t.portal.messageCategories
            ] ?? convo.category}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {sp.error && (
            <Alert variant="destructive">
              <AlertDescription>{t.auth.genericError}</AlertDescription>
            </Alert>
          )}

          <ul className="flex flex-col gap-2">
            {messages.map((m) => (
              <li
                key={m.id}
                className={`max-w-[85%] rounded-lg p-3 text-sm ${
                  m.sender === "member"
                    ? "self-end bg-primary text-primary-foreground"
                    : "self-start bg-muted"
                }`}
              >
                <p className="whitespace-pre-line">{m.body}</p>
                <p
                  className={`mt-1 text-[10px] ${
                    m.sender === "member"
                      ? "text-primary-foreground/70"
                      : "text-muted-foreground"
                  }`}
                >
                  {m.sender === "member" ? t.portal.you : t.common.appName}
                  {" · "}
                  {formatDateTime(m.created_at)}
                </p>
              </li>
            ))}
          </ul>

          <form action={reply} className="flex flex-col gap-2 border-t pt-3">
            <Label htmlFor="body" className="sr-only">
              {t.portal.reply}
            </Label>
            <Textarea id="body" name="body" rows={3} required />
            <div className="flex justify-end">
              <Button type="submit" size="sm">
                {t.portal.sendMessage}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
