// Date stamps shown in the app. The history uses date and time, the practised cards only the date,
// both in the yyyy/mm/dd order used on printed cards.

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function formatDateTime(value: number) {
  const date = new Date(value);
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDate(value: number) {
  const date = new Date(value);
  return `${date.getFullYear()}/${pad(date.getMonth() + 1)}/${pad(date.getDate())}`;
}
