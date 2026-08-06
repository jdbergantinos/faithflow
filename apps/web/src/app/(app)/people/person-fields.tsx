import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/native-select";
import { t } from "@/lib/i18n";

export interface PersonDefaults {
  first_name?: string;
  last_name?: string;
  nickname?: string | null;
  gender?: string | null;
  birthdate?: string | null;
  email?: string | null;
  phone?: string | null;
  marital_status?: string | null;
  occupation?: string | null;
  member_status?: string;
  household_role?: string | null;
  first_visit_date?: string | null;
  joined_date?: string | null;
}

/** Shared field set for the add + edit person forms. Pure JSX — renders on
 * either side of the client/server boundary. */
export function PersonFields({ defaults = {} }: { defaults?: PersonDefaults }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2">
        <Label htmlFor="first_name">{t.people.firstName}</Label>
        <Input
          id="first_name"
          name="first_name"
          defaultValue={defaults.first_name ?? ""}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="last_name">{t.people.lastName}</Label>
        <Input
          id="last_name"
          name="last_name"
          defaultValue={defaults.last_name ?? ""}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="nickname">{t.people.nickname}</Label>
        <Input
          id="nickname"
          name="nickname"
          defaultValue={defaults.nickname ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="member_status">{t.people.status}</Label>
        <NativeSelect
          id="member_status"
          name="member_status"
          defaultValue={defaults.member_status ?? "visitor"}
        >
          {Object.entries(t.people.statuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="phone">{t.people.phone}</Label>
        <Input
          id="phone"
          name="phone"
          type="tel"
          placeholder="0917 123 4567"
          defaultValue={defaults.phone ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="email">{t.people.email}</Label>
        <Input
          id="email"
          name="email"
          type="email"
          defaultValue={defaults.email ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="gender">{t.people.gender}</Label>
        <NativeSelect
          id="gender"
          name="gender"
          defaultValue={defaults.gender ?? ""}
        >
          <option value="">—</option>
          <option value="male">{t.people.male}</option>
          <option value="female">{t.people.female}</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="birthdate">{t.people.birthdate}</Label>
        <Input
          id="birthdate"
          name="birthdate"
          type="date"
          defaultValue={defaults.birthdate ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="marital_status">{t.people.maritalStatus}</Label>
        <NativeSelect
          id="marital_status"
          name="marital_status"
          defaultValue={defaults.marital_status ?? ""}
        >
          <option value="">—</option>
          <option value="single">Single</option>
          <option value="married">Married</option>
          <option value="widowed">Widowed</option>
          <option value="separated">Separated</option>
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="occupation">{t.people.occupation}</Label>
        <Input
          id="occupation"
          name="occupation"
          defaultValue={defaults.occupation ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="first_visit_date">{t.people.firstVisit}</Label>
        <Input
          id="first_visit_date"
          name="first_visit_date"
          type="date"
          defaultValue={defaults.first_visit_date ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="joined_date">{t.people.joined}</Label>
        <Input
          id="joined_date"
          name="joined_date"
          type="date"
          defaultValue={defaults.joined_date ?? ""}
        />
      </div>
    </div>
  );
}
