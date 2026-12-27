// Only in a trial build (VEIL_APART=1 npm run build), before anything else in the page. The trial is published beside the game, and a browser gives one memory to a whole domain:
// everything the trial keeps goes under names of its own, so it can neither read nor change what the game keeps. vite.config.js also takes the accounts out of it.
(() => {
  const P = 'apart.', S = Storage.prototype;
  for (const k of ['getItem', 'setItem', 'removeItem']) { const f = S[k]; S[k] = function (name, ...a) { return f.call(this, P + name, ...a); }; }
  S.clear = () => {};
  for (const [on, names] of [[globalThis.IDBFactory, ['open', 'deleteDatabase']], [globalThis.CacheStorage, ['open', 'delete', 'has']]]) if (on) for (const k of names) { const f = on.prototype[k]; on.prototype[k] = function (name, ...a) { return f.call(this, P + name, ...a); }; }
})();
