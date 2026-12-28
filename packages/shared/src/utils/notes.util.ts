import { RichTextFormat } from '../enums/rich-text.enum';
import type { IRichText, IRichTextNode } from '../interfaces';
import { CONCEPT_NODE } from './activity.util';
import { docToPlainText } from './rich-text-plain.util';

/**
 * A lesson's concept cards — its rules, formulas and Key point — in reading order. They are what the
 * course's notes are made of, so notes need no writing of their own and change with the lesson.
 */
export const listConceptCards = (doc: IRichTextNode | null): IRichTextNode[] => {
  const cards: IRichTextNode[] = [];
  const walk = (node: IRichTextNode) => {
    if (node.type === CONCEPT_NODE) cards.push(node);
    else (node.content ?? []).forEach(walk);
  };
  if (doc) walk(doc);
  return cards;
};

/** One lesson's notes, with where it sits so the notes can be grouped by level and opened. */
export interface ILessonNotes {
  courseModule: string;
  moduleName: string;
  /** The module's level, or null in a course whose modules are days rather than levels. */
  week: number | null;
  /** The level's theme (the module subtitle), or `''`. */
  theme: string;
  material: string;
  name: string;
  cards: IRichTextNode[];
}

/** Cards as one document, for the reader to render as it renders a lesson. */
export const richTextOfCards = (cards: IRichTextNode[]): IRichText => {
  const doc = { type: 'doc', content: cards };
  return { format: RichTextFormat.DOC_V1, doc, text: docToPlainText(doc) };
};
