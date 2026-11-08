import { QueryError } from './query';

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.every((item: unknown) => typeof item === 'string')
  );
}

export function readStoredJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

export function readStringArrayField(
  formData: FormData,
  key: string
): string[] {
  const field = formData.get(key);
  if (field === null) return [];
  if (typeof field !== 'string') throw new QueryError(`Invalid ${key}`);
  let value: unknown;
  try {
    value = JSON.parse(field) as unknown;
  } catch {
    throw new QueryError(`Invalid ${key}`);
  }
  if (!isStringArray(value)) throw new QueryError(`Invalid ${key}`);
  return value;
}
