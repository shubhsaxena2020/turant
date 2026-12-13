const names = { en: 'English', hi: 'Hindi', bn: 'Bengali', mr: 'Marathi', ta: 'Tamil', te: 'Telugu', kn: 'Kannada' };

export function speechLanguages(value) {
  if (value == null || value === '') return [];
  const codes = typeof value === 'string' ? value.split(',') : [];
  if (!codes.length || codes.length > 2 || codes.some(c => !Object.hasOwn(names, c)) || new Set(codes).size !== codes.length)
    throw new Error('invalid speech languages');
  return codes;
}

export function languageInstruction(langs) {
  return langs?.length ? ' Use the language the person used, which is one of: ' + langs.map(c => names[c]).join(', ') + '.' : '';
}
