import type { IRichTextNode } from '@repo/shared/interfaces';
import { BLOCK_MATH_NAME, INLINE_MATH_NAME } from '../extensions/math-names';
import {
  formatMarkdownAttrs,
  graphAttrsOfNode,
  graphAttrsToMarkdown,
  IMAGE_NODE as IMAGE_NAME,
  isSamePronunciation,
  LISTENING_NODE,
  PRONUNCIATION_MARK,
  pronunciationAttrsOf,
  PROBLEM_NODE,
  SCENE3D_NODE,
  CHECK_NODE,
  CHECK_OPTION_NODE,
  CHECK_PROMPT_NODE,
  CHECK_WHY_NODE,
  FLASHCARD_BACK_NODE,
  FLASHCARD_FRONT_NODE,
  FLASHCARDS_NODE,
  REVEAL_ANSWER_NODE,
  REVEAL_NODE,
  REVEAL_PROMPT_NODE,
  PICTURE_LABEL_NODE,
  PICTURE_NODE,
  SAY_NODE,
  CONCEPT_NODE,
  SENTENCE_NODE,
  SENTENCE_TILE_NODE,
  SOUNDBOARD_NODE,
  SOUNDMAP_NODE,
  STEPS_NODE,
} from '@repo/shared/utils';
import type { IRichTextMark } from '@repo/shared/interfaces';

/**
 * ProseMirror document → Markdown.
 *
 * The direction that proves the format: if the document serializes cleanly, the stored JSON is not
 * a private encoding — it is a document that can leave the product, be handed to a model, or be
 * diffed. The reverse direction (Markdown → document) is the AI and file-import write path and is
 * Phase 3 in the plan; this half is here so the spike can show its output.
 *
 * Mark ordering is fixed rather than following the order marks happen to appear on a text node,
 * because `**_x_**` and `_**x**_` are the same document and two different strings — a stable order
 * is what makes a round-trip test meaningful.
 */
const MARK_WRAPPERS: Record<string, string> = {
  bold: '**',
  italic: '_',
  // Markdown has no underline; the HTML tag is what CommonMark renderers pass through.
  underline: '<u>',
  strike: '~~',
  code: '`',
};

const MARK_ORDER = ['bold', 'italic', 'underline', 'strike', 'code'];

const closeWrapper = (wrapper: string) => (wrapper === '<u>' ? '</u>' : wrapper);

/**
 * A bare `$` in prose would be read as the start of an equation on re-import — "the pen costs $3
 * and the book $5" is the case that breaks a naive serializer. Backslash-escaping is what keeps
 * the round trip honest.
 */
const escapeText = (text: string): string => text.replace(/\$/g, '\\$');

const applyMarks = (text: string, node: IRichTextNode): string => {
  const marks = node.marks ?? [];
  if (!marks.length) return text;

  const link = marks.find((mark) => mark.type === 'link');
  let result = text;

  MARK_ORDER.forEach((type) => {
    if (!marks.some((mark) => mark.type === type)) return;
    const wrapper = MARK_WRAPPERS[type];
    // `code` is literal: Markdown does not interpret anything inside a code span, so an escape
    // added for prose would be rendered verbatim as a backslash.
    if (type === 'code') result = `${wrapper}${result.replace(/\\\$/g, '$')}${closeWrapper(wrapper)}`;
    else result = `${wrapper}${result}${closeWrapper(wrapper)}`;
  });

  if (link) result = `[${result}](${String(link.attrs?.href ?? '')})`;
  return result;
};

/** `{graph="…"}` straight after an equation that has a 3D graph, nothing for one that does not. */
const graphSuffix = (node: IRichTextNode): string => {
  const graph = graphAttrsOfNode(node.attrs);
  return graph ? graphAttrsToMarkdown(graph) : '';
};

const serializeInlineNode = (node: IRichTextNode): string => {
  if (node.type === 'text') return applyMarks(escapeText(node.text ?? ''), node);
  if (node.type === INLINE_MATH_NAME) return `$${String(node.attrs?.latex ?? '')}$${graphSuffix(node)}`;
  if (node.type === 'hardBreak') return '\\\n';
  return '';
};

const pronunciationOf = (node: IRichTextNode): IRichTextMark | undefined =>
  node.marks?.find((mark) => mark.type === PRONUNCIATION_MARK);

/** `[Hola]{lang=es-ES ipa="ˈola"}`, attributes in a fixed order so a round trip is byte-stable. */
const serializeSpan = (inner: string, mark: IRichTextMark): string => {
  const { lang, ipa, translit, gender } = pronunciationAttrsOf(mark);
  const attrs = formatMarkdownAttrs([
    ['lang', lang],
    ['ipa', ipa],
    ['translit', translit],
    ['g', gender],
  ]);
  return `[${inner}]{${attrs}}`;
};

/**
 * Inline content. Neighbours carrying the same pronunciation are one span, written once around all
 * of them — `[**Buenos** días]{…}` — rather than one span per change of formatting.
 */
const serializeInline = (nodes: IRichTextNode[] = []): string => {
  let out = '';
  let index = 0;
  while (index < nodes.length) {
    const mark = pronunciationOf(nodes[index]);
    if (!mark) {
      out += serializeInlineNode(nodes[index]);
      index += 1;
      continue;
    }
    let end = index + 1;
    while (end < nodes.length) {
      const next = pronunciationOf(nodes[end]);
      if (!next || !isSamePronunciation(mark, next)) break;
      end += 1;
    }
    out += serializeSpan(nodes.slice(index, end).map(serializeInlineNode).join(''), mark);
    index = end;
  }
  return out;
};

/** `::: listening lang=es-ES mode=dialogue`, its paragraphs, then `:::`. */
const serializeListening = (node: IRichTextNode): string => {
  const attrs = formatMarkdownAttrs([
    ['lang', String(node.attrs?.lang ?? '')],
    ['mode', String(node.attrs?.mode ?? 'passage')],
    // Only written when hidden, so every older block round-trips unchanged.
    ['transcript', node.attrs?.transcript === 'hidden' ? 'hidden' : ''],
  ]);
  const body = (node.content ?? []).map((child) => serializeBlock(child)).join('\n\n');
  return `::: listening ${attrs}\n${body}\n:::`;
};

const serializeListItems = (node: IRichTextNode, ordered: boolean): string => {
  const start = typeof node.attrs?.start === 'number' ? node.attrs.start : 1;
  return (node.content ?? [])
    .map((item, index) => {
      const marker = ordered ? `${start + index}. ` : '- ';
      const body = (item.content ?? []).map((child) => serializeBlock(child)).join('\n\n');
      // Continuation lines align under the marker, which is what keeps a multi-paragraph item
      // inside the item rather than terminating the list.
      const indent = ' '.repeat(marker.length);
      return `${marker}${body.split('\n').join(`\n${indent}`)}`;
    })
    .join('\n');
};

const serializeQuote = (node: IRichTextNode): string =>
  (node.content ?? [])
    .map((child) => serializeBlock(child))
    .join('\n\n')
    .split('\n')
    .map((line) => `> ${line}`.trimEnd())
    .join('\n');

const serializeCodeBlock = (node: IRichTextNode): string => {
  const language = String(node.attrs?.language ?? '');
  // A fenced block is literal, so the `$` escaping applied for prose has to come back out.
  const body = serializeInline(node.content).replace(/\\\$/g, '$');
  return `\`\`\`${language}\n${body}\n\`\`\``;
};

const serializeHeading = (node: IRichTextNode): string => {
  const level = Number(node.attrs?.level ?? 1);
  return `${'#'.repeat(level)} ${serializeInline(node.content)}`;
};

/** A cell's text on one line; a pipe inside would end the cell, so it is escaped, and a hard break is `<br>`. */
const serializeCell = (cell: IRichTextNode): string =>
  (cell.content ?? [])
    .map((block) => serializeBlock(block))
    .join(' ')
    .replace(/\|/g, '\\|')
    // A hard break cannot be a newline inside a row; GFM spells it `<br>`, which the import reads.
    .replace(/\\\n/g, '<br>')
    .replace(/\n/g, ' ')
    .trim();

/**
 * Table → GFM pipe table.
 *
 * GFM requires a header row, so a table whose first row holds plain cells still has that row
 * written as the header — the shape survives, the header styling does not. Borders have no
 * Markdown spelling either; the flag comes back as `true` on import. Both are the lossy edges of
 * "reads like Markdown", and both are recorded here rather than discovered.
 */
const serializeTable = (node: IRichTextNode): string => {
  const rows = (node.content ?? []).map((row) => (row.content ?? []).map(serializeCell));
  if (!rows.length) return '';
  const width = Math.max(...rows.map((row) => row.length));
  const line = (cells: string[]) => `| ${Array.from({ length: width }, (_, i) => cells[i] ?? '').join(' | ')} |`;
  const [header, ...body] = rows;
  return [line(header), `| ${Array.from({ length: width }, () => '---').join(' | ')} |`, ...body.map(line)].join('\n');
};

/** `![alt](src "caption")`, with brackets in the alt and quotes in the caption escaped. */
const serializeImage = (node: IRichTextNode): string => {
  const alt = String(node.attrs?.alt ?? '').replace(/[[\]]/g, '');
  const caption = String(node.attrs?.caption ?? '').replace(/"/g, '\\"');
  const src = String(node.attrs?.src ?? '');
  return src ? `![${alt}](${src}${caption ? ` "${caption}"` : ''})` : '';
};

/** A ` ```scene3d ` fence holding the scene's JSON, indented so a reader can follow it. */
const serializeScene = (node: IRichTextNode): string => {
  const spec = String(node.attrs?.spec ?? '');
  try {
    return `\`\`\`scene3d\n${JSON.stringify(JSON.parse(spec), null, 2)}\n\`\`\``;
  } catch {
    return '';
  }
};

/** A ` ```problem ` fence holding the problem's JSON. */
const serializeProblem = (node: IRichTextNode): string => {
  const spec = String(node.attrs?.spec ?? '');
  try {
    return `\`\`\`problem\n${JSON.stringify(JSON.parse(spec), null, 2)}\n\`\`\``;
  } catch {
    return '';
  }
};

/** The blocks inside one part of an interactive block, as Markdown. */
const serializePart = (node: IRichTextNode, part: string): string =>
  (node.content?.find((child) => child.type === part)?.content ?? [])
    .map((child) => serializeBlock(child))
    .join('\n\n');

/** One line of text from a part that holds a single paragraph (an option, a card side). */
const serializeLine = (node: IRichTextNode | undefined): string =>
  (node?.content ?? [])
    .map((child) => serializeBlock(child))
    .join(' ')
    .replace(/\n/g, ' ')
    .trim();

/** `::: reveal`, the question, `---`, the answer, `:::`. */
const serializeReveal = (node: IRichTextNode): string =>
  `::: reveal\n${serializePart(node, REVEAL_PROMPT_NODE)}\n---\n${serializePart(node, REVEAL_ANSWER_NODE)}\n:::`;

/** `::: check`, the question, `- [x]` / `- [ ]` options, then `---` and the why if there is one. */
const serializeCheck = (node: IRichTextNode): string => {
  const options = (node.content ?? [])
    .filter((child) => child.type === CHECK_OPTION_NODE)
    .map((option) => {
      const feedback = String(option.attrs?.feedback ?? '');
      return `- [${option.attrs?.correct === true ? 'x' : ' '}] ${serializeLine(option)}${feedback ? ` :: ${feedback}` : ''}`;
    });
  const why = serializePart(node, CHECK_WHY_NODE);
  const attrs = formatMarkdownAttrs(
    (['skill', 'hint'] as const).flatMap((key): [string, string][] => {
      const value = String(node.attrs?.[key] ?? '');
      return value ? [[key, value]] : [];
    }),
  );
  return `::: check${attrs ? ` ${attrs}` : ''}\n${serializePart(node, CHECK_PROMPT_NODE)}\n${options.join('\n')}${why ? `\n---\n${why}` : ''}\n:::`;
};

/** `::: cards` with one `- front :: back` line per card. */
const serializeCards = (node: IRichTextNode): string => {
  const lines = (node.content ?? []).map((card) => {
    const side = (part: string) => serializeLine(card.content?.find((child) => child.type === part));
    return `- ${side(FLASHCARD_FRONT_NODE)} :: ${side(FLASHCARD_BACK_NODE)}`;
  });
  return `::: cards\n${lines.join('\n')}\n:::`;
};

/** `::: steps`, each step's blocks, steps separated by `---`. */
const serializeSteps = (node: IRichTextNode): string =>
  `::: steps\n${(node.content ?? [])
    .map((step) => (step.content ?? []).map((child) => serializeBlock(child)).join('\n\n'))
    .join('\n---\n')}\n:::`;

/** `::: picture src=… alt=… mode=…`, then `- x,y word :: meaning` per point. */
const serializePicture = (node: IRichTextNode): string => {
  const attrs = formatMarkdownAttrs([
    ['src', String(node.attrs?.src ?? '')],
    ['alt', String(node.attrs?.alt ?? '')],
    ['mode', node.attrs?.mode === 'find' ? 'find' : ''],
  ]);
  const lines = (node.content ?? [])
    .filter((label) => label.type === PICTURE_LABEL_NODE)
    .map((label) => {
      const [word, meaning] = label.content ?? [];
      const point = `${Number(label.attrs?.x ?? 50)},${Number(label.attrs?.y ?? 50)}`;
      return `- ${point} ${serializeLine({ type: 'x', content: word ? [word] : [] })}${meaning ? ` :: ${serializeLine({ type: 'x', content: [meaning] })}` : ''}`;
    });
  return `::: picture ${attrs}\n${lines.join('\n')}\n:::`;
};

/** `::: sentence`, `- role word :: meaning` per tile, the caption, sentences separated by `---`. */
const serializeSentence = (node: IRichTextNode): string => {
  const variants = (node.content ?? []).map((variant) => {
    const parts = variant.content ?? [];
    const tiles = parts
      .filter((part) => part.type === SENTENCE_TILE_NODE)
      .map((tile) => {
        const [word, meaning] = tile.content ?? [];
        const role = String(tile.attrs?.role ?? 'doer');
        const wordText = serializeLine({ type: 'x', content: word ? [word] : [] });
        return `- ${role} ${wordText}${meaning ? ` :: ${serializeLine({ type: 'x', content: [meaning] })}` : ''}`;
      });
    const caption = parts.find((part) => part.type !== SENTENCE_TILE_NODE);
    return [...tiles, ...(caption ? [serializeBlock(caption)] : [])].join('\n');
  });
  return `::: sentence\n${variants.join('\n---\n')}\n:::`;
};

const serializeWrapped =
  (name: string) =>
  (node: IRichTextNode): string =>
    `::: ${name}\n${(node.content ?? []).map((child) => serializeBlock(child)).join('\n\n')}\n:::`;

const serializeConcept = (node: IRichTextNode): string => {
  const attrs = formatMarkdownAttrs([['title', String(node.attrs?.title ?? '')]]);
  return `::: concept${attrs ? ` ${attrs}` : ''}\n${(node.content ?? []).map((child) => serializeBlock(child)).join('\n\n')}\n:::`;
};

/** The blocks with no attributes to read and no nesting to flatten. */
const SIMPLE_BLOCKS: Record<string, (node: IRichTextNode) => string> = {
  table: serializeTable,
  paragraph: (node) => serializeInline(node.content),
  heading: serializeHeading,
  [BLOCK_MATH_NAME]: (node) => `$$\n${String(node.attrs?.latex ?? '')}\n$$${graphSuffix(node)}`,
  bulletList: (node) => serializeListItems(node, false),
  orderedList: (node) => serializeListItems(node, true),
  blockquote: serializeQuote,
  codeBlock: serializeCodeBlock,
  horizontalRule: () => '---',
  [IMAGE_NAME]: serializeImage,
  [LISTENING_NODE]: serializeListening,
  [SCENE3D_NODE]: serializeScene,
  [PROBLEM_NODE]: serializeProblem,
  [REVEAL_NODE]: serializeReveal,
  [CHECK_NODE]: serializeCheck,
  [SOUNDBOARD_NODE]: serializeWrapped('soundboard'),
  [FLASHCARDS_NODE]: serializeCards,
  [SAY_NODE]: serializeWrapped('say'),
  [STEPS_NODE]: serializeSteps,
  [PICTURE_NODE]: serializePicture,
  [SOUNDMAP_NODE]: serializeWrapped('soundmap'),
  [SENTENCE_NODE]: serializeSentence,
  [CONCEPT_NODE]: serializeConcept,
};

function serializeBlock(node: IRichTextNode): string {
  const serialize = SIMPLE_BLOCKS[node.type];
  if (serialize) return serialize(node);
  // An unknown block still contributes its text rather than vanishing. Silent loss is the one
  // failure mode a serializer must not have.
  return node.content ? serializeInline(node.content) : '';
}

export const docToMarkdown = (doc: IRichTextNode | null): string => {
  if (!doc?.content) return '';
  return doc.content
    .map((node) => serializeBlock(node))
    .filter((block) => block.trim().length > 0)
    .join('\n\n');
};
