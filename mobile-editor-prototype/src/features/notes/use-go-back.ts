import { useRouter } from 'expo-router';

// Falls back to All Notes when a screen was opened directly, e.g. by a link.
export function useGoBack() {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}
