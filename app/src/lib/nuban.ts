// NUBAN candidate math — how OPay "knows" your bank from the number
// alone. Verified against the CBN circular PSM/DIR/CON/CWO/05/030
// ("Revised Standards on NUBAN", March 2020): check digit = weights
// 3,7,3 repeating over the 6-digit institution code + 9-digit serial,
// 10 - (sum mod 10), 10 -> 0. Legacy 3-digit DMB codes take three
// leading zeros (same sum as the 2010 12-digit form, since the weight
// period is 3); 5-digit OFI codes take a leading '9'.
// Circular's own vectors: 011/000001457 -> 9, OFI 50547/000021457 -> 9.
//
// One thing no checksum can see: wallet fintechs (OPay, PalmPay,
// Moniepoint, ...) issue phone-number accounts that ignore NUBAN rules,
// so a phone-shaped number suggests those providers directly.

import type { Bank } from './offramp';

export function nubanCheckDigit(institutionCode: string, serial9: string): number {
  const code =
    institutionCode.length === 3
      ? `000${institutionCode}`
      : institutionCode.length === 5
        ? `9${institutionCode}`
        : institutionCode;
  const s = code + serial9;
  let sum = 0;
  for (let i = 0; i < s.length; i += 1) {
    sum += Number(s[i]) * [3, 7, 3][i % 3]!;
  }
  return (10 - (sum % 10)) % 10;
}

/** Wallet providers whose account numbers are phone numbers. */
const WALLET_CODES = new Set([
  '100004', // OPay
  '100033', // PalmPay
  '090405', // Moniepoint MFB
  '100039', // Paystack-Titan MFB
  '090286', // Safe Haven MFB
]);

/** An 11-digit MSISDN with the leading 0 dropped: 70/80/81/90/91…. */
const phoneShaped = (acct: string) => /^(70|80|81|90|91)\d{8}$/.test(acct);

/**
 * The banks a typed 10-digit account can plausibly belong to:
 * phone-shaped numbers pull in the wallet fintechs first, and the NUBAN
 * check digit filters the rest. The check digit narrows but does not
 * uniquely identify — this is a suggestion list, and the name enquiry
 * (NIBSS via Linq) stays the source of truth.
 */
export function likelyBanks(acct: string, banks: Bank[]): Bank[] {
  if (!/^\d{10}$/.test(acct)) return [];
  const serial = acct.slice(0, 9);
  const check = Number(acct[9]);
  const wallets = phoneShaped(acct) ? banks.filter((b) => WALLET_CODES.has(b.bank_code)) : [];
  const byChecksum = banks.filter(
    (b) => !WALLET_CODES.has(b.bank_code) && nubanCheckDigit(b.bank_code, serial) === check,
  );
  return [...wallets, ...byChecksum];
}
