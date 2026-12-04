import {
  MutationCache,
  QueryCache,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { StrictMode } from 'react';
import { MotionConfig } from 'motion/react';
import ReactDOM from 'react-dom/client';
import App from '@/App';
import '@/index.css';
import { toast } from 'sonner';
import { DEFAULT_SONNER_OPTIONS } from '@utils/general';
import { QueryError } from '@utils/query';

const rootElem = document.getElementById('root');
if (!rootElem) {
  throw new Error('Root element not found');
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Desktop queries read through Wails even when the machine is offline.
      networkMode: 'always',
      retry: false,
      refetchOnWindowFocus: false,
    },
    mutations: { networkMode: 'always' },
  },
  queryCache: new QueryCache({
    onError: (error) => {
      if (error instanceof QueryError) {
        toast.error(error.message, DEFAULT_SONNER_OPTIONS);
      }
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      if (error instanceof QueryError && mutation.meta?.inlineError !== true) {
        toast.error(error.message, DEFAULT_SONNER_OPTIONS);
      }
    },
  }),
});

ReactDOM.createRoot(rootElem).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </QueryClientProvider>
  </StrictMode>
);
