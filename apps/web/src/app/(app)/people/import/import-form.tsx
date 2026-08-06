"use client";

import { useActionState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { importPeople, type ImportState } from "../actions";
import { t } from "@/lib/i18n";

export function ImportForm() {
  const [state, formAction, pending] = useActionState<ImportState, FormData>(
    importPeople,
    {},
  );

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.done && (
        <Alert>
          <AlertDescription>
            {t.people.importResult(state.done.ok, state.done.failed)}
          </AlertDescription>
        </Alert>
      )}
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>
            {state.capReached !== undefined
              ? `${t.billing.peopleCapReached(state.capReached)} ${t.billing.upgradeHint}`
              : t.auth.genericError}
          </AlertDescription>
        </Alert>
      )}
      <Textarea
        name="csv"
        rows={12}
        placeholder={`first_name,last_name,email,phone,member_status\nJuan,Dela Cruz,juan@example.com,09171234567,member`}
        className="font-mono text-xs"
        required
      />
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {t.people.importButton}
        </Button>
      </div>
    </form>
  );
}
