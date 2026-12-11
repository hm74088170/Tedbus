import { en } from './en';
import { hi } from './hi';
import { es } from './es';

export type Dict = Record<string, string>;

/** Add a language: create `xx.ts` exporting a Dict, register it below and add it to LANGUAGES. */
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिन्दी' },
  { code: 'es', label: 'Español' },
];
export const DEFAULT_LANG = 'en';
export const TRANSLATIONS: Record<string, Dict> = { en, hi, es };
