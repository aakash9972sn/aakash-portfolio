/* Word segmentation for text-derived metrics only. Does not analyze audio. */
(function (root) {
  'use strict';
  function words(text, segmenterAvailable = true) {
    const value = String(text ?? '').normalize('NFC');
    if (segmenterAvailable && typeof Intl.Segmenter === 'function') {
      try {
        return [...new Intl.Segmenter('en-IN', {granularity:'word'}).segment(value)]
          .filter(part => part.isWordLike).map(part => part.segment);
      } catch { /* Use the Unicode-aware fallback on older browsers. */ }
    }
    // Retains Devanagari combining vowel signs and conjunct markers.
    // Hyphens are separators, like most Intl.Segmenter word boundaries.
    return value.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’][\p{L}\p{N}][\p{L}\p{M}\p{N}]*)*/gu) || [];
  }
  function measure(text, seconds) {
    const tokens = words(text);
    const duration = Number(seconds);
    const fillers = tokens.filter(w => /^(?:um+|uh+|erm+|er+)$/i.test(w)).length;
    return {count:tokens.length, fillers:tokens.length?fillers:null,
      WPM:tokens.length && Number.isFinite(duration) && duration >= 5
        ? Math.round(tokens.length * 60 / duration) : null};
  }
  const api = Object.freeze({words,measure});
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AanganWordMetrics = api;
})(typeof globalThis === 'object' ? globalThis : this);
