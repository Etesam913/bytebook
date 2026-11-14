import { ToolbarButton, ToolbarScreen } from '../toolbar-screen';
import { TAG_SEARCH_PROMPT } from './tags';
// A value imported from here would resolve back to this file on iOS.
import type { TagsShellProps } from './tags-shell';

// Native title, buttons and search field, so they match the system style.
export function TagsShell({
  onTermChange,
  termResetKey,
  onCancel,
  onSave,
  children,
}: TagsShellProps) {
  return (
    <ToolbarScreen
      title="Edit Tags"
      search={{
        prompt: TAG_SEARCH_PROMPT,
        onChange: onTermChange,
        resetKey: termResetKey,
      }}
      items={
        <>
          <ToolbarButton
            placement="cancellationAction"
            label="Cancel"
            systemImage="xmark"
            onPress={onCancel}
          />
          <ToolbarButton
            placement="confirmationAction"
            label="Save"
            systemImage="checkmark"
            onPress={onSave}
          />
        </>
      }
    >
      {children}
    </ToolbarScreen>
  );
}
