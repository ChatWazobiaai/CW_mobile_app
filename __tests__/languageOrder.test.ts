import { arrangeLanguages, sortLanguages } from '@/utils/languageOrder';

const lang = (code: string, name: string) => ({ code, name, nativeName: name, regions: ['NG'] });
const all = [lang('yo', 'Yoruba'), lang('ish', 'Esan'), lang('ha', 'Hausa'), lang('ig', 'Igbo'), lang('bin', 'Edo (Bini)'), lang('ijc', 'Ijaw (Izon)')];
const codes = (list: { code: string }[]) => list.map((each) => each.code);
const none = { favourites: [], uses: {}, swiped: false };

describe('language order', () => {
  it('sorts A to Z outside Nigeria', () => {
    expect(codes(sortLanguages(all, null))).toEqual(['bin', 'ish', 'ha', 'ig', 'ijc', 'yo']);
  });

  it('puts Igbo, Hausa and Yoruba first in Nigeria', () => {
    expect(codes(sortLanguages(all, 'NG'))).toEqual(['ig', 'ha', 'yo', 'bin', 'ish', 'ijc']);
  });

  it('shows no headings when nothing is starred or used', () => {
    const rows = arrangeLanguages(all, null, none);
    expect(rows.every((row) => row.kind === 'language')).toBe(true);
  });

  it('puts favourites, then the most used, then the rest, each once', () => {
    const rows = arrangeLanguages(all, 'NG', { favourites: ['ijc'], uses: { ish: 3, ijc: 1, bin: 5 }, swiped: true });
    const shown = rows.map((row) => (row.kind === 'header' ? `#${row.section}` : row.language.code));
    expect(shown).toEqual(['#favourites', 'ijc', '#mostUsed', 'bin', 'ish', '#all', 'ig', 'ha', 'yo']);
  });
});
