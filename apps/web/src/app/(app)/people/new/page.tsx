import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { requireRole } from "@/lib/auth";
import { t } from "@/lib/i18n";
import { NewPersonForm } from "./new-person-form";

export default async function NewPersonPage() {
  await requireRole("staff");

  return (
    <div className="mx-auto w-full max-w-2xl">
      <Card>
        <CardHeader>
          <CardTitle>{t.people.addPerson}</CardTitle>
        </CardHeader>
        <CardContent>
          <NewPersonForm />
        </CardContent>
      </Card>
    </div>
  );
}
