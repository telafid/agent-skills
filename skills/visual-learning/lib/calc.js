/* Calculations and number formatting from the phase data.
 * Knows nothing of the topic: it receives the constants, derived values and formats of the phase. */
(function (root) {
  'use strict';

  // ---------- Expression evaluator (no eval) ----------
  // Accepts numbers, names, + - * / ^, parentheses and the functions min, max, log10, abs, round, sqrt.
  function tokenize(txt) {
    const toks = [];
    let i = 0;
    while (i < txt.length) {
      const c = txt[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        const m = /^[0-9]*\.?[0-9]+(e[+-]?[0-9]+)?/i.exec(txt.slice(i));
        if (!m) throw new Error('Invalid number in: ' + txt);
        toks.push({ t: 'n', v: parseFloat(m[0]) }); i += m[0].length; continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(txt.slice(i));
        toks.push({ t: 'id', v: m[0] }); i += m[0].length; continue;
      }
      if ('+-*/^(),'.includes(c)) { toks.push({ t: c }); i++; continue; }
      throw new Error('Unexpected character "' + c + '" in: ' + txt);
    }
    return toks;
  }

  const FUNCTIONS = {
    min: Math.min, max: Math.max, abs: Math.abs, round: Math.round,
    log10: Math.log10, sqrt: Math.sqrt
  };

  function compile(txt) {
    const toks = tokenize(String(txt));
    let p = 0;
    const peek = () => toks[p];
    const take = (t) => {
      const k = toks[p];
      if (!k || (t && k.t !== t)) throw new Error('Expected ' + t + ' in: ' + txt);
      p++; return k;
    };
    function sum() {
      let n = product();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        const op = take().t; const r = product(); const l = n;
        n = op === '+' ? (s) => l(s) + r(s) : (s) => l(s) - r(s);
      }
      return n;
    }
    function product() {
      let n = power();
      while (peek() && (peek().t === '*' || peek().t === '/')) {
        const op = take().t; const r = power(); const l = n;
        n = op === '*' ? (s) => l(s) * r(s) : (s) => l(s) / r(s);
      }
      return n;
    }
    function power() {
      const b = unary();
      if (peek() && peek().t === '^') { take(); const ex = power(); return (s) => Math.pow(b(s), ex(s)); }
      return b;
    }
    function unary() {
      if (peek() && peek().t === '-') { take(); const u = unary(); return (s) => -u(s); }
      return atom();
    }
    function atom() {
      const k = take();
      if (k.t === 'n') return () => k.v;
      if (k.t === '(') { const n = sum(); take(')'); return n; }
      if (k.t === 'id') {
        if (peek() && peek().t === '(') {
          take('(');
          const args = [];
          if (peek().t !== ')') { args.push(sum()); while (peek().t === ',') { take(','); args.push(sum()); } }
          take(')');
          const f = FUNCTIONS[k.v];
          if (!f) throw new Error('Unknown function: ' + k.v);
          return (s) => f.apply(null, args.map((a) => a(s)));
        }
        return (s) => s(k.v);
      }
      throw new Error('Invalid expression: ' + txt);
    }
    const tree = sum();
    if (p !== toks.length) throw new Error('Text left over in the expression: ' + txt);
    return tree;
  }

  const cache = new Map();
  function compiled(txt) {
    if (!cache.has(txt)) cache.set(txt, compile(txt));
    return cache.get(txt);
  }

  // ---------- Locale ----------
  // The phase language (BCP 47) is the Intl locale. A malformed tag falls back to 'en'.
  function safeLocale(tag) {
    try { return tag && Intl.NumberFormat.supportedLocalesOf([tag]).length ? tag : 'en'; } catch (e) { return 'en'; }
  }

  // ---------- Scope: variables > constants > derived ----------
  function createScope(phase, extra) {
    const consts = {};
    Object.keys(phase.constants || {}).forEach((k) => {
      const c = phase.constants[k];
      consts[k] = typeof c === 'object' ? c.value : c;
    });
    const derived = phase.derived || {};
    const locale = safeLocale(phase.language);
    function make(vars) {
      const memo = {};
      const stack = new Set();
      function read(name) {
        if (vars && Object.prototype.hasOwnProperty.call(vars, name)) return vars[name];
        if (Object.prototype.hasOwnProperty.call(memo, name)) return memo[name];
        if (Object.prototype.hasOwnProperty.call(consts, name)) return consts[name];
        if (Object.prototype.hasOwnProperty.call(derived, name)) {
          if (stack.has(name)) throw new Error('Circular calculation in ' + name);
          stack.add(name);
          const v = compiled(derived[name])(read);
          stack.delete(name);
          memo[name] = v;
          return v;
        }
        throw new Error('Unknown name: ' + name);
      }
      return {
        value: (expr) => (typeof expr === 'number' ? expr : compiled(expr)(read)),
        with: (more) => make(Object.assign({}, vars || {}, more)),
        vars: vars || {},
        locale
      };
    }
    return make(extra);
  }

  // ---------- Formatting in the phase locale ----------
  const nfCache = new Map();
  function nf(decimals, locale) {
    const key = locale + '|' + decimals;
    if (!nfCache.has(key)) {
      nfCache.set(key, new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
    }
    return nfCache.get(key);
  }
  function significant(v, n) {
    if (v === 0 || !isFinite(v)) return v;
    const order = Math.floor(Math.log10(Math.abs(v)));
    const step = Math.pow(10, order - n + 1);
    return Math.round(v / step) * step;
  }
  // format: {scale, decimals, sig, unit, attached, prefix, ranges}. A no-break space joins the number and the unit.
  function format(v, fmt, locale) {
    let f = fmt || {};
    // Ranges: pick the unit by the size of the value (for example, µs below 1 ms).
    if (f.ranges) f = f.ranges.find((x) => x.to == null || Math.abs(v) < x.to) || f.ranges[f.ranges.length - 1];
    let x = v * (f.scale == null ? 1 : f.scale);
    let decimals = f.decimals == null ? 0 : f.decimals;
    if (f.sig) {
      x = significant(x, f.sig);
      const order = Math.floor(Math.log10(Math.abs(x) || 1));
      decimals = Math.max(0, f.sig - 1 - order);
      if (f.decimals != null) decimals = Math.min(decimals, f.decimals);
    }
    let txt = nf(decimals, safeLocale(locale)).format(x);
    if (txt === '-0') txt = '0';
    return (f.prefix || '') + txt + (f.unit ? (f.attached ? '' : '\u00a0') + f.unit : '');
  }

  // Text template: {expression|format}. The format is the name of a format of the phase.
  function fill(txt, scope, formats) {
    if (txt == null) return '';
    return String(txt).replace(/\{([^{}|]+)\|([^{}]+)\}/g, function (_, expr, name) {
      const fmt = (formats || {})[name.trim()];
      if (!fmt) throw new Error('Unknown format: ' + name);
      return format(scope.value(expr.trim()), fmt, scope.locale);
    });
  }

  root.Calc = { compile: compiled, createScope, format, fill, significant };
})(window);
