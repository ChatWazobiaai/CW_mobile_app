/** Past this many words, letters or lines, a message is cut with a "See more". */
const LONG_WORDS = 80;
const LONG_CHARS = 400;
const LONG_LINES = 12;
/** How much of a long message shows before "See more". */
const SHORT_WORDS = 60;
const SHORT_CHARS = 300;
const SHORT_LINES = 8;

const wordsIn = (text: string) => text.split(/\s+/).filter(Boolean).length;

/** The start of a long message, cut at a word, or null when the message is short enough to show whole. */
export function clipLong(text: string): string | null {
  const lines = text.split('\n');
  if (text.length <= LONG_CHARS && wordsIn(text) <= LONG_WORDS && lines.length <= LONG_LINES) return null;
  let head = lines.slice(0, SHORT_LINES).join('\n');
  // At most 60 words: cut just before the 61st.
  const match = head.match(new RegExp(`^\\s*(?:\\S+\\s+){${SHORT_WORDS}}`));
  if (match) head = match[0];
  if (head.length > SHORT_CHARS) {
    head = head.slice(0, SHORT_CHARS);
    const space = head.search(/\s\S*$/);
    if (space > SHORT_CHARS * 0.6) head = head.slice(0, space);
  }
  return head.trimEnd();
}
