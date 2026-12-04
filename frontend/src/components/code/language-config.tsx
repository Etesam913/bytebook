import { JSX } from 'react';
import { PythonLogo } from '@/icons/python-logo';
import { GolangLogo } from '@/icons/golang-logo';
import { JavascriptLogo } from '@/icons/javascript-logo';
import { JavaLogo } from '@/icons/java-logo';
import { SquareCode } from '@/icons/square-code';
import { Languages } from '@/types';
import { languageMeta } from './language-meta';

type LanguageDisplayConfig = {
  icon: JSX.Element;
  label: string;
  tabSize: number;
};

export const languageDisplayConfig: Record<Languages, LanguageDisplayConfig> = {
  python: {
    ...languageMeta.python,
    icon: <PythonLogo width="1.125rem" height="1.125rem" />,
  },
  go: {
    ...languageMeta.go,
    icon: <GolangLogo width="1.125rem" height="1.125rem" />,
  },
  javascript: {
    ...languageMeta.javascript,
    icon: <JavascriptLogo width="1.125rem" height="1.125rem" />,
  },
  java: {
    ...languageMeta.java,
    icon: <JavaLogo width="1.125rem" height="1.125rem" />,
  },
  text: {
    ...languageMeta.text,
    icon: <SquareCode width="1.125rem" height="1.125rem" />,
  },
};
