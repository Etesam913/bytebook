/// <reference types="node" />

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { expect, type BrowserContext, type Page } from '@playwright/test';

declare global {
  interface Window {
    __BYTEBOOK_REGISTER_WAILS_MOCK__?: (
      methodId: number,
      payload: unknown
    ) => void;
    __BYTEBOOK_WAILS_MOCKS__?: Map<number, unknown>;
    __BYTEBOOK_WAILS_CALLS__?: Map<number, unknown[][]>;
    __BYTEBOOK_E2E__?: boolean;
  }
}

// Minimal Playwright-side shim that lets us fake any generated Wails binding
// by intercepting the runtime RPC call and short-circuiting it with data.

import { SERVICE_FILES } from './service-files';

type ServiceModules = {
  [SERVICE_FILES.FILE_TREE_SERVICE]: typeof import('@bindings/services/filetreeservice');
  [SERVICE_FILES.FOLDER_SERVICE]: typeof import('@bindings/services/folderservice');
  [SERVICE_FILES.NOTE_SERVICE]: typeof import('@bindings/services/noteservice');
  [SERVICE_FILES.NODE_SERVICE]: typeof import('@bindings/services/nodeservice');
  [SERVICE_FILES.TAGS_SERVICE]: typeof import('@bindings/services/tagsservice');
  [SERVICE_FILES.SEARCH_SERVICE]: typeof import('@bindings/services/searchservice');
  [SERVICE_FILES.SETTINGS_SERVICE]: typeof import('@bindings/services/settingsservice');
};
type MockResponse<Response> = Response extends { data: infer Data }
  ? Omit<Response, 'data'> & { data?: Data }
  : Response;

type ServiceFile = keyof ServiceModules;
type ServiceMethod<File extends ServiceFile> = Extract<
  keyof ServiceModules[File],
  string
>;
type BindingFunction<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
> = Extract<ServiceModules[File][Method], (...args: never[]) => unknown>;
type BindingIdentifier<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
> = { file: File; method: Method };
type BindingMock<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
> = {
  identifier: BindingIdentifier<File, Method>;
  response: NoInfer<
    MockResponse<Awaited<ReturnType<BindingFunction<File, Method>>>>
  >;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const bindingsRoot = path.resolve(__dirname, '../../../bindings');
// Cache the method ids we scrape from the generated bindings so multiple tests
// can reuse them without re-reading disk.
const methodIdCache = new Map<string, number>();
// Track which BrowserContexts already have the fetch shim injected to avoid
// patching the same context more than once.
const patchedContexts = new WeakSet<BrowserContext>();

export async function mockBinding<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
>({
  context,
  identifier,
  response,
}: BindingMock<File, Method> & { context: BrowserContext }) {
  return mockInvalidBindingResponse({ context, identifier, response });
}

// Explicit escape hatch for tests of malformed backend responses.
export async function mockInvalidBindingResponse<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
>({
  context,
  identifier,
  response,
}: {
  context: BrowserContext;
  identifier: BindingIdentifier<File, Method>;
  response: unknown;
}) {
  await ensureFetchIsPatched(context);
  const methodId = getMethodId(identifier);

  // Register the mock payload on the window before any app code runs.
  await context.addInitScript(
    ({ methodId, response }) => {
      window.__BYTEBOOK_REGISTER_WAILS_MOCK__?.(methodId, response);
    },
    { methodId, response }
  );
}

/**
 * Updates an existing mock binding response for the current page without requiring a navigation.
 * Useful when a test needs to change the mocked payload after the app has already loaded.
 */
export async function updateMockBindingResponse<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
>({ page, identifier, response }: BindingMock<File, Method> & { page: Page }) {
  await ensureFetchIsPatched(page.context());
  const methodId = getMethodId(identifier);

  await page.evaluate(
    ({ methodId, response }) => {
      window.__BYTEBOOK_REGISTER_WAILS_MOCK__?.(methodId, response);
    },
    { methodId, response }
  );
}

// Update the current page and register the response for subsequent reloads.
export async function setMockResponse<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
>({ page, identifier, response }: BindingMock<File, Method> & { page: Page }) {
  await updateMockBindingResponse({ page, identifier, response });
  const methodId = getMethodId(identifier);
  await page.addInitScript(
    ({ methodId, response }) => {
      window.__BYTEBOOK_REGISTER_WAILS_MOCK__?.(methodId, response);
    },
    { methodId, response }
  );
}

export async function getMockBindingCalls<
  File extends ServiceFile,
  Method extends ServiceMethod<File>,
>(
  page: Page,
  identifier: BindingIdentifier<File, Method>
): Promise<Parameters<BindingFunction<File, Method>>[]> {
  const methodId = getMethodId(identifier);

  const calls = await page.evaluate((methodId) => {
    const calls = window.__BYTEBOOK_WAILS_CALLS__;

    return calls?.get(methodId) ?? [];
  }, methodId);
  return calls as Parameters<BindingFunction<File, Method>>[];
}

/*
 * Retrieves the method ID for a given binding function by parsing the generated binding file.
 * Looks for the numeric method ID used in `$Call.ByID(<number>)` to keep tests resilient to regeneration.
 * Caches the IDs for repeated access. Throws if the file or method cannot be found.
 *
 * Returns the numeric method ID used for Wails RPC calls.
 */
function getMethodId({
  file,
  method,
}: {
  file: string;
  method: string;
}): number {
  const cacheKey = `${file}::${method}`;

  if (methodIdCache.has(cacheKey)) {
    return methodIdCache.get(cacheKey)!;
  }

  const filePath = path.resolve(bindingsRoot, file);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Binding file not found: ${filePath}`);
  }

  // The generated bindings always call into Wails via `$Call.ByID(<number>)`.
  // Parsing that number keeps our tests resilient to regeneration.
  const contents = fs.readFileSync(filePath, 'utf-8');
  const regex = new RegExp(
    `export\\s+function\\s+${method}\\s*\\([^]*?\\$Call\\.ByID\\((\\d+)`,
    'm'
  );
  const match = contents.match(regex);

  if (!match?.[1]) {
    throw new Error(`Unable to find method id for ${method} in ${file}`);
  }

  const methodId = Number(match[1]);
  methodIdCache.set(cacheKey, methodId);
  return methodId;
}

/**
 * Ensures that the Playwright browser context has a patched fetch method
 * which intercepts Wails backend calls and responds with mocked payloads
 * registered by the test runner. This allows for fast, deterministic
 * end-to-end tests with stubbed backend responses.
 *
 * Wails v3 runtime uses POST requests to `/wails/runtime` with a JSON body:
 *   { object: 0, method: 0, args: { "call-id": "<id>", methodID: <number>, args: [...] } }
 * The response is returned directly as a JSON Response.
 */
async function ensureFetchIsPatched(context: BrowserContext) {
  if (patchedContexts.has(context)) return;
  patchedContexts.add(context);

  if (process.env.PLAYWRIGHT_PRODUCTION !== 'true') {
    const viteOrigin = new URL(
      process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5174'
    ).origin;
    // Bundled Vite can serve its temporary loading document on a later reload
    // too, after discovering a lazy entry. Wait for actual application HTML,
    // just as globalSetup does for the first page; preserve all UI assertions.
    await context.route('**/*', async (route) => {
      const request = route.request();
      if (
        new URL(request.url()).origin !== viteOrigin ||
        request.resourceType() !== 'document' ||
        request.frame().parentFrame()
      ) {
        return route.fallback();
      }
      let response = await route.fetch({ maxRetries: 2 });
      await expect
        .poll(
          async () => {
            const html = await response.text();
            if (html.includes('id="root"')) return true;
            response = await route.fetch({ maxRetries: 2 });
            return (await response.text()).includes('id="root"');
          },
          {
            timeout: 15000,
            message: 'Wait for Vite application HTML on navigation',
          }
        )
        .toBe(true);
      await route.fulfill({ response });
    });
  }

  await context.addInitScript(() => {
    const globalWindow = window;

    globalWindow.__BYTEBOOK_E2E__ = true;

    if (globalWindow.__BYTEBOOK_REGISTER_WAILS_MOCK__) {
      return;
    }

    const mockStore = new Map<number, unknown>();
    const callStore = new Map<number, unknown[][]>();
    globalWindow.__BYTEBOOK_WAILS_MOCKS__ = mockStore;
    globalWindow.__BYTEBOOK_WAILS_CALLS__ = callStore;
    globalWindow.__BYTEBOOK_REGISTER_WAILS_MOCK__ = (methodId, payload) => {
      mockStore.set(methodId, payload);
    };

    const originalFetch = window.fetch.bind(window);

    const browserWindow: Window = window;
    browserWindow.fetch = async (
      input: RequestInfo | URL,
      init?: RequestInit
    ) => {
      const requestUrl =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.toString()
            : input.url;

      if (typeof requestUrl === 'string') {
        try {
          const url = new URL(requestUrl, window.location.origin);

          // Wails v3 uses POST /wails/runtime with JSON body
          if (
            url.pathname === '/wails/runtime' &&
            init?.method === 'POST' &&
            init?.body
          ) {
            const body = JSON.parse(
              typeof init.body === 'string'
                ? init.body
                : new TextDecoder().decode(init.body as ArrayBuffer)
            ) as {
              object?: number;
              method?: number;
              args?: { methodID: number; args?: unknown[] };
            };

            // Call binding: object=0 (Call), method=0 (CallBinding)
            if (body.object === 0 && body.method === 0 && body.args) {
              const methodId = body.args['methodID'];
              const mockResponse = mockStore.get(methodId);

              if (mockResponse !== undefined) {
                const calls = callStore.get(methodId) ?? [];
                calls.push(body.args.args ?? []);
                callStore.set(methodId, calls);
                return new Response(JSON.stringify(mockResponse), {
                  status: 200,
                  headers: { 'Content-Type': 'application/json' },
                });
              }
            }
          }
        } catch {
          // If parsing fails, fall back to the original fetch.
        }
      }

      return originalFetch(input as RequestInfo, init);
    };
  });
}
