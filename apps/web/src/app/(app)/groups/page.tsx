import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireRole } from "@/lib/auth";
import { roleAtLeast } from "@faithflow/core";
import { t } from "@/lib/i18n";

export default async function GroupsPage() {
  const { supabase, role } = await requireRole("group_leader");

  const { data: groups } = await supabase
    .from("groups")
    .select(
      "id, name, type, meeting_day, meeting_time, archived_at, leader:people!groups_leader_person_id_fkey(first_name, last_name), group_members(count)",
    )
    .is("archived_at", null)
    .order("name");

  const isStaff = roleAtLeast(role, "staff");

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-xl font-semibold">
          {t.groups.title}{" "}
          <span className="text-sm font-normal text-muted-foreground">
            ({groups?.length ?? 0})
          </span>
        </h1>
        {isStaff && (
          <Button size="sm" render={<Link href="/groups/new" />}>
            <Plus /> {t.groups.addGroup}
          </Button>
        )}
      </div>

      {groups && groups.length > 0 ? (
        <div className="rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.groups.name}</TableHead>
                <TableHead>{t.groups.type}</TableHead>
                <TableHead className="hidden md:table-cell">
                  {t.groups.meetingDay}
                </TableHead>
                <TableHead className="hidden md:table-cell">
                  {t.groups.leader}
                </TableHead>
                <TableHead>{t.groups.members}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.map((g) => (
                <TableRow key={g.id}>
                  <TableCell>
                    <Link
                      href={`/groups/${g.id}`}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {g.name}
                    </Link>
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{t.groups.types[g.type]}</Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {g.meeting_day
                      ? `${t.groups.days[g.meeting_day]}${g.meeting_time ? ` · ${g.meeting_time.slice(0, 5)}` : ""}`
                      : "—"}
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground md:table-cell">
                    {g.leader
                      ? `${g.leader.first_name} ${g.leader.last_name}`
                      : "—"}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {g.group_members?.[0]?.count ?? 0}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <p className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
          {t.groups.empty}
        </p>
      )}
    </div>
  );
}
