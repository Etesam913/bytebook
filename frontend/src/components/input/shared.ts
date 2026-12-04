import type { InputHTMLAttributes, Ref } from 'react';

export const labelStyles =
  'text-sm cursor-pointer pb-2 text-zinc-500 dark:text-zinc-300';

export const inputStyles =
  'bg-zinc-50 dark:bg-zinc-700 py-1 px-2 rounded-md border-2 border-zinc-150 dark:border-zinc-600 w-full outline-none focus:border-(--accent-color)';

export type SharedExtras = {
  className?: string | undefined;
  maxLength?: number | undefined;
  label?: string;
  placeholder?: string;
  inputClassName?: string;
  inputAttrs?: Pick<
    InputHTMLAttributes<HTMLInputElement>,
    'onClick' | 'onFocus'
  >;
  // Routed to the underlying input element.
  autoCapitalize?: string;
  // Accepts boolean or string; coerced to react-aria's string form.
  spellCheck?: boolean | 'true' | 'false';
  ref?: Ref<HTMLInputElement>;
};

export function spellCheckToString(
  value: boolean | 'true' | 'false' | undefined
): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  return value;
}
