import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Label + input for server forms. */
export function Field({
  label,
  name,
  hint,
  className,
  ...props
}: React.ComponentProps<"input"> & { label: string; name: string; hint?: string }) {
  const id = props.id ?? `f-${name}`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} name={name} {...props} />
      {hint && <p className="text-[11px] text-subtle">{hint}</p>}
    </div>
  );
}

/** Native select styled like Input – works without JavaScript in server forms. */
export function SelectField({
  label,
  name,
  options,
  defaultValue,
  className,
  required,
}: {
  label: string;
  name: string;
  options: { value: string; label: string }[];
  defaultValue?: string;
  className?: string;
  required?: boolean;
}) {
  const id = `f-${name}`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        name={name}
        defaultValue={defaultValue}
        required={required}
        className="flex h-8 w-full rounded-md border border-input bg-surface px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}
