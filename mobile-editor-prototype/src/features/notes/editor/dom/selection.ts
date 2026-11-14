import { $getNodeByKey, type RangeSelection } from 'lexical';
import { textFormatOptions } from '../editor-bridge';

// A remembered selection can outlive the nodes it points at.
export function $isAttached(selection: RangeSelection) {
  return (
    !!$getNodeByKey(selection.anchor.key) &&
    !!$getNodeByKey(selection.focus.key)
  );
}

export function $getActiveFormats(selection: RangeSelection) {
  return textFormatOptions
    .map(([format]) => format)
    .filter((format) => selection.hasFormat(format));
}
