import { useMemo, useState, useEffect, useRef } from 'react';
import {
  getCountries, getCountryCallingCode, parsePhoneNumberFromString,
  isValidPhoneNumber, getExampleNumber, type CountryCode,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/examples.mobile.json';

/** ISO country code → flag emoji (regional indicator symbols). */
function flagEmoji(cc: string): string {
  return cc.toUpperCase().replace(/./g, (c) => String.fromCodePoint(127397 + c.charCodeAt(0)));
}
function regionName(cc: string): string {
  try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(cc) ?? cc; } catch { return cc; }
}

const sel: React.CSSProperties = { height: 40, padding: '0 8px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none' };
const inp: React.CSSProperties = { height: 40, padding: '0 12px', borderRadius: 10, border: '1px solid var(--line-2)', background: 'var(--surface)', color: 'var(--ink)', fontSize: 13.5, outline: 'none', fontFamily: 'var(--font-mono)' };

/**
 * Phone field with a country-code selector. Validates the national number's
 * length/format per the selected country (libphonenumber-js) and emits the full
 * E.164 string (e.g. +919000000000) — empty string while invalid.
 */
export function PhoneInput({ value, onChange }: { value: string; onChange: (e164: string, valid: boolean) => void }) {
  const init = value ? parsePhoneNumberFromString(value) : undefined;
  const [country, setCountry] = useState<CountryCode>((init?.country as CountryCode) || 'IN');
  const [national, setNational] = useState(init?.nationalNumber?.toString() || '');

  const countries = useMemo(
    () => getCountries()
      .map((c) => ({ code: c, calling: getCountryCallingCode(c), name: regionName(c) }))
      .sort((a, b) => a.name.localeCompare(b.name)),
    [],
  );

  const example = useMemo(() => {
    try { return getExampleNumber(country, examples as never); } catch { return undefined; }
  }, [country]);
  const expectLen = example ? example.nationalNumber.toString().length : 15;
  const valid = national ? isValidPhoneNumber(national, country) : false;

  // emit E.164 (or '') whenever the parts change
  const skip = useRef(true);
  useEffect(() => {
    if (skip.current) { skip.current = false; return; }
    const pn = national && valid ? parsePhoneNumberFromString(national, country) : undefined;
    onChange(pn?.number ?? '', valid);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [national, country]);

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <select value={country} onChange={(e) => setCountry(e.target.value as CountryCode)} style={{ ...sel, maxWidth: 150 }}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>{flagEmoji(c.code)} {c.code} +{c.calling}</option>
          ))}
        </select>
        <input
          value={national}
          onChange={(e) => setNational(e.target.value.replace(/\D/g, '').slice(0, expectLen))}
          placeholder={example?.nationalNumber?.toString() ?? 'number'}
          inputMode="numeric"
          style={{ ...inp, flex: 1, borderColor: national && !valid ? 'var(--err)' : 'var(--line-2)' }}
        />
      </div>
      {national && !valid && (
        <div style={{ fontSize: 12, color: 'var(--err)', marginTop: 5 }}>
          Enter a valid {regionName(country)} mobile number ({expectLen} digits).
        </div>
      )}
    </div>
  );
}
