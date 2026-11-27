import { useProjectSettings } from '@hooks/project-settings';
import { AppSwitch } from '@components/switch';
import { EmptyLinePlaceholderRow } from './appearance/empty-line-placeholder-row';
import { FontFamilyRow } from './appearance/font-family-row';
import { FontSizeRow } from './appearance/font-size-row';
import { LineHeightRow } from './appearance/line-height-row';
import { NoteWidthRow } from './appearance/note-width-row';
import { TableOfContentsRow } from './appearance/table-of-contents-row';
import { SettingsRow } from './settings-row';

const EDITOR_TOGGLES: {
  key:
    | 'showFloatingToolbar'
    | 'editorSpellCheck'
    | 'editorAutoCorrect'
    | 'showLastUpdated';
  title: string;
  description: string;
  ariaLabel: string;
}[] = [
  {
    key: 'showFloatingToolbar',
    title: 'Show Floating Toolbar',
    description: 'Show the floating formatting toolbar when selecting text',
    ariaLabel: 'Show floating toolbar when selecting text',
  },
  {
    key: 'editorSpellCheck',
    title: 'Spell Check',
    description: 'Check spelling while typing in the note editor',
    ariaLabel: 'Enable spell check in the note editor',
  },
  {
    key: 'editorAutoCorrect',
    title: 'Autocorrect',
    description:
      'Automatically correct spelling while typing in the note editor',
    ariaLabel: 'Enable autocorrect in the note editor',
  },
  {
    key: 'showLastUpdated',
    title: 'Show Last Updated',
    description: 'Display the last updated timestamp in the bottom bar',
    ariaLabel: 'Show last updated timestamp in the bottom bar',
  },
];

export function EditorPage() {
  const { projectSettings, updateAppearance } = useProjectSettings();

  return (
    <>
      <FontSizeRow setting="editor" />
      <LineHeightRow />
      <FontFamilyRow setting="editor" />
      <NoteWidthRow />
      <EmptyLinePlaceholderRow />
      <TableOfContentsRow />
      {EDITOR_TOGGLES.map(({ key, title, description, ariaLabel }) => (
        <SettingsRow key={key} title={title} description={description}>
          <div className="flex items-center gap-1.5">
            <AppSwitch
              isSelected={projectSettings.appearance[key]}
              onChange={(isSelected: boolean) =>
                updateAppearance({ [key]: isSelected })
              }
              aria-label={ariaLabel}
            />
          </div>
        </SettingsRow>
      ))}
    </>
  );
}
