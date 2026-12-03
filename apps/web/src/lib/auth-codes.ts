type Entry = { code: string; expires: number };

const globalStore = globalThis as unknown as { __flowstateCodes?: Map<string, Entry> };
const codes: Map<string, Entry> = globalStore.__flowstateCodes ?? new Map();
globalStore.__flowstateCodes = codes;

export function setCode(email: string, code: string) {
  codes.set(email.toLowerCase(), { code, expires: Date.now() + 5 * 60 * 1000 });
}

export function verifyCode(email: string, code: string) {
  const entry = codes.get(email.toLowerCase());
  if (!entry || entry.expires < Date.now()) return false;
  if (entry.code !== code) return false;
  codes.delete(email.toLowerCase());
  return true;
}
