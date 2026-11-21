import path from 'node:path';
import { wailsTypedEvents } from './plugins.ts';

export default wailsTypedEvents(
  path.resolve(import.meta.dirname, '../bindings')
);
