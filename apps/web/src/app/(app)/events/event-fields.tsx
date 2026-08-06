import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/components/native-select";
import { t } from "@/lib/i18n";
import { isoToManilaLocalInput } from "@/lib/dates";

export interface EventDefaults {
  title?: string;
  description?: string | null;
  location?: string | null;
  starts_at?: string;
  ends_at?: string | null;
  capacity?: number | null;
  visibility?: string;
  registration_open?: boolean;
  price_cents?: number;
}

// ISO → datetime-local uses isoToManilaLocalInput: this renders on a UTC
// server, so Date#getHours() would show UTC wall time, not Manila.

export function EventFields({ defaults = {} }: { defaults?: EventDefaults }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="title">{t.events.eventTitle}</Label>
        <Input id="title" name="title" defaultValue={defaults.title ?? ""} required />
      </div>
      <div className="flex flex-col gap-2 sm:col-span-2">
        <Label htmlFor="description">{t.events.description}</Label>
        <Textarea
          id="description"
          name="description"
          rows={3}
          defaultValue={defaults.description ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="starts_at">{t.events.startsAt}</Label>
        <Input
          id="starts_at"
          name="starts_at"
          type="datetime-local"
          defaultValue={isoToManilaLocalInput(defaults.starts_at)}
          required
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="ends_at">{t.events.endsAt}</Label>
        <Input
          id="ends_at"
          name="ends_at"
          type="datetime-local"
          defaultValue={isoToManilaLocalInput(defaults.ends_at)}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="location">{t.events.location}</Label>
        <Input
          id="location"
          name="location"
          defaultValue={defaults.location ?? ""}
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="visibility">{t.events.visibility}</Label>
        <NativeSelect
          id="visibility"
          name="visibility"
          defaultValue={defaults.visibility ?? "public"}
        >
          {Object.entries(t.events.visibilities).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="capacity">{t.events.capacity}</Label>
        <Input
          id="capacity"
          name="capacity"
          type="number"
          min={1}
          defaultValue={defaults.capacity ?? ""}
        />
        <p className="text-xs text-muted-foreground">{t.events.capacityHint}</p>
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="price_pesos">{t.events.price}</Label>
        <Input
          id="price_pesos"
          name="price_pesos"
          type="number"
          min={0}
          step="0.01"
          defaultValue={
            defaults.price_cents ? (defaults.price_cents / 100).toString() : ""
          }
        />
      </div>
      <label className="flex items-center gap-2 text-sm sm:col-span-2">
        <input
          type="checkbox"
          name="registration_open"
          defaultChecked={defaults.registration_open ?? true}
          className="size-4"
        />
        {t.events.registrationOpen}
      </label>
    </div>
  );
}
