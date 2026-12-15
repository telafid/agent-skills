/* Visual components of the interactive video. None knows the topic:
 * labels, calculations, colors and numbers come from the scene data. */
(function (root) {
  'use strict';
  const E = root.Engine;
  const el = E.el;

  // ---------- Shared parts ----------
  // Category boxes (for example: model, GPU, load). Each item has a label, a value and a color.
  function boxes(list, ctx, sc) {
    const wrap = el('div', { class: 'av-boxes' });
    (list || []).forEach((c) => {
      const bx = el('div', { class: 'av-box' + (c.dashed ? ' av-dashed' : ''), style: '--cx:' + ctx.color(c.color || 'gray') });
      bx.appendChild(el('div', { class: 'av-box-head', text: c.title }));
      const dl = el('dl', { class: 'av-items' });
      (c.items || []).forEach((it) => {
        const row = el('div', { class: 'av-item', style: '--it:' + ctx.color(it.color || 'ink') }, [
          el('dt', {}, [
            it.symbol ? el('span', { class: 'av-symbol', text: it.symbol }) : null,
            el('span', { text: ctx.fill(it.label, sc) })
          ]),
          el('dd', { text: ctx.fill(it.value, sc) })
        ]);
        dl.appendChild(row);
      });
      bx.appendChild(dl);
      wrap.appendChild(bx);
    });
    return wrap;
  }

  function feedback(ctx, right, texts) {
    const box = el('div', { class: 'av-feedback ' + (right ? 'av-right' : 'av-wrong'), role: 'status' });
    box.appendChild(el('p', {}, [el('strong', { text: right ? ctx.texts.correct : ctx.texts.wrong }), ' ' + texts[0]]));
    texts.slice(1).forEach((t) => box.appendChild(el('p', { text: t })));
    return box;
  }

  // Slider with a linear or logarithmic scale.
  function slider(op) {
    const N = 1000;
    const log = op.scale === 'log';
    const toPos = (v) => log ? Math.round(N * Math.log(v / op.min) / Math.log(op.max / op.min)) : Math.round(N * (v - op.min) / (op.max - op.min));
    const fromPos = (p) => {
      let v = log ? op.min * Math.pow(op.max / op.min, p / N) : op.min + (op.max - op.min) * p / N;
      if (op.integer) v = Math.round(v);
      return v;
    };
    const input = el('input', { type: 'range', min: 0, max: N, step: 1, value: toPos(op.value), 'aria-label': op.label });
    input.addEventListener('input', () => op.changed(fromPos(+input.value)));
    return { input, set: (v) => { input.value = toPos(v); } };
  }

  // ---------- Prediction with options ----------
  E.register('choice', function (blockRoot, d, ctx) {
    if (d.boxes) blockRoot.appendChild(boxes(d.boxes, ctx));
    if (d.stem) blockRoot.appendChild(el('p', { class: 'av-stem', text: ctx.fill(d.stem) }));
    const grid = el('div', { class: 'av-options', role: 'group', 'aria-label': d.group_label || ctx.texts.options });
    const out = el('div', { class: 'av-output' });
    blockRoot.appendChild(grid);
    blockRoot.appendChild(out);
    const buttons = {};
    function show(id, animated) {
      Object.keys(buttons).forEach((k) => {
        const b = buttons[k];
        const op = d.options.find((o) => o.id === k);
        b.disabled = true;
        b.classList.toggle('av-chosen', k === id);
        b.classList.toggle('av-correct', !!op.correct);
        b.setAttribute('aria-pressed', k === id ? 'true' : 'false');
      });
      const op = d.options.find((o) => o.id === id);
      const correct = d.options.find((o) => o.correct);
      // The copied answers carry the label and the result, not only the option id.
      if (!ctx.getExtra('choice')) {
        ctx.setExtra('choice', {
          label: ctx.fill(op.label) + (op.unit ? ' ' + op.unit : ''),
          correct: !!op.correct,
          correct_was: correct ? ctx.fill(correct.label) + (correct.unit ? ' ' + correct.unit : '') : null
        });
      }
      const texts = [ctx.fill(op.explanation)];
      if (!op.correct && correct) texts.push(ctx.fill(correct.explanation));
      out.innerHTML = '';
      const fb = feedback(ctx, !!op.correct, texts);
      out.appendChild(fb);
      if (animated) ctx.animate({ dur: 350, frame: (p) => { fb.style.opacity = p; fb.style.transform = 'translateY(' + (8 * (1 - p)) + 'px)'; } });
    }
    d.options.forEach((o) => {
      const b = el('button', { type: 'button', class: 'av-option', 'aria-pressed': 'false', 'data-your-answer': ctx.texts.your_answer }, [
        el('span', { class: 'av-option-value' + (/^[~\d.,\s ]+$/.test(ctx.fill(o.label)) ? ' av-number' : ''), text: ctx.fill(o.label) }),
        o.unit ? el('span', { class: 'av-option-unit', text: o.unit }) : null
      ]);
      b.addEventListener('click', () => { if (ctx.answer() != null) return; ctx.setAnswer(o.id); show(o.id, true); });
      buttons[o.id] = b;
      grid.appendChild(b);
    });
    if (ctx.answer() != null) show(ctx.answer(), false);
    return {};
  });

  // ---------- Boxes alone ----------
  E.register('boxes', function (blockRoot, d, ctx) {
    blockRoot.appendChild(boxes(d.boxes, ctx));
    return {};
  });

  // ---------- Race: two lanes on the same clock, counted in squares ----------
  E.register('race', function (blockRoot, d, ctx) {
    const sc = ctx.scope;
    const dur = d.duration;              // in seconds
    const q = d.square;                  // units per square
    const lanes = d.lanes.map((p) => Object.assign({}, p, { rate: sc.value(p.rate) }));
    const capacity = Math.ceil(Math.max.apply(null, lanes.map((p) => p.rate)) * dur / q);
    blockRoot.appendChild(el('p', { class: 'av-square-legend' }, [el('span', { class: 'av-q-sample', 'aria-hidden': 'true' }), ' ' + ctx.fill(d.square_legend)]));
    const rows = lanes.map((p) => {
      const grid = el('div', { class: 'av-grid', style: '--q:' + ctx.color(p.color) });
      const qs = [];
      for (let i = 0; i < capacity; i++) { const s = el('i'); qs.push(s); grid.appendChild(s); }
      const num = el('span', { class: 'av-lane-num' });
      const row = el('div', { class: 'av-lane', style: '--q:' + ctx.color(p.color) }, [
        el('div', { class: 'av-lane-head' }, [el('span', { class: 'av-lane-label', text: ctx.fill(p.label) }), num]),
        grid
      ]);
      blockRoot.appendChild(row);
      return { p, qs, num };
    });
    const clockText = el('output', { class: 'av-clock-text' });
    const sl = slider({ min: 0, max: dur * 1000, value: 0, label: d.clock_label, changed: (v) => { anim && anim.stop(); draw(v / 1000); } });
    blockRoot.appendChild(el('label', { class: 'av-control av-clock' }, [el('span', { class: 'av-control-label', text: d.clock_label }), sl.input, clockText]));
    const end = el('p', { class: 'av-conclusion', text: ctx.fill(d.conclusion) });
    blockRoot.appendChild(end);
    function draw(t) {
      rows.forEach((l) => {
        const n = l.p.rate * t;
        const full = n / q;
        l.qs.forEach((s, i) => {
          const f = Math.max(0, Math.min(1, full - i));
          s.style.setProperty('--f', f.toFixed(3));
          s.className = f >= 1 ? 'on' : (f > 0 ? 'part' : '');
        });
        l.num.textContent = ctx.fill('{' + n + '|' + (d.count_format) + '}');
      });
      clockText.textContent = ctx.fill('{' + t + '|' + d.clock_format + '}');
      end.style.opacity = t >= dur ? 1 : 0.0;
    }
    let anim = null;
    draw(0);
    anim = ctx.animate({ dur: d.animation_ms || 4000, delay: 300, ease: false, frame: (p) => { draw(p * dur); sl.set(p * dur * 1000); } });
    return { destroy() { anim && anim.stop(); } };
  });

  // ---------- Sort cards into boxes ----------
  E.register('sort', function (blockRoot, d, ctx) {
    const placed = Object.assign({}, ctx.getExtra('placed') || {});
    let selected = null;
    const zones = {};
    const area = el('div', { class: 'av-zones' });
    d.boxes.forEach((c) => {
      const list = el('div', { class: 'av-zone-list' });
      // The zone is a div with the button role: a <button> cannot hold the placed cards.
      const bt = el('div', { class: 'av-zone' + (c.dashed ? ' av-dashed' : ''), style: '--cx:' + ctx.color(c.color), role: 'button', tabindex: '0', 'aria-label': c.title }, [
        el('span', { class: 'av-box-head', text: c.title }),
        c.hint ? el('span', { class: 'av-zone-hint', text: c.hint }) : null,
        list
      ]);
      bt.addEventListener('click', () => drop(c.id));
      bt.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ev.stopPropagation(); drop(c.id); } });
      zones[c.id] = { bt, list };
      area.appendChild(bt);
    });
    const tray = el('div', { class: 'av-tray', role: 'group', 'aria-label': d.tray_label || '' });
    const msg = el('div', { class: 'av-output', role: 'status' });
    const instruction = d.instruction ? el('p', { class: 'av-stem', text: d.instruction }) : null;
    if (instruction) blockRoot.appendChild(instruction);
    blockRoot.appendChild(tray);
    blockRoot.appendChild(area);
    blockRoot.appendChild(msg);
    const cards = {};
    d.cards.forEach((c) => {
      const b = el('button', { type: 'button', class: 'av-card', style: '--it:' + ctx.color(c.color || 'ink') }, [
        el('span', { class: 'av-card-value', text: ctx.fill(c.value) }),
        el('span', { class: 'av-card-label', text: ctx.fill(c.label) })
      ]);
      b.addEventListener('click', () => {
        if (placed[c.id]) return;
        selected = selected === c.id ? null : c.id;
        Object.keys(cards).forEach((k) => cards[k].classList.toggle('av-sel', k === selected));
        blockRoot.classList.toggle('av-choosing', !!selected);
        msg.innerHTML = '';
        if (selected) msg.appendChild(el('p', { class: 'av-hint', text: d.box_instruction }));
      });
      cards[c.id] = b;
      tray.appendChild(b);
    });
    function place(id, animated) {
      const old = cards[id];
      const c = d.cards.find((x) => x.id === id);
      const before = old.getBoundingClientRect();
      // The placed card becomes a plain element, with no click.
      const b = el('div', { class: 'av-card av-placed', style: old.getAttribute('style') }, Array.from(old.childNodes));
      old.remove();
      cards[id] = b;
      zones[c.box].list.appendChild(b);
      if (animated && !ctx.reduced) {
        const after = b.getBoundingClientRect();
        const dx = before.left - after.left, dy = before.top - after.top;
        ctx.animate({ dur: 450, frame: (p) => { b.style.transform = 'translate(' + dx * (1 - p) + 'px,' + dy * (1 - p) + 'px)'; }, done: () => { b.style.transform = ''; } });
      }
    }
    function drop(boxId) {
      if (!selected) { msg.innerHTML = ''; msg.appendChild(el('p', { class: 'av-hint', text: d.instruction })); return; }
      const c = d.cards.find((x) => x.id === selected);
      msg.innerHTML = '';
      if (c.box === boxId) {
        placed[c.id] = true;
        ctx.setExtra('placed', placed);
        place(c.id, true);
        msg.appendChild(feedback(ctx, true, [ctx.fill(c.why)]));
      } else {
        const b = cards[c.id];
        msg.appendChild(feedback(ctx, false, [ctx.fill((c.mistakes && c.mistakes[boxId]) || c.why)]));
        b.classList.add('av-shake');
        setTimeout(() => b.classList.remove('av-shake'), 450);
        b.classList.remove('av-sel');
      }
      selected = null;
      blockRoot.classList.remove('av-choosing');
      checkDone();
    }
    function checkDone() {
      const all = d.cards.every((c) => placed[c.id]);
      tray.classList.toggle('av-empty', all);
      if (instruction) instruction.hidden = all;
      if (all && d.conclusion) { msg.innerHTML = ''; msg.appendChild(el('p', { class: 'av-conclusion', text: ctx.fill(d.conclusion) })); }
    }
    Object.keys(placed).forEach((id) => cards[id] && place(id, false));
    checkDone();
    return {};
  });

  // ---------- Loop of passes: each pass reads the whole block again ----------
  E.register('loop', function (blockRoot, d, ctx) {
    const sc = ctx.scope;
    const total = sc.value(d.read.total);
    let passes = ctx.getExtra('passes') || 0;
    let queue = 0;
    let running = false;
    const text = el('p', { class: 'av-loop-text' }, [el('span', { class: 'av-prompt', text: d.prompt })]);
    const generated = [];
    const ellipsis = el('span', { class: 'av-prompt', text: ' …', hidden: true });
    text.appendChild(ellipsis);
    const visible = d.visible_tokens || 12;
    function showTokens(n) {
      while (generated.length < n) {
        const tk = d.tokens[generated.length % d.tokens.length];
        const s = el('span', { class: 'av-token', text: tk });
        generated.push(s); text.appendChild(s);
      }
      // Show only the last tokens, so the text fits in the scene.
      generated.forEach((s, i) => { s.hidden = i < generated.length - visible; });
      ellipsis.hidden = generated.length <= visible;
    }
    const slices = [];
    const memory = el('div', { class: 'av-memory', 'aria-hidden': 'true' });
    for (let i = 0; i < d.layers; i++) { const f = el('i'); slices.push(f); memory.appendChild(f); }
    const calc = el('div', { class: 'av-calc' }, [d.compute_detail ? el('span', { class: 'av-calc-text', text: ctx.fill(d.compute_detail) }) : null]);
    const stream = el('div', { class: 'av-stream', 'aria-hidden': 'true' }, [el('i')]);
    const meter = el('div', { class: 'av-meter' }, [el('i')]);
    const meterText = el('span', { class: 'av-meter-text' });
    const totalText = el('strong', { class: 'av-total-num' });
    const passText = el('strong', { class: 'av-total-num' });
    const btOne = el('button', { type: 'button', class: 'av-bt av-bt-action', text: d.buttons.one });
    const btTen = el('button', { type: 'button', class: 'av-bt av-bt-light', text: d.buttons.ten });
    blockRoot.appendChild(el('div', { class: 'av-loop' }, [
      el('div', { class: 'av-loop-text-box' }, [el('span', { class: 'av-mini-label', text: d.text_label }), text]),
      el('div', { class: 'av-loop-machine' }, [
        el('div', { class: 'av-loop-col' }, [el('span', { class: 'av-mini-label av-color-blue', text: ctx.fill(d.memory_label) }), memory]),
        stream,
        el('div', { class: 'av-loop-col' }, [el('span', { class: 'av-mini-label av-color-orange', text: d.compute_label }), calc])
      ]),
      el('div', { class: 'av-loop-readout' }, [
        el('div', { class: 'av-meter-head' }, [el('span', { text: d.read.label }), meterText]),
        meter,
        el('div', { class: 'av-totals' }, [
          el('span', {}, [el('span', { class: 'av-mini-label', text: d.passes_label }), passText]),
          el('span', {}, [el('span', { class: 'av-mini-label', text: d.accumulated.label }), totalText])
        ])
      ]),
      el('div', { class: 'av-loop-buttons' }, [btOne, btTen])
    ]));
    function draw(p) {
      const k = Math.min(d.layers - 1, Math.floor(p * d.layers));
      slices.forEach((f, i) => { f.className = p > 0 && p < 1 && i === k ? 'reading' : (p > 0 && i < k ? 'read' : ''); });
      calc.classList.toggle('active', p > 0 && p < 1 && (p * d.layers) % 1 > 0.6);
      stream.classList.toggle('active', p > 0 && p < 1);
      meter.firstChild.style.width = (p * 100) + '%';
      meterText.textContent = ctx.fill('{' + (p * total) + '|' + d.read.format + '}');
      passText.textContent = String(passes + (p > 0 && p < 1 ? 1 : 0));
      totalText.textContent = ctx.fill('{' + ((passes + (p < 1 ? p : 0)) * total) + '|' + d.accumulated.format + '}');
    }
    function pass() {
      if (running) return;
      if (queue <= 0) return;
      running = true; queue--;
      updateButtons();
      const short = queue > 0 ? 0.45 : 1;
      ctx.animate({
        dur: (d.dur || 1400) * short, ease: false,
        frame: (p) => draw(p),
        done: () => {
          passes++; showTokens(passes); ctx.setExtra('passes', passes);
          draw(1); running = false; updateButtons();
          if (queue > 0) pass();
        }
      });
    }
    function updateButtons() { btOne.disabled = running; btTen.disabled = running; }
    btOne.addEventListener('click', () => { queue += 1; pass(); });
    btTen.addEventListener('click', () => { queue += 10; pass(); });
    showTokens(passes);
    draw(passes ? 1 : 0);
    if (passes === 0 && d.auto) { queue = 1; pass(); }
    return {};
  });

  // ---------- Lab: controls, time bars with the live calculation, curve ----------
  E.register('lab', function (blockRoot, d, ctx) {
    const base = ctx.scope;
    const vars = {};
    Object.keys(d.vars || {}).forEach((k) => { vars[k] = base.value(d.vars[k]); });
    const saved = ctx.getExtra('vars');
    if (saved) Object.keys(saved).forEach((k) => { if (k in vars) vars[k] = saved[k]; });
    let zoom = (d.magnifier && (ctx.getExtra('zoom') || d.magnifier.initial)) || 1;
    const sets = {};
    const controlReadouts = {};

    // Control groups (boxes with a header)
    const groups = el('div', { class: 'av-boxes av-lab-groups' });
    (d.groups || []).forEach((g) => {
      const bx = el('div', { class: 'av-box' + (g.dashed ? ' av-dashed' : ''), style: '--cx:' + ctx.color(g.color) });
      bx.appendChild(el('div', { class: 'av-box-head', text: g.title }));
      (g.fixed || []).forEach((it) => bx.appendChild(el('div', { class: 'av-item', style: '--it:' + ctx.color(it.color) }, [
        el('dt', { text: it.label }), el('dd', { text: ctx.fill(it.value) })
      ])));
      (g.controls || []).forEach((c) => {
        const val = el('output', { class: 'av-control-value', style: 'color:' + ctx.color(c.color) });
        controlReadouts[c.var] = () => { val.textContent = ctx.fill('{' + vars[c.var] + '|' + c.format + '}'); };
        if (c.type === 'buttons') {
          const seg = el('div', { class: 'av-seg-buttons', role: 'group', 'aria-label': c.label });
          const bts = c.options.map((o) => {
            const v = base.value(o.value);
            const b = el('button', { type: 'button', text: o.label, 'aria-pressed': 'false' });
            b.addEventListener('click', () => change(c.var, v));
            seg.appendChild(b);
            return { b, v };
          });
          sets[c.var] = () => bts.forEach((x) => { const on = Math.abs(x.v - vars[c.var]) < 1e-12 * Math.abs(x.v); x.b.setAttribute('aria-pressed', on ? 'true' : 'false'); });
          bx.appendChild(el('div', { class: 'av-control av-control-buttons' }, [el('span', { class: 'av-control-label', text: c.label }), seg, val]));
        } else {
          const s = slider({ min: base.value(c.min), max: base.value(c.max), scale: c.scale, integer: c.integer, value: vars[c.var], label: c.label, changed: (v) => change(c.var, v, true) });
          sets[c.var] = () => s.set(vars[c.var]);
          bx.appendChild(el('label', { class: 'av-control' }, [el('span', { class: 'av-control-label', text: c.label }), s.input, val]));
        }
      });
      groups.appendChild(bx);
    });
    if ((d.groups || []).length) blockRoot.appendChild(groups);

    // Presets
    if (d.presets) {
      const at = el('div', { class: 'av-presets' });
      d.presets.forEach((a) => {
        const b = el('button', { type: 'button', class: 'av-bt av-bt-light av-preset', text: a.label });
        b.addEventListener('click', () => {
          const goal = {};
          Object.keys(a.values).forEach((k) => { goal[k] = base.value(a.values[k]); });
          transition(goal);
        });
        at.appendChild(b);
      });
      blockRoot.appendChild(at);
    }

    // Time bars
    const bars = (d.bars || []).map((b) => {
      const fill = el('i', { style: 'background:' + ctx.color(b.color) });
      const track = el('div', { class: 'av-track' }, [fill]);
      const mark = el('span', { class: 'av-decide', text: (d.highlight && d.highlight.label) || '' });
      const calc = el('span', { class: 'av-bar-calc' });
      const row = el('div', { class: 'av-bar', style: '--b:' + ctx.color(b.color) }, [
        el('div', { class: 'av-bar-head' }, [el('span', { class: 'av-bar-label', text: b.label }), mark]),
        track, calc
      ]);
      return { b, fill, track, calc, row, mark };
    });
    let axis = null;
    if (bars.length) {
      const box = el('div', { class: 'av-bars' });
      bars.forEach((x) => box.appendChild(x.row));
      axis = el('div', { class: 'av-axis' });
      box.appendChild(axis);
      blockRoot.appendChild(box);
    }
    let magnifierText = null;
    if (d.magnifier) {
      magnifierText = el('output', { class: 'av-control-value' });
      const s = slider({ min: d.magnifier.min, max: d.magnifier.max, scale: 'log', value: zoom, label: d.magnifier.label, changed: (v) => { zoom = v; ctx.setExtra('zoom', v); draw(); } });
      sets.__zoom = () => s.set(zoom);
      blockRoot.appendChild(el('label', { class: 'av-control av-magnifier' }, [el('span', { class: 'av-control-label', text: d.magnifier.label }), s.input, magnifierText]));
    }

    // Readouts
    const readouts = (d.readouts || []).map((l) => {
      const v = el('span', { class: 'av-readout-calc' });
      const box = el('div', { class: 'av-readout' + (l.strong ? ' av-strong' : ''), style: '--b:' + ctx.color(l.color || 'ink') }, [el('span', { class: 'av-readout-label', text: l.label }), v]);
      return { l, v, box };
    });
    if (readouts.length) {
      const box = el('div', { class: 'av-readouts' });
      readouts.forEach((x) => box.appendChild(x.box));
      blockRoot.appendChild(box);
    }

    // Curve on a log scale
    let curve = null;
    if (d.curve) {
      curve = { svg: document.createElementNS('http://www.w3.org/2000/svg', 'svg'), d: d.curve };
      curve.svg.setAttribute('class', 'av-curve');
      curve.svg.setAttribute('role', 'img');
      curve.svg.setAttribute('aria-label', d.curve.y_label + ' ' + ctx.texts.per + ' ' + d.curve.x_label);
      // Legend of the regions outside the chart, so it does not cover the curve.
      const leg = el('div', { class: 'av-curve-legend' });
      (d.curve.regions || []).forEach((r) => leg.appendChild(el('span', {}, [el('i', { style: 'background:' + ctx.color(r.color) }), r.label])));
      blockRoot.appendChild(el('div', { class: 'av-curve-box' }, [curve.svg, leg]));
    }

    function scope() { return base.with(vars); }
    function draw() {
      const sc = scope();
      Object.keys(controlReadouts).forEach((k) => controlReadouts[k]());
      Object.keys(sets).forEach((k) => sets[k]());
      if (bars.length) {
        const vals = bars.map((x) => sc.value(x.b.value));
        const scale = d.bar_scale ? sc.value(d.bar_scale) : Math.max.apply(null, vals);
        const largest = vals.indexOf(Math.max.apply(null, vals));
        bars.forEach((x, i) => {
          const w = vals[i] / scale * zoom;
          x.fill.style.width = Math.min(100, w * 100) + '%';
          x.track.classList.toggle('av-clipped', w > 1.0001);
          x.calc.textContent = ctx.fill(x.b.calc, sc);
          x.row.classList.toggle('av-decide-on', !!d.highlight && i === largest);
        });
        // __scale: the time the full bar stands for, for the axis label.
        if (axis) axis.textContent = ctx.fill(d.axis_label, sc.with({ __scale: scale / zoom }));
      }
      if (magnifierText) magnifierText.textContent = ctx.fill('{' + zoom + '|' + d.magnifier.format + '}');
      readouts.forEach((x) => { x.v.textContent = ctx.fill(x.l.calc, sc); });
      if (curve) drawCurve(sc);
      blockRoot.classList.toggle('av-lab-two-col', !!curve && (bars.length > 0 || (d.groups || []).length > 0));
      ctx.setExtra('vars', vars);
    }

    function drawCurve(sc) {
      const c = curve.d;
      const svg = curve.svg;
      const W = svg.clientWidth || 600, H = svg.clientHeight || 220;
      const ns = 'http://www.w3.org/2000/svg';
      const m = { l: 52, r: 16, t: 26, b: 34 };
      const xmin = sc.value(c.xmin), xmax = sc.value(c.xmax), ymin = sc.value(c.ymin), ymax = sc.value(c.ymax);
      const X = (x) => m.l + (W - m.l - m.r) * Math.log(x / xmin) / Math.log(xmax / xmin);
      const Y = (y) => H - m.b - (H - m.t - m.b) * Math.log(Math.max(ymin, Math.min(ymax, y)) / ymin) / Math.log(ymax / ymin);
      const f = (x) => sc.with({ [c.x]: x }).value(c.y);
      svg.innerHTML = '';
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      const add = (tag, at, txt) => { const e = document.createElementNS(ns, tag); Object.keys(at).forEach((k) => e.setAttribute(k, at[k])); if (txt != null) e.textContent = txt; svg.appendChild(e); return e; };
      // regions
      (c.regions || []).forEach((r) => {
        const x0 = X(Math.max(xmin, sc.value(r.from))), x1 = X(Math.min(xmax, sc.value(r.to)));
        add('rect', { x: x0, y: m.t, width: Math.max(0, x1 - x0), height: H - m.t - m.b, fill: ctx.color(r.color), opacity: 0.12 });
      });
      // log grid
      for (let e = Math.ceil(Math.log10(ymin)); e <= Math.floor(Math.log10(ymax)); e++) {
        const y = Y(Math.pow(10, e));
        add('line', { x1: m.l, x2: W - m.r, y1: y, y2: y, class: 'av-grid-line' });
        add('text', { x: m.l - 6, y: y + 4, 'text-anchor': 'end', class: 'av-axis-text' }, ctx.fill('{' + Math.pow(10, e) + '|' + c.y_format + '}'));
      }
      (c.x_ticks || []).forEach((t) => {
        const v = sc.value(t);
        if (v < xmin || v > xmax) return;
        add('text', { x: X(v), y: H - m.b + 16, 'text-anchor': X(v) > W - 30 ? 'end' : (X(v) < m.l + 10 ? 'start' : 'middle'), class: 'av-axis-text' }, ctx.fill('{' + v + '|' + c.x_format + '}'));
        add('line', { x1: X(v), x2: X(v), y1: H - m.b, y2: H - m.b + 4, class: 'av-grid-line' });
      });
      add('text', { x: W - m.r, y: H - 4, 'text-anchor': 'end', class: 'av-axis-text av-axis-name' }, c.x_label);
      add('text', { x: m.l - 6, y: m.t - 10, 'text-anchor': 'end', class: 'av-axis-text av-axis-name' }, c.y_label || '');
      // curve
      let dpath = '';
      const N = 160;
      for (let i = 0; i <= N; i++) {
        const x = xmin * Math.pow(xmax / xmin, i / N);
        dpath += (i ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(f(x)).toFixed(1);
      }
      add('path', { d: dpath, class: 'av-curve-line', stroke: ctx.color(c.color || 'green') });
      // vertical marks
      (c.marks || []).forEach((mk) => {
        const v = sc.value(mk.x);
        if (v < xmin || v > xmax) return;
        add('line', { x1: X(v), x2: X(v), y1: m.t, y2: H - m.b, class: 'av-mark-line' });
        // Below, left of the line: the curve is always above it there.
        add('text', { x: X(v) - 6, y: H - m.b - 7, 'text-anchor': 'end', class: 'av-mark-text' }, ctx.fill(mk.label, sc));
      });
      // points
      (c.points || []).forEach((pt) => {
        if (pt.if && !sc.value(pt.if)) return;
        const x = sc.value(pt.x);
        const y = f(x);
        add('circle', { cx: X(x), cy: Y(y), r: 6, fill: ctx.color(pt.color || 'green'), class: 'av-point' });
        const right = X(x) > W * 0.6;
        const below = Y(y) < m.t + 16;
        add('text', { x: X(x) + (right ? -10 : 10), y: Y(y) + (below ? 22 : -12), 'text-anchor': right ? 'end' : 'start', class: 'av-point-text' }, ctx.fill(pt.label, sc));
      });
    }

    let currentAnim = null;
    function change(k, v) {
      if (currentAnim) { currentAnim.stop(); currentAnim = null; }
      vars[k] = v; draw();
    }
    function transition(goal) {
      if (currentAnim) currentAnim.stop();
      const from = Object.assign({}, vars);
      const logInterp = (a, b, p) => (a > 0 && b > 0) ? a * Math.pow(b / a, p) : a + (b - a) * p;
      currentAnim = ctx.animate({ dur: 700, frame: (p) => { Object.keys(goal).forEach((k) => { vars[k] = logInterp(from[k], goal[k], p); }); draw(); }, done: () => { Object.assign(vars, goal); currentAnim = null; draw(); } });
    }

    const ro = (curve && root.ResizeObserver) ? new ResizeObserver(() => drawCurve(scope())) : null;
    if (ro) ro.observe(curve.svg);

    // Entry: the bars grow from zero.
    draw();
    if (d.enter && !ctx.getExtra('vars')) {
      const goal = {};
      Object.keys(d.enter.from).forEach((k) => { goal[k] = vars[k]; vars[k] = base.value(d.enter.from[k]); });
      draw();
      transition(goal);
    } else if (bars.length) {
      bars.forEach((x) => { x.fill.style.transformOrigin = 'left'; });
      ctx.animate({ dur: 900, frame: (p) => bars.forEach((x) => { x.fill.style.transform = 'scaleX(' + p + ')'; }) });
    }
    return { destroy() { if (ro) ro.disconnect(); } };
  });

  // ---------- Derivation: legend first, one step at a time ----------
  E.register('derivation', function (blockRoot, d, ctx) {
    const colors = {};
    (d.legend || []).forEach((g) => (g.items || []).forEach((it) => { if (it.symbol) colors[it.symbol] = it.color; }));
    blockRoot.appendChild(boxes(d.legend, ctx));
    const list = el('ol', { class: 'av-steps' });
    blockRoot.appendChild(list);
    const bt = el('button', { type: 'button', class: 'av-bt av-bt-action', text: d.button });
    const btRow = el('div', { class: 'av-steps-actions' }, [bt]);
    blockRoot.appendChild(btRow);
    function formula(txt) {
      const f = el('div', { class: 'av-formula' });
      const parts = ctx.fill(txt).split(/(\[[^\]]+\])/);
      parts.forEach((p) => {
        const m = /^\[([^\]]+)\]$/.exec(p);
        if (m) f.appendChild(el('span', { class: 'av-sym', style: 'color:' + ctx.color(colors[m[1]] || 'ink'), text: m[1] }));
        else if (p) f.appendChild(document.createTextNode(p));
      });
      return f;
    }
    let n = ctx.getExtra('steps') || 1;
    function render(animateLast) {
      list.innerHTML = '';
      d.steps.slice(0, n).forEach((p, i) => {
        const li = el('li', { class: 'av-step' + (i === n - 1 ? ' av-step-current' : '') + (i === n - 2 ? ' av-step-prev' : '') }, [
          el('span', { class: 'av-step-n', text: String(i + 1) }),
          el('div', {}, [formula(p.formula), p.note ? el('p', { class: 'av-step-note', text: ctx.fill(p.note) }) : null])
        ]);
        list.appendChild(li);
        if (animateLast && i === n - 1) ctx.animate({ dur: 450, frame: (q) => { li.style.opacity = q; li.style.transform = 'translateY(' + 10 * (1 - q) + 'px)'; } });
      });
      bt.disabled = n >= d.steps.length;
      bt.textContent = n >= d.steps.length ? d.button_done : d.button;
      const lastLi = list.lastChild;
      if (lastLi && lastLi.scrollIntoView) lastLi.scrollIntoView({ block: 'nearest' });
    }
    bt.addEventListener('click', () => { if (n < d.steps.length) { n++; ctx.setExtra('steps', n); render(true); } });
    render(true);
    return {};
  });

  // ---------- Written guess ----------
  E.register('guess', function (blockRoot, d, ctx) {
    const ta = el('textarea', { rows: 2, placeholder: d.placeholder || '', 'aria-label': d.label });
    ta.value = ctx.getExtra('text') || '';
    const ok = el('span', { class: 'av-hint', role: 'status' });
    const bt = el('button', { type: 'button', class: 'av-bt av-bt-action', text: d.button });
    bt.addEventListener('click', () => { ctx.setExtra('text', ta.value.trim()); ok.textContent = ta.value.trim() ? d.saved : ''; });
    // Save on every keystroke: the learner can go straight to "Copy answers" without clicking save.
    ta.addEventListener('input', () => ctx.setExtra('text', ta.value.trim()));
    blockRoot.appendChild(el('label', { class: 'av-guess' }, [el('span', { class: 'av-control-label', text: d.label }), ta]));
    blockRoot.appendChild(el('div', { class: 'av-guess-actions' }, [bt, ok]));
    if (ta.value) ok.textContent = d.saved;
    return {};
  });
})(window);
