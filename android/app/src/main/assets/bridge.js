// Evaluated only in the main document after a trusted navigation commits.
(() => {
  if (window !== window.top || location.origin !== ORIGIN_PLACEHOLDER) return;
  const token = TOKEN_PLACEHOLDER;
  const pending = new Map();
  let next = 0;
  function request(method, value = null) {
    return new Promise((resolve, reject) => {
      const id = ++next;
      pending.set(id, {resolve, reject});
      TurantTransport.request(token, id, method, JSON.stringify(value));
    });
  }
  window.TurantAndroidReply = (key, id, result, error) => {
    if (key !== token || !pending.has(id)) return;
    const {resolve, reject} = pending.get(id);
    pending.delete(id);
    if (error) reject(new Error(error)); else resolve(result);
  };
  window.TurantAndroid = Object.freeze({
    version: 1,
    appInfo: () => request('appInfo'),
    findBankSms: (daysBack = 3) => request('findBankSms', daysBack),
    dial: number => request('dial', number),
    shareText: text => request('shareText', text),
    peekShare: () => request('peekShare'),
    readShare: id => request('readShare', id),
    dismissShare: id => request('dismissShare', id)
  });
  window.dispatchEvent(new Event('turant-native-ready'));
})();
