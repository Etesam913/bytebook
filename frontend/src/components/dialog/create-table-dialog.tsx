import { DialogSubmitButton } from './dialog-submit-button';
import { DialogErrorText } from '@components/dialog/dialog-error-text';
import { AppNumberField } from '@components/input/number-field';
import {
  MAX_TABLE_COLUMNS,
  MAX_TABLE_ROWS,
} from '@components/editor/utils/table/table';
import { Table } from '@/icons/table';

export function CreateTableDialogChildren({
  errorText,
}: {
  errorText: string;
}) {
  return (
    <>
      <fieldset className="flex flex-col gap-3">
        <AppNumberField
          label="Rows"
          id="table-rows"
          name="table-rows"
          defaultValue={3}
          minValue={1}
          maxValue={MAX_TABLE_ROWS}
          autoFocus
        />
        <AppNumberField
          label="Columns"
          id="table-columns"
          name="table-columns"
          defaultValue={3}
          minValue={1}
          maxValue={MAX_TABLE_COLUMNS}
        />
        <DialogErrorText errorText={errorText} />
      </fieldset>
      <DialogSubmitButton scale={{ hover: 1.05, press: 0.95 }}>
        <span>Create Table</span>
        <Table width="1.25rem" height="1.25rem" />
      </DialogSubmitButton>
    </>
  );
}
