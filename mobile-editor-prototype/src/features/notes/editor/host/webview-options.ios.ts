import { Linking } from 'react-native';
import {
  blockOptions,
  isBlockType,
  isTextFormat,
  textFormatOptions,
} from '../editor-bridge';
import type { GetWebViewOptions } from './webview-options';

export const getWebViewOptions: GetWebViewOptions = ({
  selection: { block, formats },
  sendCommand,
}) => ({
  keyboardAccessoryMenu: JSON.stringify({
    options: blockOptions.map(([key, label]) => ({
      key,
      label,
      selected: key === block,
    })),
    active: [...formats, block],
  }),
  onMessage: ({ nativeEvent }) => {
    let message: unknown;
    try {
      message = JSON.parse(nativeEvent.data);
    } catch {
      return;
    }
    if (
      typeof message !== 'object' ||
      message === null ||
      !('type' in message) ||
      message.type !== 'bytebookKeyboardAccessory' ||
      !('data' in message)
    )
      return;

    const action = message.data;
    if (typeof action !== 'string') return;
    if (isTextFormat(action)) {
      sendCommand({ action: 'format', format: action });
    } else if (action === 'link') {
      sendCommand({ action });
    } else if (isBlockType(action)) {
      // Tapping the active list button turns the list back into a paragraph.
      const isList = action === 'check' || action === 'bullet';
      sendCommand({
        action: isList && action === block ? 'paragraph' : action,
      });
    }
  },
  onOpenWindow: ({ nativeEvent: { targetUrl } }) => {
    if (/^https?:\/\//i.test(targetUrl))
      void Linking.openURL(targetUrl).catch(console.warn);
  },
  menuItems: textFormatOptions.map(([key, label]) => ({ key, label })),
  onCustomMenuSelection: ({ nativeEvent: { key, selectedText } }) => {
    if (isTextFormat(key) && selectedText) {
      sendCommand({ action: 'format', format: key, selectedText });
    }
  },
});
