import { lazy } from 'react';
import { useProjectSettingsQuery } from '@hooks/project-settings';
import { PinTack2 } from '@/icons/pin-tack-2';
import { SidebarAccordionPanel } from './sidebar-accordion-panel';

const PinnedAccordionContent = lazy(() =>
  import('./pinned-accordion-content').then((module) => ({
    default: module.PinnedAccordionContent,
  }))
);

export function PinnedAccordion() {
  const {
    data: { pinnedNotes },
  } = useProjectSettingsQuery();

  return (
    <SidebarAccordionPanel
      panelKey="pinned"
      trigger={{
        'data-testid': 'pinned-accordion',
        icon: (
          <PinTack2
            className="will-change-transform"
            width="1.25rem"
            height="1.25rem"
          />
        ),
        title: `Pinned (${pinnedNotes.size})`,
      }}
    >
      {() => <PinnedAccordionContent />}
    </SidebarAccordionPanel>
  );
}
