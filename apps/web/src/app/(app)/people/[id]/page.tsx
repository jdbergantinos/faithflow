import { notFound } from "next/navigation";
import { displayName } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { NativeSelect } from "@/components/native-select";
import { requireRole } from "@/lib/auth";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { PersonFields } from "../person-fields";
import { DiscipleshipCard } from "./discipleship-card";
import { siteOrigin } from "@/lib/redirects";
import {
  addNote,
  addTag,
  assignHousehold,
  createInvite,
  deleteNote,
  removeTag,
  revokeInvite,
  setArchived,
  updatePerson,
} from "../actions";

const messages: Record<string, string> = {
  saved: "Saved.",
  invited: t.people.inviteCreated,
};
const errors: Record<string, string> = {
  invalid: t.auth.genericError,
  "invalid-phone": t.people.invalidPhone,
  generic: t.auth.genericError,
};

export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ message?: string; error?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const { id } = await params;
  const sp = await searchParams;

  const [{ data: person }, { data: households }, { data: link }, { data: invite }] =
    await Promise.all([
      supabase
        .from("people")
        .select(
          "*, households(id, name), person_tags(tag_id, tags(id, name)), notes(id, body, visibility, category, created_at, author_user_id)",
        )
        .eq("id", id)
        .maybeSingle(),
      supabase.from("households").select("id, name").order("name"),
      supabase
        .from("church_memberships")
        .select("id")
        .eq("person_id", id)
        .maybeSingle(),
      supabase
        .from("member_invites")
        .select("id, token, expires_at")
        .eq("person_id", id)
        .is("claimed_at", null)
        .gt("expires_at", new Date().toISOString())
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

  if (!person) notFound();
  const origin = await siteOrigin();

  const isArchived = person.archived_at !== null;
  const personTags = (person.person_tags ?? [])
    .map((pt) => pt.tags)
    .filter((tag): tag is NonNullable<typeof tag> => tag !== null);
  const notes = (person.notes ?? []).sort((a, b) =>
    b.created_at.localeCompare(a.created_at),
  );

  const update = updatePerson.bind(null, person.id);
  const household = assignHousehold.bind(null, person.id);
  const note = addNote.bind(null, person.id);
  const tag = addTag.bind(null, person.id);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="flex items-center gap-2 text-xl font-semibold">
          {displayName(person)}
          <Badge variant="secondary">
            {t.people.statuses[person.member_status]}
          </Badge>
          {isArchived && <Badge variant="outline">{t.people.archived}</Badge>}
        </h1>
        <form
          action={async () => {
            "use server";
            await setArchived(person.id, !isArchived);
          }}
        >
          <Button variant="outline" size="sm" type="submit">
            {isArchived ? t.people.restore : t.people.archive}
          </Button>
        </form>
      </div>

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

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">{t.people.portalAccess}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {link ? (
            <p className="text-sm text-muted-foreground">
              {t.people.portalLinked}
            </p>
          ) : invite ? (
            <>
              <p className="text-sm text-muted-foreground">
                {t.people.inviteShare(formatDate(invite.expires_at))}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  readOnly
                  value={`${origin}/join/${invite.token}`}
                  className="max-w-md font-mono text-xs"
                />
                <form
                  action={async () => {
                    "use server";
                    await revokeInvite(person.id, invite.id);
                  }}
                >
                  <Button type="submit" variant="outline" size="xs">
                    {t.people.revokeInvite}
                  </Button>
                </form>
              </div>
            </>
          ) : (
            <form
              action={async () => {
                "use server";
                await createInvite(person.id);
              }}
            >
              <Button type="submit" size="sm">
                {t.people.invitePortal}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t.people.profile}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={update} className="flex flex-col gap-4">
              <PersonFields defaults={person} />
              <div className="flex justify-end">
                <Button type="submit">{t.people.save}</Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>{t.people.household}</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={household} className="flex flex-col gap-3">
                <NativeSelect
                  name="household_id"
                  defaultValue={person.household_id ?? "__none__"}
                >
                  <option value="__none__">{t.people.noHousehold}</option>
                  {(households ?? []).map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                  <option value="__new__">{t.people.newHousehold}</option>
                </NativeSelect>
                <Input
                  name="new_household_name"
                  placeholder={t.people.householdName}
                />
                <NativeSelect
                  name="household_role"
                  defaultValue={person.household_role ?? ""}
                >
                  <option value="">{t.people.householdRole}: —</option>
                  <option value="head">Head</option>
                  <option value="spouse">Spouse</option>
                  <option value="child">Child</option>
                  <option value="other">Other</option>
                </NativeSelect>
                <Button type="submit" variant="secondary" size="sm">
                  {t.common.save}
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t.people.tags}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              {personTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {personTags.map((tg) => (
                    <form
                      key={tg.id}
                      action={async () => {
                        "use server";
                        await removeTag(person.id, tg.id);
                      }}
                    >
                      <button type="submit" title="Remove tag">
                        <Badge variant="secondary">{tg.name} ×</Badge>
                      </button>
                    </form>
                  ))}
                </div>
              )}
              <form action={tag} className="flex gap-2">
                <Input name="tag_name" placeholder={t.people.tagName} />
                <Button type="submit" variant="secondary" size="sm">
                  {t.people.addTag}
                </Button>
              </form>
            </CardContent>
          </Card>

          <DiscipleshipCard personId={person.id} />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t.people.notes}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <form action={note} className="flex flex-col gap-3">
            <div className="flex flex-col gap-2">
              <Label htmlFor="note-body" className="sr-only">
                {t.people.addNote}
              </Label>
              <Textarea
                id="note-body"
                name="body"
                placeholder={t.people.noteBody}
                required
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <NativeSelect
                name="category"
                defaultValue="general"
                className="w-40"
              >
                {Object.entries(t.people.categories).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </NativeSelect>
              <NativeSelect
                name="visibility"
                defaultValue="staff"
                className="w-40"
              >
                {Object.entries(t.people.visibilities).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </NativeSelect>
              <Button type="submit" size="sm">
                {t.people.addNote}
              </Button>
            </div>
          </form>

          <Separator />

          {notes.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t.people.noNotes}</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {notes.map((n) => (
                <li key={n.id} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span>
                      {formatDate(n.created_at)}
                    </span>
                    {n.category && (
                      <Badge variant="outline">
                        {t.people.categories[n.category]}
                      </Badge>
                    )}
                    <Badge variant="outline">
                      {t.people.visibilities[n.visibility]}
                    </Badge>
                    <form
                      action={async () => {
                        "use server";
                        await deleteNote(person.id, n.id);
                      }}
                    >
                      <button
                        type="submit"
                        className="underline-offset-4 hover:underline"
                      >
                        {t.people.deleteNote}
                      </button>
                    </form>
                  </div>
                  <p className="whitespace-pre-wrap text-sm">{n.body}</p>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
