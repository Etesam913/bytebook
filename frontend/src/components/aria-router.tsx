import type { ReactNode } from 'react';
import { RouterProvider } from 'react-aria-components';
import { useLocation } from 'wouter';

// Lets RAC Link and MenuItem href navigate through wouter instead of a full reload.
export function AriaRouter({ children }: { children: ReactNode }) {
  const [, navigate] = useLocation();
  return (
    <RouterProvider navigate={(href) => navigate(href)}>
      {children}
    </RouterProvider>
  );
}
