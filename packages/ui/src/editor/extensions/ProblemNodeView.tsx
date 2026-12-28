import { PencilSimpleIcon } from '@phosphor-icons/react';
import type { IRichTextNode } from '@repo/shared/interfaces';
import { parseProblem } from '@repo/shared/utils';
import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useMemo, useState } from 'react';
import { ProblemCard } from '../../content/problem/ProblemCard';
import { Button } from '../../core/Button';
import { cn } from '../../lib/cn';

/** A problem as the author sees it: the reader's card, and its JSON to edit, checked before it is kept. */
/** The spec laid out for editing; a spec that is not valid JSON opens as it is, so it can be fixed. */
const prettySpec = (spec: string): string => {
  try {
    return JSON.stringify(JSON.parse(spec || '{}'), null, 2);
  } catch {
    return spec;
  }
};

export const ProblemNodeView = ({ node, selected, editor, updateAttributes }: NodeViewProps) => {
  const spec = String(node.attrs.spec ?? '');
  const [draft, setDraft] = useState<string | null>(null);
  const errors = useMemo(() => {
    const parsed = draft === null ? null : parseProblem(draft);
    return parsed && !parsed.isValid ? parsed.errors : [];
  }, [draft]);

  const save = () => {
    if (draft === null || errors.length) return;
    updateAttributes({ spec: JSON.stringify(JSON.parse(draft)) });
    setDraft(null);
  };

  return (
    <NodeViewWrapper
      data-problem=""
      contentEditable={false}
      className={cn(selected && 'ring-2 ring-primary/60 ring-offset-2 ring-offset-background')}
    >
      {/* The preview answers as the reader would; outside a lesson nothing is reported. */}
      <ProblemCard node={node.toJSON() as IRichTextNode} spec={spec} />
      {editor.isEditable && draft === null ? (
        <Button
          isSecondary
          onClick={() => setDraft(prettySpec(spec))}
          className="-mt-3 mb-4 px-3 py-1.5 text-sm"
          leftSection={<PencilSimpleIcon weight="bold" className="h-4 w-4" />}
          text="Edit problem"
        />
      ) : null}
      {draft !== null ? (
        <div className="-mt-3 mb-4 border border-border p-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            rows={12}
            spellCheck={false}
            aria-label="Problem JSON"
            className="w-full border border-input bg-background p-2 font-mono text-xs"
          />
          {errors.length ? <p className="text-xs text-destructive">{errors.join(' ')}</p> : null}
          <div className="mt-2 flex gap-2">
            <Button onClick={save} disabled={!!errors.length} className="px-3 py-1.5 text-sm" text="Keep" />
            <Button isSecondary onClick={() => setDraft(null)} className="px-3 py-1.5 text-sm" text="Cancel" />
          </div>
        </div>
      ) : null}
    </NodeViewWrapper>
  );
};
