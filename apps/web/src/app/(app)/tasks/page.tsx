import Link from "next/link";
import { roleAtLeast } from "@faithflow/core";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { requireChurch } from "@/lib/auth";
import { todayManila } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { createTask, setTaskStatus } from "./actions";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const { supabase, user, role } = await requireChurch();
  const params = await searchParams;
  const filter = ["open", "mine", "done"].includes(params.filter ?? "")
    ? params.filter!
    : "open";
  const isStaff = roleAtLeast(role, "staff");

  const [{ data: myMemberships }, { data: staff }, { data: people }] =
    await Promise.all([
      supabase.from("church_memberships").select("id").eq("user_id", user.id),
      isStaff
        ? supabase
            .from("church_memberships")
            .select("id, role, people(first_name, last_name)")
            .in("role", ["owner", "admin", "staff", "group_leader"])
        : Promise.resolve({ data: [] as never[] }),
      isStaff
        ? supabase
            .from("people")
            .select("id, first_name, last_name")
            .is("archived_at", null)
            .order("last_name")
            .limit(500)
        : Promise.resolve({ data: [] as never[] }),
    ]);

  const myMembershipIds = (myMemberships ?? []).map((m) => m.id);

  let query = supabase
    .from("follow_up_tasks")
    .select(
      "id, title, details, due_date, status, snoozed_until, source, people(id, first_name, last_name), assigned:church_memberships!follow_up_tasks_assigned_to_fkey(id, role, people(first_name, last_name))",
    )
    .order("due_date", { ascending: true, nullsFirst: false })
    .limit(200);

  if (filter === "done") {
    query = query.eq("status", "done");
  } else if (filter === "mine") {
    query = query
      .neq("status", "done")
      .in("assigned_to", myMembershipIds.length > 0 ? myMembershipIds : ["00000000-0000-0000-0000-000000000000"]);
  } else {
    query = query.neq("status", "done");
  }

  const { data: tasks } = await query;
  const today = todayManila();

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">{t.tasks.title}</h1>
        <div className="flex gap-1">
          {Object.entries(t.tasks.filters).map(([key, label]) => (
            <Button
              key={key}
              variant={filter === key ? "secondary" : "ghost"}
              size="sm"
              render={<Link href={`/tasks?filter=${key}`} />}
            >
              {label}
            </Button>
          ))}
        </div>
      </div>

      {isStaff && (
        <Card>
          <CardHeader>
            <CardTitle>{t.tasks.addTask}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={createTask} className="flex flex-col gap-3">
              <div className="flex flex-col gap-2">
                <Label htmlFor="title">{t.tasks.taskTitle}</Label>
                <Input id="title" name="title" required />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="person_id">{t.tasks.person}</Label>
                  <NativeSelect id="person_id" name="person_id">
                    <option value="">{t.tasks.noPerson}</option>
                    {(people ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.last_name}, {p.first_name}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="assigned_to">{t.tasks.assignee}</Label>
                  <NativeSelect id="assigned_to" name="assigned_to">
                    <option value="">{t.tasks.unassigned}</option>
                    {(staff ?? []).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.people
                          ? `${m.people.first_name} ${m.people.last_name}`
                          : m.role}
                      </option>
                    ))}
                  </NativeSelect>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="due_date">{t.tasks.dueDate}</Label>
                  <Input id="due_date" name="due_date" type="date" />
                </div>
              </div>
              <div className="flex justify-end">
                <Button type="submit" size="sm">
                  {t.tasks.addTask}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {(tasks ?? []).length === 0 ? (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.tasks.empty}
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {(tasks ?? []).map((task) => {
            const overdue =
              task.status !== "done" && task.due_date && task.due_date < today;
            return (
              <li
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
              >
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium">{task.title}</span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    {task.people && (
                      <Link
                        href={`/people/${task.people.id}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {task.people.first_name} {task.people.last_name}
                      </Link>
                    )}
                    {task.due_date && (
                      <span className={overdue ? "text-destructive" : ""}>
                        {t.tasks.dueDate}: {task.due_date}
                      </span>
                    )}
                    {task.assigned?.people && (
                      <span>
                        → {task.assigned.people.first_name}{" "}
                        {task.assigned.people.last_name}
                      </span>
                    )}
                    {task.status === "snoozed" && (
                      <Badge variant="outline">
                        {t.tasks.statuses.snoozed}
                        {task.snoozed_until ? ` · ${task.snoozed_until}` : ""}
                      </Badge>
                    )}
                  </span>
                </div>
                <div className="flex gap-1">
                  {task.status === "done" ? (
                    <form
                      action={async () => {
                        "use server";
                        await setTaskStatus(task.id, "open");
                      }}
                    >
                      <Button type="submit" variant="outline" size="sm">
                        {t.tasks.reopen}
                      </Button>
                    </form>
                  ) : (
                    <>
                      <form
                        action={async () => {
                          "use server";
                          await setTaskStatus(task.id, "snoozed");
                        }}
                      >
                        <Button type="submit" variant="ghost" size="sm">
                          {t.tasks.snooze}
                        </Button>
                      </form>
                      <form
                        action={async () => {
                          "use server";
                          await setTaskStatus(task.id, "done");
                        }}
                      >
                        <Button type="submit" variant="secondary" size="sm">
                          {t.tasks.markDone}
                        </Button>
                      </form>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
