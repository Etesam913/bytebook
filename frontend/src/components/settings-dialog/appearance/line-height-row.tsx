import { useProjectSettings } from '@hooks/project-settings';
import {
  DEFAULT_EDITOR_LINE_HEIGHT,
  EDITOR_LINE_HEIGHT_STEP,
  MAX_EDITOR_LINE_HEIGHT,
  MIN_EDITOR_LINE_HEIGHT,
  validateEditorLineHeight,
} from '@utils/project-settings';
import { NumberSettingField } from '../number-setting-field';
import { SettingsRow } from '../settings-row';

export function LineHeightRow() {
  const { projectSettings, updateAppearance } = useProjectSettings();

  return (
    <SettingsRow
      title="Editor Line Height"
      description="Controls the line height as a multiple of the font size."
    >
      <NumberSettingField
        ariaLabel="Editor line height"
        resetAriaLabel="Reset editor line height"
        value={projectSettings.appearance.editorLineHeight}
        defaultValue={DEFAULT_EDITOR_LINE_HEIGHT}
        minValue={MIN_EDITOR_LINE_HEIGHT}
        maxValue={MAX_EDITOR_LINE_HEIGHT}
        step={EDITOR_LINE_HEIGHT_STEP}
        maximumFractionDigits={1}
        onCommit={(nextLineHeight) =>
          updateAppearance({
            editorLineHeight: validateEditorLineHeight(nextLineHeight),
          })
        }
      />
    </SettingsRow>
  );
}
