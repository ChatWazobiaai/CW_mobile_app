import { de } from '@/i18n/locales/de';
import { en } from '@/i18n/locales/en';
import { es } from '@/i18n/locales/es';
import { fr } from '@/i18n/locales/fr';
import { ha } from '@/i18n/locales/ha';
import { ig } from '@/i18n/locales/ig';
import { pcm } from '@/i18n/locales/pcm';
import { yo } from '@/i18n/locales/yo';

type Tree = { [key: string]: string | Tree };

/** "chat.shareContact" → text, for every string in a language. */
function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [inner, text] of flatten(value, path)) out.set(inner, text);
  }
  return out;
}

const placeholders = (text: string) => [...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((match) => match[1]).sort();

const english = flatten(en as unknown as Tree);
const others = { fr, es, de, yo, ig, ha, pcm } as unknown as Record<string, Tree>;

describe.each(Object.entries(others))('%s', (_language, strings) => {
  const texts = flatten(strings);

  it('has every English text', () => {
    expect([...english.keys()].filter((key) => !texts.has(key))).toEqual([]);
  });
  it('has nothing English does not', () => {
    expect([...texts.keys()].filter((key) => !english.has(key))).toEqual([]);
  });
  it('has no empty texts', () => {
    expect([...texts].filter(([, text]) => text.trim() === '').map(([key]) => key)).toEqual([]);
  });
  it('keeps the same {{placeholders}} as English', () => {
    const wrong = [...english]
      .filter(([key]) => texts.has(key))
      .filter(([key, text]) => placeholders(text).join() !== placeholders(texts.get(key)!).join())
      .map(([key]) => key);
    expect(wrong).toEqual([]);
  });
});
