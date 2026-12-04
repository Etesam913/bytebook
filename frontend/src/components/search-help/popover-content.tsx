import { useState } from 'react';
import { Dialog as AriaDialog } from 'react-aria-components/Dialog';
import { OverlayArrow, Popover } from 'react-aria-components/Popover';
import { PreviewTrigger } from 'react-aria-components/PreviewTrigger';
import { AppIconButton } from '@components/buttons';
import { CircleInfo } from '@/icons/circle-info';
import { cn } from '@utils/string-formatting';

const SEARCH_HELP_SECTIONS: {
  label: string;
  examples: { query: string; description: string }[];
}[] = [
  {
    label: 'Basics',
    examples: [
      {
        query: '"docker compose"',
        description: 'Match the exact phrase "docker compose".',
      },
      {
        query: 'auth AND -middleware',
        description: 'Match "auth"; use - to exclude "middleware".',
      },
      {
        query: 'auth OR middleware',
        description: 'Notes containing either "auth" or "middleware".',
      },
    ],
  },
  {
    label: 'Files',
    examples: [
      { query: 'f:readme', description: 'Files or folders named "readme".' },
      {
        query: 'f:jobs/applications/job-1.md',
        description:
          'Files named "job-1.md" in the "jobs/applications" folder.',
      },
    ],
  },
  {
    label: 'Tags',
    examples: [{ query: '#todo', description: 'Notes tagged with "todo".' }],
  },
  {
    label: 'Type',
    examples: [
      {
        query: 't:folder',
        description: 'Folders in Quick Open; use t:note for notes.',
      },
      {
        query: 'type:attachment',
        description: 'Limit results to attachments.',
      },
    ],
  },
  {
    label: 'Sort',
    examples: [
      {
        query: 's:created',
        description: 'Sort by creation time (newest first).',
      },
      {
        query: 'sort:updated_asc',
        description: 'Sort by last update time, oldest first.',
      },
      {
        query: 'sort:size_desc',
        description: 'Sort by size, largest first.',
      },
    ],
  },
];

// Folder-type search is only available in Quick Open.
const FILTER_HELP_SECTIONS = SEARCH_HELP_SECTIONS.filter(
  (section) => section.label !== 'Type'
);

function SearchHelpSections({
  sections,
}: {
  sections: typeof SEARCH_HELP_SECTIONS;
}) {
  return (
    <div className="flex flex-col gap-3">
      {sections.map((section) => (
        <div key={section.label} className="flex flex-col gap-1.5">
          <h3 className="text-[0.7rem] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {section.label}
          </h3>
          <dl className="flex flex-col gap-1">
            {section.examples.map((example) => (
              <div key={example.query} className="flex flex-col pb-1">
                <dt>
                  <code className="font-mono text-xs text-zinc-700 dark:text-zinc-200 wrap-break-word">
                    {example.query}
                  </code>
                </dt>
                <dd className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                  {example.description}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
    </div>
  );
}

export function SearchHelpPopoverContent({
  includeTypeSection,
  ariaLabel,
  placement,
  initialOpen,
}: {
  includeTypeSection: boolean;
  ariaLabel: string;
  placement: 'top' | 'bottom' | 'left' | 'right';
  initialOpen: boolean;
}) {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const sections = includeTypeSection
    ? SEARCH_HELP_SECTIONS
    : FILTER_HELP_SECTIONS;

  return (
    <PreviewTrigger
      delay={250}
      closeDelay={150}
      isOpen={isOpen}
      onOpenChange={setIsOpen}
    >
      <AppIconButton
        slot={null}
        aria-label={ariaLabel}
        onPress={() => setIsOpen((open) => !open)}
        className="p-0.5 text-zinc-500 dark:text-zinc-400"
      >
        <CircleInfo width="0.875rem" height="0.875rem" />
      </AppIconButton>
      <Popover
        placement={placement}
        offset={8}
        className={({ isEntering, isExiting, placement: actualPlacement }) =>
          cn(
            'group rounded-md px-2.5 py-2 text-sm shadow-md border bg-zinc-50/97 dark:bg-zinc-750/97 border-zinc-300 dark:border-zinc-600 max-w-xs max-h-[70vh] overflow-y-auto z-1000 outline-none will-change-transform transition motion-reduce:transition-none',
            isEntering && 'duration-150 ease-out',
            isExiting && 'duration-75 ease-in',
            (isEntering || isExiting) && 'opacity-0',
            isEntering && actualPlacement === 'top' && 'translate-y-1',
            isEntering && actualPlacement === 'bottom' && '-translate-y-1',
            isEntering && actualPlacement === 'left' && 'translate-x-1',
            isEntering && actualPlacement === 'right' && '-translate-x-1'
          )
        }
      >
        <OverlayArrow>
          <svg
            aria-hidden="true"
            width={10}
            height={10}
            viewBox="0 0 10 10"
            className="block fill-zinc-50/97 dark:fill-zinc-750/97 stroke-zinc-300 dark:stroke-zinc-600 group-data-[placement=bottom]:rotate-180 group-data-[placement=left]:-rotate-90 group-data-[placement=right]:rotate-90"
          >
            <path d="M0 0 L5 5 L10 0" />
          </svg>
        </OverlayArrow>
        <AriaDialog aria-label={ariaLabel} className="outline-none">
          <SearchHelpSections sections={sections} />
        </AriaDialog>
      </Popover>
    </PreviewTrigger>
  );
}
