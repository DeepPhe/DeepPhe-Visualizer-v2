const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/**
 * The one date format the patient view shows: "Jan 23, 2010".
 *
 * Takes a Date (read in local time, as the document timeline builds them) or a
 * date string in any of the formats the data arrives in: "2010-01-23",
 * "2010/01/23", "20100123", optionally followed by a time, which is dropped.
 * Anything else comes back unchanged, so an unexpected value is still shown.
 */
export function formatDisplayDate(value) {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return "Unknown";
    }
    return `${MONTHS[value.getMonth()]} ${value.getDate()}, ${value.getFullYear()}`;
  }
  const raw = String(value ?? "").trim();
  const match = /^(\d{4})[-/]?(\d{2})[-/]?(\d{2})(?:$|[\sT])/.exec(raw);
  if (!match) {
    return raw;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return raw;
  }
  return `${MONTHS[month - 1]} ${day}, ${year}`;
}

export default formatDisplayDate;
