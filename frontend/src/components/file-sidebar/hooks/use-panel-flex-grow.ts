import { type RefObject, useEffect, useRef } from 'react';
import { useAtom } from 'jotai';
import {
  instantOpenPanelAtom,
  type SidebarFlexWeights,
  type SidebarPanelKey,
} from '@/atoms';
import { type ScalarValue, useScalarEffect } from '@utils/scalar-value';

// Binds a sidebar accordion panel's flex-grow DOM style to its ScalarValue and animates open/close transitions.
export function usePanelFlexGrow({
  panelKey,
  isOpen,
  flexGrowMV,
  storedWeightsRef,
}: {
  panelKey: SidebarPanelKey;
  isOpen: boolean;
  flexGrowMV: ScalarValue;
  storedWeightsRef: RefObject<SidebarFlexWeights>;
}) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [instantOpenPanel, setInstantOpenPanel] = useAtom(instantOpenPanelAtom);

  useScalarEffect(flexGrowMV, (next) => {
    if (panelRef.current) {
      panelRef.current.style.flexGrow = String(next);
    }
  });

  // Animate the panel's flex weight when opened or closed, jumping immediately under reduced motion or instant-open.
  useEffect(() => {
    const target = isOpen ? storedWeightsRef.current[panelKey] : 0;
    const isInstantOpen = isOpen && instantOpenPanel === panelKey;
    if (isInstantOpen) setInstantOpenPanel(null);
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || isInstantOpen) {
      flexGrowMV.jump(target);
      return;
    }
    flexGrowMV.animateTo(target);
  }, [
    isOpen,
    panelKey,
    flexGrowMV,
    storedWeightsRef,
    instantOpenPanel,
    setInstantOpenPanel,
  ]);

  return panelRef;
}
