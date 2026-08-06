import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { ImportForm } from "./import-form";

export default async function ImportPeoplePage() {
  await requireRole("staff");

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>{t.people.importTitle}</CardTitle>
          <CardDescription>
            {t.people.importHint}{" "}
            <a
              href="/people-import-template.csv"
              download
              className="underline underline-offset-4"
            >
              {t.people.downloadTemplate}
            </a>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ImportForm />
        </CardContent>
      </Card>
    </div>
  );
}
