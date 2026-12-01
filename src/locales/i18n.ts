import ru from "./ru.json" with { type: "json" };

const dict: Record<string, string> = ru;

export function t(key: string, vars?: Record<string, string | number>): string {
  let raw = dict[key] ?? key;
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name];
    return value === undefined ? "" : String(value);
  });
}
