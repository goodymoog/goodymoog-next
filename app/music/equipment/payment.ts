// Amounts are in cents, to avoid rounding errors in payment requests.
export const suggestedCents = 500;
export const minimumPaidCents = 50;
export const maximumCents = 100000;

export function parseAmount(value: string): number | null {
  if (!/^(?:\d{1,4})(?:\.\d{0,2})?$/.test(value.trim())) return null;
  const [dollars, cents = ""] = value.trim().split(".");
  const amount = Number(dollars) * 100 + Number(cents.padEnd(2, "0"));
  return validAmount(amount) ? amount : null;
}
export function validAmount(amount: unknown): amount is number {
  return typeof amount === "number" && Number.isSafeInteger(amount) &&
    (amount === 0 || (amount >= minimumPaidCents && amount <= maximumCents));
}
