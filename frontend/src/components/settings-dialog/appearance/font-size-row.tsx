import { useProjectSettings } from '@hooks/project-settings';
import {
  DEFAULT_CODE_BLOCK_FONT_SIZE,
  DEFAULT_EDITOR_FONT_SIZE,
  MAX_CODE_BLOCK_FONT_SIZE,
  MAX_EDITOR_FONT_SIZE,
  MIN_CODE_BLOCK_FONT_SIZE,
  MIN_EDITOR_FONT_SIZE,
  validateCodeBlockFontSize,
  validateEditorFontSize,
} from '@utils/project-settings';
import { NumberSettingField } from '../number-setting-field';
import { SettingsRow } from '../settings-row';

type FontSizeSetting = 'editor' | 'code-block';

const fontSizeCopy: Record<
  FontSizeSetting,
  {
    title: string;
    description: string;
    ariaLabel: string;
    defaultValue: number;
    minValue: number;
    maxValue: number;
    validate: (fontSize: unknown) => number;
  }
> = {
  editor: {
    title: 'Editor Default Font Size',
    description: 'Controls the font size in pixels.',
    ariaLabel: 'Editor font size',
    defaultValue: DEFAULT_EDITOR_FONT_SIZE,
    minValue: MIN_EDITOR_FONT_SIZE,
    maxValue: MAX_EDITOR_FONT_SIZE,
    validate: validateEditorFontSize,
  },
  'code-block': {
    title: 'Code Block Font Size',
    description: 'Controls the font size in pixels for code blocks.',
    ariaLabel: 'Code block font size',
    defaultValue: DEFAULT_CODE_BLOCK_FONT_SIZE,
    minValue: MIN_CODE_BLOCK_FONT_SIZE,
    maxValue: MAX_CODE_BLOCK_FONT_SIZE,
    validate: validateCodeBlockFontSize,
  },
};

export function FontSizeRow({ setting }: { setting: FontSizeSetting }) {
  const { projectSettings, updateAppearance, updateCode } =
    useProjectSettings();
  const copy = fontSizeCopy[setting];
  const currentFontSize =
    setting === 'editor'
      ? projectSettings.appearance.editorFontSize
      : projectSettings.code.codeBlockFontSize;

  function updateFontSize(nextFontSize: number) {
    const fontSize = copy.validate(nextFontSize);
    if (setting === 'editor') updateAppearance({ editorFontSize: fontSize });
    else updateCode({ codeBlockFontSize: fontSize });
  }

  return (
    <SettingsRow title={copy.title} description={copy.description}>
      <NumberSettingField
        ariaLabel={copy.ariaLabel}
        resetAriaLabel={`Reset ${copy.ariaLabel.toLowerCase()}`}
        value={currentFontSize}
        defaultValue={copy.defaultValue}
        minValue={copy.minValue}
        maxValue={copy.maxValue}
        step={1}
        maximumFractionDigits={0}
        onCommit={updateFontSize}
      />
    </SettingsRow>
  );
}
