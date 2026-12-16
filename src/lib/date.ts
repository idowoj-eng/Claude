/** Local date as YYYY-MM-DD. */
export const today = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function lastDays(count: number): string[] {
  const out: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    out.push(today(d));
  }
  return out;
}

export const fmtMinutes = (sec: number) => `${Math.round(sec / 60)} דק׳`;
