// Display helpers that show a partial phone number — enough for the agent
// to recognise the customer, not enough for someone shoulder-surfing to
// reconstruct it. The masking pattern keeps the country code, the first
// two digits, and the last two digits.
//
//   maskPhone("7712345", "+220") → "+220 77** *45"
export function maskPhone(localPhone: string, countryCode: string): string {
  if (localPhone.length < 5) return `${countryCode} ${localPhone}`;
  return `${countryCode} ${localPhone.slice(0, 2)}** *${localPhone.slice(-2)}`;
}

// Same pattern but starting from a full international form: "+2207712345".
// Useful when the only thing on hand is the joined value (e.g. from a QR
// payload).
export function maskInternationalPhone(intl: string): string {
  // Split into +<digits>(>=2) + remaining digits. Country code can be any
  // length; we treat everything after the first 4 chars (e.g. "+220") as
  // the local portion. This is good enough for Gambia and matches what we
  // store on records.
  const m = /^(\+\d{1,4})(\d+)$/.exec(intl);
  if (!m) return intl;
  return maskPhone(m[2]!, m[1]!);
}
