import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { GroupFields } from "../group-fields";
import { createGroup } from "../actions";

export default async function NewGroupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { supabase } = await requireRole("staff");
  const params = await searchParams;

  const { data: people } = await supabase
    .from("people")
    .select("id, first_name, last_name")
    .is("archived_at", null)
    .order("last_name")
    .limit(500);

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>{t.groups.addGroup}</CardTitle>
        </CardHeader>
        <CardContent>
          {params.error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{t.auth.genericError}</AlertDescription>
            </Alert>
          )}
          <form action={createGroup} className="flex flex-col gap-4">
            <GroupFields people={people ?? []} />
            <div className="flex justify-end">
              <Button type="submit">{t.groups.addGroup}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
