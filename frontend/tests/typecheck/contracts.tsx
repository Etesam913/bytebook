import { createStore } from 'jotai';
import { fileSidebarOpenStateAtom } from '@/atoms';
import { easingFunctions } from '@/animations';
import { $tableActions } from '@components/editor/utils/table/table-actions';
import { QueryClient } from '@tanstack/react-query';
import { projectSettingsQueries } from '@hooks/project-settings';
import { tagQueries } from '@hooks/tags';
import { createFilePath, type NotesPath } from '@utils/path';
import { createSelectionKey } from '@utils/selection';
import { Dropdown } from '@components/dropdown';
import { AppTextField } from '@components/input/text-field';
import { type EditorBlockTypes, type Languages } from '@/types';
import {
  mockBinding,
  mockInvalidBindingResponse,
} from '../e2e/utils/mock-binding';
import { emitWailsEvent } from '../e2e/utils/wails-events';
import { SERVICE_FILES } from '../e2e/utils/service-files';
import type { BrowserContext, Page } from '@playwright/test';

export function checkContracts(context: BrowserContext, page: Page) {
  const client = new QueryClient();
  // @ts-expect-error Omit an unchanged panel rather than overwriting it with undefined.
  createStore().set(fileSidebarOpenStateAtom, { files: undefined });

  // @ts-expect-error Easing keys remain finite.
  void easingFunctions['ease-out-typo'];

  // @ts-expect-error Table actions remain finite.
  void $tableActions['delete-typo'];

  // @ts-expect-error Settings cache values must match the query function.
  client.setQueryData(projectSettingsQueries.settings().queryKey, 'wrong');

  const tags = client.getQueryData(tagQueries.forNotes(['note.md']).queryKey);
  // @ts-expect-error A sparse tag map can omit a path.
  const totalTags: string[] = tags?.['missing.md'];

  // @ts-expect-error A raw string has not crossed the path constructor boundary.
  const rawPath: NotesPath = 'note.md';

  // @ts-expect-error Unsupported block names must not silently do nothing.
  const block: EditorBlockTypes = 'paragaph';

  // @ts-expect-error Selection prefixes are finite.
  createSelectionKey('unknown', 'note.md');

  const file = createFilePath('folder/note.md');
  if (file) {
    // @ts-expect-error Encoded paths cannot be substituted for service paths.
    const servicePath: NotesPath = file.encodedPath;
    void servicePath;
  }

  // @ts-expect-error These wrappers support string class names.
  const input = <AppTextField className={() => 'ignored'} />;

  const dropdown = (
    <Dropdown
      items={[{ value: 'python', label: 'Python', textValue: 'Python' }]}
      value="python"
      onChange={(item) => {
        const language: Languages = item.value;
        // @ts-expect-error The selected value remains the literal python.
        const other: 'go' = item.value;
        void [language, other];
      }}
    />
  );

  // @ts-expect-error Event payloads must match the generated backend contract.
  void emitWailsEvent({ page, eventName: 'window:fullscreen', data: 'yes' });

  void mockBinding({
    context,
    // @ts-expect-error Misspelled RPC methods are rejected.
    identifier: { file: SERVICE_FILES.NOTE_SERVICE, method: 'GetNoteMarkdon' },
    response: { success: true, message: '', data: 'Markdown' },
  });

  void mockBinding({
    context,
    identifier: { file: SERVICE_FILES.NOTE_SERVICE, method: 'GetNoteMarkdown' },
    // @ts-expect-error A markdown read must return a string payload.
    response: { success: true, message: '', data: 42 },
  });

  // Malformed responses are intentional only through this explicit escape hatch.
  void mockInvalidBindingResponse({
    context,
    identifier: { file: SERVICE_FILES.NOTE_SERVICE, method: 'GetNoteMarkdown' },
    response: { data: 42 },
  });
  void [totalTags, rawPath, block, input, dropdown];
}
