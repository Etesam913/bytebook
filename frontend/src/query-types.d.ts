import '@tanstack/react-query';

type AppQueryMeta = Record<string, unknown> & { inlineError?: boolean };

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: AppQueryMeta;
    queryMeta: AppQueryMeta;
  }
}
