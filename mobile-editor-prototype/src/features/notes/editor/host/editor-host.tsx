import {
  createContext,
  use,
  useEffect,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  Platform,
  View,
  useWindowDimensions,
} from 'react-native';
import { useResolveClassNames } from 'uniwind';
import Editor from '../dom/editor';
import type {
  EditorAction,
  EditorCommand,
  EditorRef,
  EditorSelectionState,
  EditorSnapshot,
} from '../editor-bridge';
import { getWebViewOptions } from './webview-options';

type Rect = { x: number; y: number; width: number; height: number };

type EditorHostApi = {
  reserveSession: () => number;
  open: (session: number, body: string | undefined) => void;
  close: (session: number) => void;
  setRect: (rect: Rect) => void;
  sendCommand: (action: EditorAction) => void;
  // Resolves null when the editor does not answer in time.
  requestSnapshot: () => Promise<EditorSnapshot | null>;
};

type EditorHostState = {
  readySession: number;
  selection: EditorSelectionState;
};

const initialSelection: EditorSelectionState = {
  block: 'paragraph',
  formats: [],
};

// Shared with the note route so the editor and its screen fade together.
export const FADE_MS = 150;

const ApiContext = createContext<EditorHostApi | null>(null);
const StateContext = createContext<EditorHostState | null>(null);

export function useEditorHost() {
  const api = use(ApiContext);
  const state = use(StateContext);
  if (!api || !state) throw new Error('EditorHostProvider is missing');
  return { api, ...state };
}

// Keeps one editor web view alive for the whole app, since creating one and
// loading the editor page costs about two seconds per note.
export function EditorHostProvider({ children }: { children: ReactNode }) {
  const { backgroundColor } = useResolveClassNames(
    'bg-zinc-50 dark:bg-zinc-900'
  );
  const window = useWindowDimensions();
  const editor = useRef<EditorRef>(null);
  const sessions = useRef(0);
  const current = useRef(0);
  const requests = useRef(0);
  const pending = useRef<{
    id: number;
    timer: ReturnType<typeof setTimeout>;
    resolve: (snapshot: EditorSnapshot | null) => void;
  } | null>(null);
  const [doc, setDoc] = useState<{
    session: number;
    body: string | undefined;
    open: boolean;
  }>({ session: 0, body: undefined, open: false });
  const [rect, setRect] = useState<Rect | null>(null);
  const [readySession, setReadySession] = useState(-1);
  const [selection, setSelection] = useState(initialSelection);
  const [command, setCommand] = useState<EditorCommand | null>(null);
  const [webViewKey, setWebViewKey] = useState(0);

  function sendCommand(action: EditorAction) {
    setCommand((previous) => ({ ...action, id: (previous?.id ?? 0) + 1 }));
  }

  // Built once so effects depending on it never re-run and reload the note.
  const [api] = useState<EditorHostApi>(() => ({
    reserveSession: () => ++sessions.current,
    open(session, body) {
      current.current = session;
      setDoc({ session, body, open: true });
      setSelection(initialSelection);
      // A leftover command would replay against the newly loaded note.
      setCommand(null);
    },
    close(session) {
      // A screen can unmount after the next note has already opened.
      if (current.current !== session) return;
      Keyboard.dismiss();
      setDoc((value) => (value.open ? { ...value, open: false } : value));
    },
    setRect(next) {
      setRect((value) =>
        value?.x === next.x &&
        value.y === next.y &&
        value.width === next.width &&
        value.height === next.height
          ? value
          : next
      );
    },
    sendCommand,
    requestSnapshot() {
      return new Promise((resolve) => {
        const request = editor.current?.requestSnapshot;
        if (!request || pending.current) {
          resolve(null);
          return;
        }
        const id = ++requests.current;
        const timer = setTimeout(() => {
          pending.current = null;
          resolve(null);
        }, 2000);
        pending.current = { id, timer, resolve };
        request(id);
      });
    },
  }));

  async function onSnapshot(id: number, snapshot: EditorSnapshot) {
    const request = pending.current;
    if (request?.id !== id) return;
    clearTimeout(request.timer);
    pending.current = null;
    request.resolve(snapshot);
  }

  async function onReady(session: number) {
    setReadySession(session);
  }

  async function onSelectionChange(value: EditorSelectionState) {
    setSelection(value);
  }

  const size = rect
    ? { width: rect.width, height: rect.height }
    : { width: window.width, height: window.height };
  // Stays hidden until the open note has rendered, so the last one never shows.
  const visible = doc.open && rect !== null && readySession === doc.session;

  const [opacity] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(opacity, {
      toValue: visible ? 1 : 0,
      duration: FADE_MS,
      useNativeDriver: true,
    }).start();
  }, [opacity, visible]);

  return (
    <ApiContext value={api}>
      <StateContext value={{ readySession, selection }}>
        {children}
        <Animated.View
          pointerEvents={visible ? 'auto' : 'none'}
          style={{
            position: 'absolute',
            left: rect?.x ?? 0,
            top: rect?.y ?? 0,
            opacity,
            ...size,
          }}
        >
          <Editor
            key={webViewKey}
            ref={editor}
            session={doc.session}
            // The iOS WebView embeds props in a JavaScript template literal.
            encodedBody={
              doc.body === undefined ? undefined : encodeURIComponent(doc.body)
            }
            onSnapshot={onSnapshot}
            onReady={onReady}
            dom={{
              style: { ...size, backgroundColor },
              containerStyle: size,
              useExpoDOMWebView: false,
              // iOS can kill a hidden web view's process; start a fresh one.
              onContentProcessDidTerminate: () => {
                // Expo only builds the ref's bridge when the ref is empty.
                editor.current = null;
                setWebViewKey((value) => value + 1);
              },
              ...getWebViewOptions({ selection, sendCommand }),
            }}
            command={command}
            onSelectionChange={onSelectionChange}
            nativeSelectionMenu={Platform.OS === 'ios'}
          />
        </Animated.View>
      </StateContext>
    </ApiContext>
  );
}

// Marks where the shared editor sits on the note screen.
export function EditorSlot({ ready }: { ready: boolean }) {
  const { api } = useEditorHost();
  const slot = useRef<ComponentRef<typeof View>>(null);

  return (
    <View
      ref={slot}
      className="flex-1"
      onLayout={() => {
        slot.current?.measureInWindow((x, y, width, height) => {
          if (width > 0 && height > 0) api.setRect({ x, y, width, height });
        });
      }}
    >
      {!ready && (
        <View className="absolute inset-0 items-center justify-center">
          <ActivityIndicator accessibilityLabel="Loading note" />
        </View>
      )}
    </View>
  );
}
