"use client";

export type ScriptEntry = { id: string; kind: string; title: string; content: string; offer: "optely" | "sba" | null };

/** Enkel markdown: rubriker (#), fetstil (**), listor och stycken. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-muted-foreground">
      {text.split("\n").map((line, i) => {
        const t = line.trim();
        if (!t) return null;
        const heading = /^#{1,3}\s+/.test(t);
        const content = t.replace(/^#{1,3}\s+/, "").replace(/^[-*]\s+/, "• ");
        const parts = content.split(/(\*\*[^*]+\*\*)/g).map((p, j) =>
          p.startsWith("**") && p.endsWith("**") ? (
            <strong key={j} className="font-medium text-foreground">
              {p.slice(2, -2)}
            </strong>
          ) : (
            <span key={j}>{p}</span>
          ),
        );
        return heading ? (
          <p key={i} className="pt-1 text-xs font-semibold tracking-wide text-foreground uppercase">
            {parts}
          </p>
        ) : (
          <p key={i}>{parts}</p>
        );
      })}
    </div>
  );
}
