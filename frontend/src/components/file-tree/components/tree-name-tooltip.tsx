import { lazy, Suspense } from 'react';
import type { FileTree } from '@pierre/trees';
import { useTreeNameTooltip } from '../hooks/use-tree-name-tooltip';

const AnchoredTooltip = lazy(() =>
  import('@components/tooltip/tooltip-trigger').then((module) => ({
    default: module.AnchoredTooltip,
  }))
);

export function TreeNameTooltip({ model }: { model: FileTree }) {
  const activeRow = useTreeNameTooltip(model);

  if (!activeRow) return null;
  return (
    <Suspense fallback={null}>
      <AnchoredTooltip
        anchor={activeRow.anchor}
        placement="right"
        className="pointer-events-none [&:not([data-entering]):not([data-exiting])]:opacity-90"
      >
        {activeRow.name}
      </AnchoredTooltip>
    </Suspense>
  );
}
