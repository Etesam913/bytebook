import '@testing-library/jest-dom';
import { JSDOM } from 'jsdom';

// Create a lightweight DOM for the Bun test environment.
const dom = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost',
});

const domWindow = dom.window as unknown as typeof globalThis;

Object.assign(globalThis, {
  window: domWindow,
  document: domWindow.document,
  navigator: domWindow.navigator,
  KeyboardEvent: domWindow.KeyboardEvent,
  MouseEvent: domWindow.MouseEvent,
  MutationObserver: domWindow.MutationObserver,
  HTMLElement: domWindow.HTMLElement,
  HTMLAnchorElement: domWindow.HTMLAnchorElement,
  Node: domWindow.Node,
  Element: domWindow.Element,
  localStorage: domWindow.localStorage,
  customElements: domWindow.customElements,
});

// Align the computed style helper with the JSDOM window.
globalThis.getComputedStyle = domWindow.getComputedStyle.bind(domWindow);
