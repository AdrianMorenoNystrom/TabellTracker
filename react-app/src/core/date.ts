/** The existing article templates use Angular's yyyy-MM-dd[ HH:mm] in browser-local time. */
export function articleDate(value: string, includeTime = false): string {
  const date = new Date(value);
  const pad = (number: number) => String(number).padStart(2, '0');
  const calendar = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return includeTime ? `${calendar} ${pad(date.getHours())}:${pad(date.getMinutes())}` : calendar;
}
