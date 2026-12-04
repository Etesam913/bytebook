import type { Languages } from '@/types';

type LanguageMeta = {
  label: string;
  tabSize: number;
};

export const languageMeta: Record<Languages, LanguageMeta> = {
  python: { label: 'Python', tabSize: 4 },
  go: { label: 'Go', tabSize: 4 },
  javascript: { label: 'JavaScript', tabSize: 2 },
  java: { label: 'Java', tabSize: 2 },
  text: { label: 'Plain text', tabSize: 2 },
};
