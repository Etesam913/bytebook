import { Tabs, TabPanel } from 'react-aria-components/Tabs';
import { SettingsSidebar } from './sidebar';
import { MotionButton } from '@components/buttons';
import { getDefaultButtonVariants } from '@/animations';
import { CodeBlockPage } from './code-block-page';
import { SearchPage } from './search-page';
import { GeneralPage } from './general-page';
import { EditorPage } from './editor-page';

export type SettingsTab = 'general' | 'editor' | 'code-block' | 'search';

export function SettingsDialog() {
  // Enter in an input would implicitly submit the dialog's <form> and close it.
  // React Aria fields already commit on Enter, so only block the submit and keep focus.
  function handleKeyDown(event: React.KeyboardEvent) {
    if (event.key !== 'Enter' || event.defaultPrevented) return;
    if (!(event.target instanceof HTMLInputElement)) return;
    event.preventDefault();
  }

  return (
    <div
      onKeyDown={handleKeyDown}
      className="h-[calc(100vh-10rem)] flex flex-col justify-between overflow-y-hidden"
    >
      <Tabs
        orientation="vertical"
        defaultSelectedKey="general"
        className="flex gap-4 overflow-y-auto"
      >
        <SettingsSidebar />
        <TabPanel id="general" className="overflow-auto pr-5">
          <GeneralPage />
        </TabPanel>
        <TabPanel id="editor" className="overflow-auto pr-5">
          <EditorPage />
        </TabPanel>
        <TabPanel id="code-block" className="overflow-auto pr-5">
          <CodeBlockPage />
        </TabPanel>
        <TabPanel id="search" className="overflow-auto pr-5">
          <SearchPage />
        </TabPanel>
      </Tabs>
      <footer className="border-t border-zinc-200 dark:border-zinc-700 pt-2 pb-3 pr-2 mt-1.5">
        <MotionButton
          type="submit"
          aria-label="Close settings"
          aria-keyshortcuts="Meta+Enter"
          {...getDefaultButtonVariants()}
          className="ml-auto w-36 flex justify-center"
        >
          Close
        </MotionButton>
      </footer>
    </div>
  );
}
