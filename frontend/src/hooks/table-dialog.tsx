import { lazy, Suspense } from 'react';
import { useSetAtom } from 'jotai/react';
import { openDialogAtom } from '@/atoms';
import { Loader } from '@/icons/loader';
import type { LexicalEditor, RangeSelection } from 'lexical';
import { INSERT_TABLE_COMMAND } from '@lexical/table';
import { $setSelection } from 'lexical';
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
} from '@components/editor/utils/table/table';

const CreateTableDialogChildren = lazy(() =>
  import('@components/dialog/create-table-dialog').then((module) => ({
    default: module.CreateTableDialogChildren,
  }))
);

function parseTableDimension(value: FormDataEntryValue | null, max: number) {
  if (typeof value !== 'string' || !value.trim()) return null;

  const dimension = Number(value);
  if (!Number.isFinite(dimension)) return null;

  return Math.min(Math.max(dimension, 1), max);
}

// Returns a function that opens the "Create Table" dialog for the given editor and selection.
export function useCreateTableDialog(): (
  editor: LexicalEditor,
  editorSelection: RangeSelection | null
) => void {
  const openDialog = useSetAtom(openDialogAtom);

  return (editor: LexicalEditor, editorSelection: RangeSelection | null) => {
    openDialog({
      title: 'Create Table',
      children: (errorText) => (
        <Suspense
          fallback={
            <div className="flex h-40 items-center justify-center">
              <Loader />
            </div>
          }
        >
          <CreateTableDialogChildren errorText={errorText} />
        </Suspense>
      ),
      onSubmit: (formData, setErrorText) => {
        // Cmd+Enter can submit before NumberField clamps on blur.
        const rows = parseTableDimension(
          formData.get('table-rows'),
          MAX_TABLE_ROWS
        );
        if (rows === null) {
          setErrorText(
            `Please enter a valid number of rows (1-${MAX_TABLE_ROWS})`
          );
          return Promise.resolve(false);
        }

        const columns = parseTableDimension(
          formData.get('table-columns'),
          MAX_TABLE_COLUMNS
        );
        if (columns === null) {
          setErrorText(
            `Please enter a valid number of columns (1-${MAX_TABLE_COLUMNS})`
          );
          return Promise.resolve(false);
        }

        try {
          // Clone the selection to avoid stale selection issues
          const clonedSelection = editorSelection?.clone();

          editor.update(() => {
            if (clonedSelection) {
              $setSelection(clonedSelection);
            }
            editor.dispatchCommand(INSERT_TABLE_COMMAND, {
              columns: String(columns),
              rows: String(rows),
              includeHeaders: true,
            });
          });

          return Promise.resolve(true);
        } catch (error) {
          setErrorText(
            error instanceof Error ? error.message : 'Failed to create table'
          );
          return Promise.resolve(false);
        }
      },
    });
  };
}
