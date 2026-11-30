/** Numeric settings with safe defaults. */
export function num(name: string, fallback: number): number {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

export const demoEnabled = () => (process.env.DEMO_MODE ?? "").trim().toLowerCase() !== "false";
