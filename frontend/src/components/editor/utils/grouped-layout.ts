// The editor keeps its original DOM children for selection, clipboard and drag/drop.
// Shadow slots group only their layout, so WebKit can skip offscreen paragraphs
// without checking thousands of individual blocks on every selection change.
const GROUP_SIZE = 32;
const MIN_BLOCKS = 256;

function isProseBlock(block: Element) {
  return (
    block.matches('p, h1, h2, h3, h4, h5, h6, ul, ol, hr') &&
    !block.querySelector('table, [data-lexical-decorator]')
  );
}

function styleGroup(slot: HTMLSlotElement, blocks: Element[]) {
  const group = slot.parentElement!;
  // Keep document navigation endpoints and the overflow of rich blocks visible.
  const interior =
    blocks[0]?.previousElementSibling && blocks.at(-1)?.nextElementSibling;
  const prose = interior && blocks.every(isProseBlock);

  group.part.toggle('prose-group', Boolean(prose));
  group.style.setProperty('--estimated-group-height', blocks.length * 8 + 'lh');
}

export function observeEditorLayout(root: HTMLElement) {
  let shadow = root.shadowRoot;
  const membership = new WeakMap<Element, HTMLSlotElement>();

  function assign(slot: HTMLSlotElement, blocks: Element[]) {
    slot.assign(...blocks);
    for (const block of blocks) membership.set(block, slot);
    styleGroup(slot, blocks);
  }

  function addGroup(blocks: Element[], before: Element | null = null) {
    const group = document.createElement('div');
    const slot = document.createElement('slot');
    group.append(slot);
    shadow!.insertBefore(group, before);
    assign(slot, blocks);
  }

  function groupDocument() {
    if (!shadow && root.childElementCount < MIN_BLOCKS) return;
    shadow ??= root.attachShadow({ mode: 'open', slotAssignment: 'manual' });
    shadow.replaceChildren();
    const blocks = Array.from(root.children);
    for (let i = 0; i < blocks.length; i += GROUP_SIZE) {
      addGroup(blocks.slice(i, i + GROUP_SIZE));
    }
  }

  // Splitting or merging a paragraph should preserve the measured heights of
  // the other groups. Bulk imports and block reorders can rebuild the layout.
  function updateBlocks(edits: MutationRecord[]) {
    const entry = edits[0]!;
    if (
      !shadow ||
      edits.length !== 1 ||
      entry.addedNodes.length + entry.removedNodes.length !== 1
    ) {
      groupDocument();
      return;
    }

    const added = entry.addedNodes[0];
    const block = added ?? entry.removedNodes[0];
    if (!(block instanceof Element)) return;
    const previous = block.previousElementSibling;
    const neighbor = previous ?? block.nextElementSibling;
    const slot = added ? neighbor?.assignedSlot : membership.get(block);
    if (!slot) {
      groupDocument();
      return;
    }
    const blocks = slot.assignedElements();
    if (added && neighbor) {
      const nextIndex = previous ? blocks.indexOf(previous) + 1 : 0;
      blocks.splice(nextIndex, 0, block);
    }

    if (!blocks.length) {
      const group = slot.parentElement!;
      const adjacent = (
        group.previousElementSibling ?? group.nextElementSibling
      )?.firstElementChild;
      group.remove();
      if (adjacent instanceof HTMLSlotElement)
        styleGroup(adjacent, adjacent.assignedElements());
      return;
    }

    if (blocks.length > GROUP_SIZE * 2) {
      addGroup(
        blocks.splice(GROUP_SIZE),
        slot.parentElement!.nextElementSibling
      );
    }
    assign(slot, blocks);
  }

  function updateLayout(records: MutationRecord[]) {
    if (!shadow && root.childElementCount < MIN_BLOCKS) return;
    const edits = records.filter((record) => record.target === root);
    if (edits.length) updateBlocks(edits);

    // An inline attachment can change a block's overflow without replacing it.
    const touched = new Set<HTMLSlotElement>();
    for (const { target } of records) {
      if (target === root || !(target instanceof Element)) continue;
      const block = target.closest('.editor-content > *');
      if (block?.assignedSlot) touched.add(block.assignedSlot);
    }

    for (const slot of touched) styleGroup(slot, slot.assignedElements());
  }

  const observer = new MutationObserver(updateLayout);
  observer.observe(root, { childList: true, subtree: true });
  groupDocument();

  return {
    flush() {
      const records = observer.takeRecords();
      if (records.length) updateLayout(records);
    },
    disconnect() {
      observer.disconnect();
    },
  };
}
