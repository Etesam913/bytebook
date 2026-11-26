import { FileTree } from '@components/file-tree';
import { Note } from '@/icons/page';
import { SidebarAccordionPanel } from '../sidebar-accordion-panel';
export function MyFilesAccordion() {
  return (
    <SidebarAccordionPanel
      panelKey="files"
      trigger={{
        icon: (
          <Note
            width="1.125rem"
            height="1.125rem"
            strokeWidth={1.75}
            className="will-change-transform"
          />
        ),
        title: 'Files',
      }}
    >
      <div className="flex flex-1 flex-col min-h-0 overflow-hidden [scrollbar-width:none]">
        <FileTree />
      </div>
    </SidebarAccordionPanel>
  );
}
