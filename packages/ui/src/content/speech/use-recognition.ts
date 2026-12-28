import { useEffect, useRef, useState } from 'react';

/** The part of the Web Speech recognition API used here; TypeScript's DOM types do not include it. */
interface IRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
  start: () => void;
  abort: () => void;
}

type RecognitionConstructor = new () => IRecognition;

const recognitionClass = (): RecognitionConstructor | null => {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as Record<string, RecognitionConstructor | undefined>;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
};

const ONES = [
  'zero',
  'one',
  'two',
  'three',
  'four',
  'five',
  'six',
  'seven',
  'eight',
  'nine',
  'ten',
  'eleven',
  'twelve',
  'thirteen',
  'fourteen',
  'fifteen',
  'sixteen',
  'seventeen',
  'eighteen',
  'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];

const numberWord = (n: number): string => {
  if (n < 20) return ONES[n];
  if (n === 100) return 'one hundred';
  return n % 10 ? `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}` : TENS[n / 10];
};

/** Number words a recogniser may return instead of digits: "seven" → 7, up to a hundred. */
const NUMBER_WORDS = new Map(Array.from({ length: 101 }, (_unused, n) => [numberWord(n), n]));

/** What was heard, as an answer: "seven" → "7", "minus three" → "-3", "three quarters" left as said. */
export const spokenAnswer = (heard: string): string => {
  const text = heard
    .trim()
    .toLowerCase()
    .replace(/[.!?]$/, '');
  const negative = /^(minus|negative)\s+/.exec(text);
  const rest = negative ? text.slice(negative[0].length) : text;
  const value = NUMBER_WORDS.get(rest.replace(/-/g, ' '));
  if (value !== undefined) return `${negative ? '-' : ''}${value}`;
  return text.replace(/^(minus|negative)\s+(?=\d)/, '-');
};

export type RecognitionStatus = 'unsupported' | 'idle' | 'listening';

/**
 * Listening for one spoken answer through the browser's recogniser (Chrome, Edge, Safari). Where
 * there is none the status says so and the control hides itself; typing always works.
 */
export const useRecognition = (lang: string, onHeard: (text: string) => void) => {
  const [status, setStatus] = useState<RecognitionStatus>('unsupported');
  const recognition = useRef<IRecognition | null>(null);
  const heard = useRef(onHeard);
  useEffect(() => {
    heard.current = onHeard;
  }, [onHeard]);

  useEffect(() => {
    setStatus(recognitionClass() ? 'idle' : 'unsupported');
    return () => recognition.current?.abort();
  }, []);

  const listen = () => {
    const Recognition = recognitionClass();
    if (!Recognition) return;
    recognition.current?.abort();
    const current = new Recognition();
    current.lang = lang;
    current.interimResults = false;
    current.maxAlternatives = 1;
    current.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (transcript) heard.current(spokenAnswer(transcript));
    };
    current.onend = () => setStatus('idle');
    current.onerror = () => setStatus('idle');
    recognition.current = current;
    setStatus('listening');
    current.start();
  };

  const stop = () => {
    recognition.current?.abort();
    setStatus('idle');
  };

  return { status, listen, stop };
};
