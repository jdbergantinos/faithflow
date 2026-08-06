import Link from "next/link";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/dates";
import { t } from "@/lib/i18n";
import {
  createAnnouncement,
  deleteAnnouncement,
  saveTemplate,
  sendBroadcast,
} from "./actions";

export default async function MessagingPage({
  searchParams,
}: {
  searchParams: Promise<{
    sent?: string;
    failed?: string;
    skipped?: string;
    error?: string;
    template?: string;
    posted?: string;
  }>;
}) {
  const { supabase } = await requireRole("staff");
  const sp = await searchParams;
  const hasProvider = Boolean(process.env.RESEND_API_KEY);

  const [{ data: tags }, { data: templates }, { data: broadcasts }, { data: announcements }] =
    await Promise.all([
      supabase.from("tags").select("id, name").order("name"),
      supabase
        .from("message_templates")
        .select("id, name, subject, body")
        .eq("channel", "email")
        .order("name"),
      supabase
        .from("broadcasts")
        .select("id, subject, sent_at, stats")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("announcements")
        .select("id, title, published_at")
        .order("published_at", { ascending: false })
        .limit(20),
    ]);

  const { data: inbox } = await supabase
    .from("conversations")
    .select(
      "id, subject, category, status, last_message_at, people(first_name, last_name)",
    )
    .order("last_message_at", { ascending: false })
    .limit(20);
  const openCount = (inbox ?? []).filter((c) => c.status === "open").length;

  const activeTemplate = (templates ?? []).find((tp) => tp.id === sp.template);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <h1 className="text-xl font-semibold">{t.messaging.title}</h1>

      {!hasProvider && (
        <Alert>
          <AlertDescription>{t.messaging.noProvider}</AlertDescription>
        </Alert>
      )}
      {sp.sent !== undefined && (
        <Alert>
          <AlertDescription>
            {t.messaging.sent(
              Number(sp.sent) || 0,
              Number(sp.failed) || 0,
              Number(sp.skipped) || 0,
            )}
          </AlertDescription>
        </Alert>
      )}
      {sp.posted && (
        <Alert>
          <AlertDescription>{t.messaging.announcementPosted}</AlertDescription>
        </Alert>
      )}
      {sp.error && (
        <Alert variant="destructive">
          <AlertDescription>{t.auth.genericError}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            {t.messaging.inbox}
            {openCount > 0 && <Badge>{openCount}</Badge>}
          </CardTitle>
          <CardDescription>{t.messaging.inboxHint}</CardDescription>
        </CardHeader>
        <CardContent>
          {(inbox ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.messaging.noInboxItems}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(inbox ?? []).map((c) => (
                <li
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
                >
                  <span>
                    <Link
                      href={`/messaging/inbox/${c.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {c.subject}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {c.people?.first_name} {c.people?.last_name} ·{" "}
                      {t.portal.messageCategories[
                        c.category as keyof typeof t.portal.messageCategories
                      ] ?? c.category}{" "}
                      · {formatDateTime(c.last_message_at)}
                    </span>
                  </span>
                  <Badge variant={c.status === "open" ? "secondary" : "outline"}>
                    {c.status === "open"
                      ? t.messaging.openThread
                      : t.portal.conversationClosed}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t.messaging.announcements}</CardTitle>
          <CardDescription>{t.messaging.announcementsHint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form action={createAnnouncement} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="announcement_title">
                {t.messaging.announcementTitle}
              </Label>
              <Input id="announcement_title" name="title" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="announcement_body">
                {t.messaging.announcementBody}
              </Label>
              <Textarea id="announcement_body" name="body" rows={3} required />
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm">
                {t.messaging.postAnnouncement}
              </Button>
            </div>
          </form>

          {(announcements ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t.messaging.noAnnouncements}
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {(announcements ?? []).map((a) => (
                <li
                  key={a.id}
                  className="flex items-center justify-between gap-2 py-1.5 text-sm"
                >
                  <span>
                    <span className="font-medium">{a.title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDateTime(a.published_at)}
                    </span>
                  </span>
                  <form
                    action={async () => {
                      "use server";
                      await deleteAnnouncement(a.id);
                    }}
                  >
                    <Button type="submit" variant="outline" size="xs">
                      {t.messaging.deleteAnnouncement}
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.messaging.compose}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={sendBroadcast} className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="subject">{t.messaging.subject}</Label>
                <Input
                  id="subject"
                  name="subject"
                  defaultValue={activeTemplate?.subject ?? ""}
                  required
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="body">{t.messaging.body}</Label>
                <Textarea
                  id="body"
                  name="body"
                  rows={8}
                  defaultValue={activeTemplate?.body ?? ""}
                  required
                />
                <p className="text-xs text-muted-foreground">
                  {t.messaging.bodyHint}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="status">{t.messaging.audience}</Label>
                  <NativeSelect id="status" name="status" defaultValue="">
                    <option value="">{t.messaging.allStatuses}</option>
                    {Object.entries(t.people.statuses).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="tag_id">{t.messaging.withTag}</Label>
                  <NativeSelect id="tag_id" name="tag_id" defaultValue="">
                    <option value="">{t.messaging.anyTag}</option>
                    {(tags ?? []).map((tag) => (
                      <option key={tag.id} value={tag.id}>
                        {tag.name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit">{t.messaging.send}</Button>
              </div>
            </form>

            <form
              action={saveTemplate}
              className="mt-4 flex items-end gap-2 border-t pt-4"
            >
              <div className="flex flex-1 flex-col gap-2">
                <Label htmlFor="template_name">{t.messaging.templateName}</Label>
                <Input id="template_name" name="template_name" />
              </div>
              {/* mirror current compose values via hidden fields is complex;
                  templates are saved from their own inputs */}
              <Input
                name="subject"
                placeholder={t.messaging.subject}
                className="flex-1"
              />
              <Input
                name="body"
                placeholder={t.messaging.body}
                className="flex-1"
              />
              <Button type="submit" variant="secondary" size="sm">
                {t.messaging.saveTemplate}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t.messaging.templates}</CardTitle>
            </CardHeader>
            <CardContent>
              {(templates ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.messaging.empty}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(templates ?? []).map((tp) => (
                    <li
                      key={tp.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <span className="truncate">{tp.name}</span>
                      <Button
                        variant="outline"
                        size="xs"
                        render={<Link href={`/messaging?template=${tp.id}`} />}
                      >
                        {t.messaging.useTemplate}
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.messaging.history}</CardTitle>
              <CardDescription>{t.messaging.log}</CardDescription>
            </CardHeader>
            <CardContent>
              {(broadcasts ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t.messaging.noBroadcasts}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {(broadcasts ?? []).map((b) => {
                    const stats = (b.stats ?? {}) as {
                      sent?: number;
                      failed?: number;
                      skipped?: number;
                    };
                    return (
                      <li key={b.id} className="flex flex-col text-sm">
                        <span className="truncate font-medium">{b.subject}</span>
                        <span className="flex items-center gap-2 text-xs text-muted-foreground">
                          {b.sent_at ? formatDateTime(b.sent_at) : "—"}
                          <Badge variant="secondary">
                            {stats.sent ?? 0} sent
                          </Badge>
                          {(stats.skipped ?? 0) > 0 && (
                            <Badge variant="outline">
                              {stats.skipped} skipped
                            </Badge>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
