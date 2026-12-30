import type { IMasteryEvidence, ISkillMastery } from '../interfaces/attempt.interface';

/** How many recent first tries a skill's mastery is read from. */
export const MASTERY_WINDOW = 5;

/** A right first try after a hint shows less than one without. */
const HINTED_CREDIT = 0.6;

/**
 * A skill's mastery from its first tries, newest first. Deliberately simple (LEARN_BY_DOING §5c):
 * the last few tries, weighted to recent ones, so a learner who has since got it right is not held
 * back by early misses.
 */
export const computeMastery = (skill: string, newestFirst: readonly IMasteryEvidence[]): ISkillMastery => {
  const recent = newestFirst.slice(0, MASTERY_WINDOW);
  if (!recent.length) return { skill, level: 'new', score: 0, evidence: 0 };
  let weighted = 0;
  let weights = 0;
  recent.forEach((entry, index) => {
    const weight = MASTERY_WINDOW - index;
    let credit = 0;
    if (entry.isCorrect) credit = entry.hintUsed ? HINTED_CREDIT : 1;
    weighted += credit * weight;
    weights += weight;
  });
  const score = Math.round((weighted / weights) * 100) / 100;
  let level: ISkillMastery['level'] = 'learning';
  if (score >= 0.85 && recent.length >= 3) level = 'mastered';
  else if (score >= 0.5 && recent.length >= 2) level = 'practised';
  return { skill, level, score, evidence: recent.length };
};

export const MASTERY_LABELS: Record<ISkillMastery['level'], string> = {
  new: 'New',
  learning: 'Learning',
  practised: 'Practised',
  mastered: 'Mastered',
};

/** `fractions.equal-parts` → "Fractions: equal parts": a skill tag as a learner reads it. */
export const skillLabel = (skill: string): string => {
  const [topic = '', ...rest] = skill.split('.');
  const words = (text: string) => text.replace(/[._-]+/g, ' ').trim();
  const name = [words(topic), words(rest.join(' '))].filter(Boolean).join(': ');
  return name ? name[0].toUpperCase() + name.slice(1) : skill;
};
