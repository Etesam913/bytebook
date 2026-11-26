import type { ReactNode } from 'react';
import {
  Modal,
  ModalOverlay,
  type ModalOverlayProps,
} from 'react-aria-components/Modal';

// Dimmed overlay plus centered modal; callers pass their own dismiss behavior.
export function AppModal({
  children,
  ...props
}: Omit<ModalOverlayProps, 'className' | 'children'> & {
  children: ReactNode;
}) {
  return (
    <ModalOverlay
      {...props}
      className="fixed inset-0 z-40 bg-black/40 transition-opacity duration-150 ease-out data-[entering]:opacity-0 data-[exiting]:opacity-0"
    >
      <Modal className="fixed inset-0 z-60 flex items-center justify-center transition duration-150 ease-out data-[entering]:opacity-0 data-[entering]:scale-95 data-[exiting]:opacity-0 data-[exiting]:scale-95">
        {children}
      </Modal>
    </ModalOverlay>
  );
}
