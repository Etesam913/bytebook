// A port of the desktop tokenizer in internal/search/tokens.go.
export type SearchToken = {
  text: string;
  // Quoted, so matched as a phrase.
  isExact: boolean;
  isNegated: boolean;
  // Joins this token to the next one.
  operator: 'AND' | 'OR';
};

const OPERATORS: Record<string, SearchToken['operator'] | undefined> = {
  AND: 'AND',
  '&&': 'AND',
  OR: 'OR',
  '||': 'OR',
};

export function appendToken({
  tokens,
  text,
  isExact,
  isNegated,
}: {
  tokens: SearchToken[];
  text: string;
  isExact: boolean;
  isNegated: boolean;
}) {
  // Only a quoted token may be empty, e.g. "".
  if (text === '' && !isExact) return;
  // An unquoted operator sets how the previous token joins the next one.
  const operator = isExact ? undefined : OPERATORS[text.toUpperCase()];
  if (operator) {
    const previous = tokens.at(-1);
    if (previous) previous.operator = operator;
    return;
  }
  tokens.push({ text, isExact, isNegated, operator: 'AND' });
}

export function parseTokens(input: string): SearchToken[] {
  const tokens: SearchToken[] = [];
  let current = '';
  let inQuotes = false;
  let negated = false;
  const push = (isExact: boolean) => {
    appendToken({ tokens, text: current, isExact, isNegated: negated });
    current = '';
    negated = false;
  };
  for (const char of input) {
    if (char === '"') {
      inQuotes = !inQuotes;
      if (!inQuotes) push(true);
    } else if (inQuotes) current += char;
    else if (char === ' ') push(false);
    else if (char === '-' && current === '' && !negated) negated = true;
    else current += char;
  }
  // An unclosed quote drops its trailing text, as on desktop.
  if (current && !inQuotes) push(false);
  return tokens;
}
