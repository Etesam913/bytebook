import { useProjectSettings } from '@hooks/project-settings';
import { AppSwitch } from '@components/switch';
import { SettingsRow } from './settings-row';
import { FontFamilyRow } from './appearance/font-family-row';
import { FontSizeRow } from './appearance/font-size-row';
import { DefaultLanguageRow } from './default-language-row';

const CODE_BLOCK_TOGGLES: {
  key:
    | 'codeBlockVimMode'
    | 'codeBlockLineWrapping'
    | 'codeBlockShowLineNumbers';
  title: string;
  description: string;
  ariaLabel: string;
}[] = [
  {
    key: 'codeBlockVimMode',
    title: 'Vim Mode',
    description: 'Enable Vim Mode in code blocks',
    ariaLabel: 'Enable Vim Mode in code blocks',
  },
  {
    key: 'codeBlockLineWrapping',
    title: 'Line Wrapping',
    description:
      'Wrap long lines in code blocks instead of scrolling horizontally',
    ariaLabel: 'Enable line wrapping in code blocks',
  },
  {
    key: 'codeBlockShowLineNumbers',
    title: 'Line Numbers',
    description: 'Show line numbers in code blocks',
    ariaLabel: 'Show line numbers in code blocks',
  },
];

export function CodeBlockPage() {
  const { projectSettings, updateCode } = useProjectSettings();

  return (
    <>
      <FontFamilyRow setting="code-block" isFirst />
      <FontSizeRow setting="code-block" />
      {CODE_BLOCK_TOGGLES.map(({ key, title, description, ariaLabel }) => (
        <SettingsRow key={key} title={title} description={description}>
          <div className="flex items-center gap-1.5">
            <AppSwitch
              isSelected={projectSettings.code[key]}
              onChange={(isSelected: boolean) =>
                updateCode({ [key]: isSelected })
              }
              aria-label={ariaLabel}
            />
          </div>
        </SettingsRow>
      ))}
      <DefaultLanguageRow />
    </>
  );
}
