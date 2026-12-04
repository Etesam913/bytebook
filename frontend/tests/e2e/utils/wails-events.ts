import type { BrowserContext, Page } from '@playwright/test';
import type { Events as WailsEvents } from '@wailsio/runtime';

/**
 * Tracks which contexts have already been set up for event handling.
 */
const setupContexts = new WeakSet<BrowserContext>();

/**
 * Gives browser events the window identity used by emitWailsEvent.
 *
 * Call this once per context, typically in beforeEach.
 */
export async function setupWailsEvents(context: BrowserContext): Promise<void> {
  if (setupContexts.has(context)) return;
  setupContexts.add(context);

  // Native events are scoped to their sender window. Vite has no runtime to
  // answer Window.Name(), so use the same window identity as emitWailsEvent.
  await context.route('**/wails/runtime', async (route) => {
    const body = route.request().postDataJSON() as {
      object: number;
      method: number;
    };

    if (body.object === 6 && body.method === 18) {
      await route.fulfill({ json: 'test' });
    } else {
      await route.fallback();
    }
  });
}

type EventWithoutData = {
  [E in WailsEvents.WailsEventName]: undefined extends WailsEvents.WailsEventData<E>
    ? E
    : never;
}[WailsEvents.WailsEventName];

// Dispatch through the same Wails runtime used by the application listeners.
export async function emitWailsEvent<E extends WailsEvents.WailsEventName>({
  page,
  eventName,
  data,
  sender = 'test',
}: { page: Page; eventName: E; sender?: string } & (
  | { data: NoInfer<WailsEvents.WailsEventData<E>> }
  | { eventName: EventWithoutData; data?: undefined }
)): Promise<void> {
  await page.evaluate(
    ({ eventName, data, sender }) => {
      const globalWindow = window as typeof window & {
        _wails: {
          dispatchWailsEvent: (event: {
            name: string;
            data: unknown;
            sender: string;
          }) => void;
        };
      };
      if (!globalWindow._wails?.dispatchWailsEvent) {
        throw new Error('Wails event dispatch is unavailable');
      }

      globalWindow._wails.dispatchWailsEvent({ name: eventName, data, sender });
    },
    { eventName, data, sender }
  );
}
