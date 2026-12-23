const TOKEN = /\s*([{}[\]:,]|"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)/y;

/** Offset of the first character that makes `text` invalid JSON. */
export function findJsonErrorOffset(text) {
  const closers = [];
  let expect = 'value';
  let offset = 0;

  while (offset < text.length) {
    TOKEN.lastIndex = offset;
    const match = TOKEN.exec(text);
    if (!match) break;
    const token = match[1];
    const isValue = !'{}[]:,'.includes(token);
    let next = null;

    if ((expect === 'value' || expect === 'first-item') && (token === '{' || token === '[')) {
      closers.push(token === '{' ? '}' : ']');
      next = token === '{' ? 'first-key' : 'first-item';
    } else if ((expect === 'value' || expect === 'first-item') && isValue) {
      next = 'end';
    } else if ((expect === 'key' || expect === 'first-key') && token.startsWith('"')) {
      next = 'colon';
    } else if (expect === 'colon' && token === ':') {
      next = 'value';
    } else if (expect === 'end' && token === ',' && closers.length) {
      next = closers.at(-1) === '}' ? 'key' : 'value';
    } else if (token === closers.at(-1) && ['end', 'first-key', 'first-item'].includes(expect)) {
      closers.pop();
      next = 'end';
    }

    if (next === null) break;
    expect = next;
    offset = TOKEN.lastIndex;
  }

  return offset + text.slice(offset).match(/^\s*/)[0].length;
}
