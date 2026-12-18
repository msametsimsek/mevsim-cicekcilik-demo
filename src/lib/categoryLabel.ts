// Display-only Turkish typography. Never use this label as a slug or a record identifier.
const minorWords = new Set(['ve', 'veya', 'ile', 'ya', 'da', 'de', 'için']);
export function categoryLabel(value: string): string {
  const clean = value.normalize('NFC').trim().replace(/\s+/gu, ' ')
    .replace(/\s*([-–—]+)\s*/gu, ' – ')
    .replace(/\s*([,/&])\s*/gu, (_, separator: string) => separator === ',' ? ', ' : ' ' + separator + ' ')
    .replace(/\s+/gu, ' ').trim().toLocaleLowerCase('tr-TR');
  let first = true;
  return clean.split(' ').map(word => {
    if (!/\p{L}/u.test(word)) return word;
    const capitalize = first || !minorWords.has(word);
    first = false;
    return capitalize ? word.replace(/\p{L}/u, c => c.toLocaleUpperCase('tr-TR')) : word;
  }).join(' ');
}
