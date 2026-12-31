const FULL_WIDTH = /[\u1100-\u11ff\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uff60]/u;

/**
 * Length of the longest unbreakable run of `text` in average Latin letters. Chinese and Japanese
 * break between characters, so a run there counts at most three; a full-width character counts double.
 */
export function gdsLongestWord(text: string): number {
  const lengths = text.trim().split(/\s+/).map((word) => {
    const letters = [...word];
    const wide = letters.filter((letter) => FULL_WIDTH.test(letter)).length;
    const korean = /[\uac00-\ud7af]/u.test(word);
    return (letters.length - wide) + 2 * (korean ? wide : Math.min(wide, 3));
  });
  return Math.max(1, ...lengths);
}
