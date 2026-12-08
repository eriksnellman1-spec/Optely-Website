import { Reveal } from "./anim";

export function MetricCard({
  index,
  title,
  hint,
  className,
  children,
}: {
  index: number;
  title: string;
  hint: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Reveal index={index} className={`rounded-lg border border-border bg-surface ${className ?? ""}`}>
      <header className="border-b border-border px-4 py-2.5">
        <h3 className="text-sm font-medium">{title}</h3>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </header>
      <div className="p-4">{children}</div>
    </Reveal>
  );
}

export function TooLittle({ text = "För lite data än." }: { text?: string }) {
  return <p className="py-6 text-center text-sm text-subtle">{text}</p>;
}
