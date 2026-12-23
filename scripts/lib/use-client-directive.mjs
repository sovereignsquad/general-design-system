/** True when the module's directive prologue holds 'use client', in either quote style. */
export function hasUseClientDirective(source) {
  const trivia = /^(?:\s+|\/\/[^\n]*|\/\*[\s\S]*?\*\/)+/;
  let rest = source.replace(trivia, '');
  for (;;) {
    const directive = /^(['"])((?:(?!\1)[^\\\n])*)\1[ \t]*;?/.exec(rest);
    if (!directive) return false;
    if (directive[2] === 'use client') return true;
    rest = rest.slice(directive[0].length).replace(trivia, '');
  }
}
