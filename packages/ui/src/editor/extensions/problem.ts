import { mergeAttributes, Node } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { PROBLEM_NODE } from '@repo/shared/utils';
import { ProblemNodeView } from './ProblemNodeView';

/** Controls inside the card own their events; ProseMirror would otherwise move the selection. */
const nodeViewOptions = {
  stopEvent: ({ event }: { event: Event }) =>
    !!(event.target as HTMLElement | null)?.closest('button, input, textarea, svg'),
};

/**
 * A problem block, stored like a play block: `atom`, with its JSON as the `spec` string. It comes
 * from Markdown import (a `problem` fence); the node view edits the JSON in place.
 */
export const ProblemBlock = Node.create({
  name: PROBLEM_NODE,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,

  addAttributes: () => ({
    spec: {
      default: '',
      parseHTML: (element: HTMLElement) => element.getAttribute('data-spec') ?? '',
      renderHTML: (attributes: Record<string, unknown>) => ({ 'data-spec': String(attributes.spec ?? '') }),
    },
  }),

  parseHTML: () => [{ tag: 'div[data-problem]' }],

  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-problem': '' })],

  addNodeView: () => ReactNodeViewRenderer(ProblemNodeView, nodeViewOptions),
});
