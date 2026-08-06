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
import { EventFields } from "../event-fields";
import { createEvent } from "../actions";

export default async function NewEventPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await requireRole("staff");
  const params = await searchParams;

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>{t.events.addEvent}</CardTitle>
        </CardHeader>
        <CardContent>
          {params.error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{t.auth.genericError}</AlertDescription>
            </Alert>
          )}
          <form action={createEvent} className="flex flex-col gap-4">
            <EventFields />
            <div className="flex justify-end">
              <Button type="submit">{t.events.addEvent}</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
