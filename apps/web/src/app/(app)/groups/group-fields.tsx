import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { t } from "@/lib/i18n";

export interface GroupDefaults {
  name?: string;
  description?: string | null;
  type?: string;
  meeting_day?: string | null;
  meeting_time?: string | null;
  location?: string | null;
  leader_person_id?: string | null;
  capacity?: number | null;
  is_open?: boolean;
}

export function GroupFields({
  defaults = {},
  people,
}: {
  defaults?: GroupDefaults;
  people: { id: string; first_name: string; last_name: string }[];
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="name">{t.groups.name}</Label>
        <Input id="name" name="name" defaultValue={defaults.name ?? ""} required />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="description">{t.groups.description}</Label>
        <Textarea
          id="description"
          name="description"
          rows={2}
          defaultValue={defaults.description ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="type">{t.groups.type}</Label>
        <NativeSelect
          id="type"
          name="type"
          defaultValue={defaults.type ?? "small_group"}
        >
          {Object.entries(t.groups.types).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="leader_person_id">{t.groups.leader}</Label>
        <NativeSelect
          id="leader_person_id"
          name="leader_person_id"
          defaultValue={defaults.leader_person_id ?? ""}
        >
          <option value="">{t.groups.noLeader}</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.last_name}, {p.first_name}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="meeting_day">{t.groups.meetingDay}</Label>
        <NativeSelect
          id="meeting_day"
          name="meeting_day"
          defaultValue={defaults.meeting_day ?? ""}
        >
          <option value="">—</option>
          {Object.entries(t.groups.days).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="meeting_time">{t.groups.meetingTime}</Label>
        <Input
          id="meeting_time"
          name="meeting_time"
          type="time"
          defaultValue={defaults.meeting_time?.slice(0, 5) ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="location">{t.groups.location}</Label>
        <Input
          id="location"
          name="location"
          defaultValue={defaults.location ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="capacity">{t.groups.capacity}</Label>
        <Input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          defaultValue={defaults.capacity ?? ""}
        />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          name="is_open"
          defaultChecked={defaults.is_open ?? true}
          className="size-4"
        />
        {t.groups.isOpen}
      </label>
    </div>
  );
}
