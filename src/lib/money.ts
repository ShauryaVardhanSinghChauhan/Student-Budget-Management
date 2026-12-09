const inrIntegerFormatter = new Intl.NumberFormat('en-IN');

/**
 * Formats integer paise into Indian Rupee display string (e.g., ₹10,000 or ₹1,250.50).
 * Uses strictly integer division and modulo — never floating-point arithmetic.
 */
export function formatINR(paise: number): string {
  const safeInt = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const isNegative = safeInt < 0;
  const absPaise = Math.abs(safeInt);
  const wholeRupees = Math.trunc(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = inrIntegerFormatter.format(wholeRupees);
  const fraction = remPaise === 0 ? '' : `.${String(remPaise).padStart(2, '0')}`;
  return `${isNegative ? '-' : ''}₹${formattedRupees}${fraction}`;
}

/**
 * Parses a user-entered rupee string (e.g. "10000" or "250.50") into integer paise
 * using exact string splitting (no floating-point multiplication).
 * Returns null if the string is empty, non-numeric, or has more than 2 decimal places.
 */
export function rupeesInputToPaise(raw: string): number | null {
  const trimmed = raw.trim().replace(/,/g, '');
  if (!trimmed) return null;

  // Reject anything that isn't an optional sign + digits + optional .digits(1-2)
  if (!/^-?\d+(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }

  const isNegative = trimmed.startsWith('-');
  const unsigned = isNegative ? trimmed.slice(1) : trimmed;
  const [rupeePart, paisePart = ''] = unsigned.split('.');

  const rupeesInt = Number.parseInt(rupeePart, 10);
  const paiseInt = Number.parseInt(paisePart.padEnd(2, '0'), 10);

  if (!Number.isSafeInteger(rupeesInt) || !Number.isSafeInteger(paiseInt)) {
    return null;
  }

  const total = rupeesInt * 100 + paiseInt;
  return isNegative ? -total : total;
}

/**
 * Converts integer paise to a plain editable rupee string without commas.
 */
export function paiseToInputString(paise: number): string {
  const safeInt = Number.isFinite(paise) ? Math.trunc(paise) : 0;
  const isNegative = safeInt < 0;
  const abs = Math.abs(safeInt);
  const rupees = Math.trunc(abs / 100);
  const rem = abs % 100;
  const base = rem === 0 ? String(rupees) : `${rupees}.${String(rem).padStart(2, '0')}`;
  return isNegative ? `-${base}` : base;
}
