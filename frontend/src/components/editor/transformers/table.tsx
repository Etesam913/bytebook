import type { ElementTransformer, Transformer } from '@lexical/markdown';
import {
  $convertFromMarkdownString,
  $convertToMarkdownString,
  isTableRowDivider,
} from '@lexical/markdown';
import {
  $createTableCellNode,
  $createTableNode,
  $createTableRowNode,
  $isTableCellNode,
  $isTableNode,
  $isTableRowNode,
  TableCellHeaderStates,
  TableCellNode,
  TableNode,
  TableRowNode,
} from '@lexical/table';
import { $isParagraphNode, $isTextNode, type LexicalNode } from 'lexical';

// Very primitive table setup
const TABLE_ROW_REG_EXP = /^(?:\|)(.+)(?:\|)\s?$/;

function getTableColumnsSize(table: TableNode) {
  return table
    .getChildren()
    .reduce(
      (max, row) =>
        $isTableRowNode(row) ? Math.max(max, row.getChildrenSize()) : max,
      0
    );
}

// Pads short rows with empty cells, matching the row's header state
function padTableRows({
  table,
  columns,
  transformers,
}: {
  table: TableNode;
  columns: number;
  transformers: Transformer[];
}) {
  for (const row of table.getChildren()) {
    if (!$isTableRowNode(row)) continue;
    const firstCell = row.getFirstChild();
    const isHeaderRow = $isTableCellNode(firstCell) && firstCell.hasHeader();
    for (let i = row.getChildrenSize(); i < columns; i++) {
      const cell = createTableCell('', transformers);
      if (isHeaderRow) cell.toggleHeaderStyle(TableCellHeaderStates.ROW);
      row.append(cell);
    }
  }
}

const createTableCell = (
  textContent: string,
  transformers: Transformer[]
): TableCellNode => {
  const cleanedTextContent = textContent.replace(/\\n/g, '\n');
  const cell = $createTableCellNode(TableCellHeaderStates.NO_STATUS);
  $convertFromMarkdownString(cleanedTextContent, transformers, cell);
  return cell;
};

const mapToTableCells = (
  textContent: string,
  transformers: Transformer[]
): Array<TableCellNode> | null => {
  const match = textContent.match(TABLE_ROW_REG_EXP);
  if (!match || !match[1]) {
    return null;
  }
  return splitTableRow(match[1]).map((text) =>
    createTableCell(text.trim(), transformers)
  );
};

// Splits on unescaped pipes; GFM `\|` is a literal pipe inside a cell, even in code spans
function splitTableRow(rowContent: string): string[] {
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < rowContent.length; i++) {
    const char = rowContent[i];
    if (char === '\\' && i + 1 < rowContent.length) {
      const next = rowContent[i + 1];
      current += next === '|' ? '|' : char + next;
      i++;
    } else if (char === '|') {
      cells.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  cells.push(current);
  return cells;
}

// Cells are converted with the full transformer list, which is built after this one.
export function createTableTransformer(
  getTransformers: () => Transformer[]
): ElementTransformer {
  return {
    dependencies: [TableNode, TableRowNode, TableCellNode],
    export: (node: LexicalNode) => {
      if (!$isTableNode(node)) {
        return null;
      }

      const rows: string[][] = [];
      const headerRows: number[] = [];

      // First pass: collect all cell contents and identify header rows
      for (const row of node.getChildren()) {
        if (!$isTableRowNode(row)) {
          continue;
        }

        const rowOutput: string[] = [];
        let isHeaderRow = false;

        for (const cell of row.getChildren()) {
          if ($isTableCellNode(cell)) {
            rowOutput.push(
              $convertToMarkdownString(getTransformers(), cell, true)
                .replace(/\n/g, '\\n')
                .replace(/\|/g, '\\|')
            );
            if (cell.hasHeaderState(TableCellHeaderStates.ROW)) {
              isHeaderRow = true;
            }
          }
        }

        rows.push(rowOutput);
        if (isHeaderRow) {
          headerRows.push(rows.length - 1);
        }
      }

      // Calculate max width for each column (minimum width of 3 for proper markdown formatting)
      const columnWidths: number[] = [];
      for (const row of rows) {
        for (let i = 0; i < row.length; i++) {
          const cellWidth = row[i]?.length ?? 0;
          columnWidths[i] = Math.max(columnWidths[i] || 0, cellWidth, 3);
        }
      }

      // Second pass: format output with padding
      const output: string[] = [];
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        if (!row) continue;
        const paddedCells = row.map((cell, colIndex) => {
          return cell.padEnd(columnWidths[colIndex] || 0, ' ');
        });
        output.push(`| ${paddedCells.join(' | ')} |`);

        if (headerRows.includes(i)) {
          const dividerCells = columnWidths.map((width) => '-'.repeat(width));
          output.push(`| ${dividerCells.join(' | ')} |`);
        }
      }

      return output.join('\n');
    },
    regExp: TABLE_ROW_REG_EXP,
    replace: (parentNode, _children, match, isImport) => {
      void _children;
      const matchedRow = match[0];
      if (matchedRow === undefined) return;
      // Header row
      if (isTableRowDivider(matchedRow)) {
        const table = parentNode.getPreviousSibling();
        if (!table || !$isTableNode(table)) {
          return;
        }

        const rows = table.getChildren();
        const lastRow = rows[rows.length - 1];
        if (!lastRow || !$isTableRowNode(lastRow)) {
          return;
        }

        // Add header state to row cells
        lastRow.getChildren().forEach((cell) => {
          if (!$isTableCellNode(cell)) {
            return;
          }
          cell.toggleHeaderStyle(TableCellHeaderStates.ROW);
        });

        // Remove line
        parentNode.remove();
        return;
      }

      const transformers = getTransformers();
      const matchCells = mapToTableCells(matchedRow, transformers);

      if (matchCells == null) {
        return;
      }

      const rows = [matchCells];
      let sibling = parentNode.getPreviousSibling();
      let maxCells = matchCells.length;

      while (sibling) {
        if (!$isParagraphNode(sibling)) {
          break;
        }

        if (sibling.getChildrenSize() !== 1) {
          break;
        }

        const firstChild = sibling.getFirstChild();

        if (!$isTextNode(firstChild)) {
          break;
        }

        const cells = mapToTableCells(
          firstChild.getTextContent(),
          transformers
        );

        if (cells == null) {
          break;
        }

        maxCells = Math.max(maxCells, cells.length);
        rows.unshift(cells);
        const previousSibling = sibling.getPreviousSibling();
        sibling.remove();
        sibling = previousSibling;
      }

      const table = $createTableNode();

      for (const cells of rows) {
        const tableRow = $createTableRowNode();
        table.append(tableRow);

        for (let i = 0; i < maxCells; i++) {
          tableRow.append(cells[i] ?? createTableCell('', transformers));
        }
      }

      // Consecutive row lines belong to one table; ragged rows are padded like GFM
      const previousSibling = parentNode.getPreviousSibling();
      if ($isTableNode(previousSibling)) {
        previousSibling.append(...table.getChildren());
        padTableRows({
          table: previousSibling,
          columns: Math.max(getTableColumnsSize(previousSibling), maxCells),
          transformers,
        });
        parentNode.remove();
        if (!isImport) previousSibling.selectEnd();
      } else {
        parentNode.replace(table);
        if (!isImport) table.selectEnd();
      }
    },
    type: 'element',
  };
}
