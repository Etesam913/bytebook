import { lazy } from 'react';
import { HourglassStart } from '@/icons/hourglass-start';
import { SidebarAccordionPanel } from './sidebar-accordion-panel';

const RecentAccordionContent = lazy(() =>
  import('./recent-accordion-content').then((module) => ({
    default: module.RecentAccordionContent,
  }))
);

export function RecentAccordion() {
  const iconSize = '1.1875rem';

  return (
    <SidebarAccordionPanel
      panelKey="recent"
      trigger={{
        'data-testid': 'recent-accordion',
        icon: (
          <HourglassStart
            height={iconSize}
            width={iconSize}
            className="will-change-transform"
          />
        ),
        title: 'Recent',
      }}
    >
      {() => <RecentAccordionContent />}
    </SidebarAccordionPanel>
  );
}
