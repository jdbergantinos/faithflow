"use client";

import * as React from "react";
import { useActionState } from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { PersonFields } from "../person-fields";
import { createPerson, type CreatePersonState } from "../actions";
import { t } from "@/lib/i18n";

const errorText: Record<string, string> = {
  invalid: t.auth.genericError,
  "invalid-phone": t.people.invalidPhone,
  generic: t.auth.genericError,
};

export function NewPersonForm() {
  const [state, formAction, pending] = useActionState<
    CreatePersonState,
    FormData
  >(createPerson, {});

  const hasDuplicates = (state.duplicates?.length ?? 0) > 0;

  return (
    <form action={formAction} className="flex flex-col gap-4">
      {state.error && (
        <Alert variant="destructive">
          <AlertDescription>{errorText[state.error]}</AlertDescription>
        </Alert>
      )}
      {state.capReached !== undefined && (
        <Alert variant="destructive">
          <AlertDescription>
            {t.billing.peopleCapReached(state.capReached)}{" "}
            {t.billing.upgradeHint}
          </AlertDescription>
        </Alert>
      )}
      {hasDuplicates && (
        <Alert>
          <AlertTitle>{t.people.duplicatesTitle}</AlertTitle>
          <AlertDescription>
            <p>{t.people.duplicatesHint}</p>
            <ul className="mt-2 list-disc pl-4">
              {state.duplicates!.map((d) => (
                <li key={d.id}>
                  <a
                    href={`/people/${d.id}`}
                    className="underline underline-offset-4"
                  >
                    {d.name}
                  </a>{" "}
                  {d.phone && (
                    <span className="text-muted-foreground">({d.phone})</span>
                  )}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* After a duplicate warning, resubmitting confirms the create. */}
      {hasDuplicates && <input type="hidden" name="confirm" value="1" />}

      <PersonFields />

      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={pending}>
          {hasDuplicates ? t.people.createAnyway : t.people.addPerson}
        </Button>
      </div>
    </form>
  );
}
