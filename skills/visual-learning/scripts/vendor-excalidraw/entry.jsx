// Entry of lib/vendor/excalidraw/excalidraw.js. Exposes window.VLExcalidraw for lib/notebook.js.
// The notebook never touches React: it calls mount(), toSvg() and fromLegacy() only.
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  Excalidraw, MainMenu, exportToSvg, convertToExcalidrawElements,
  restoreElements, hashElementsVersion, FONT_FAMILY
} from '@excalidraw/excalidraw';
import css from '@excalidraw/excalidraw/index.css';

let styled = false;
function injectCss() {
  if (styled) return;
  styled = true;
  const st = document.createElement('style');
  st.setAttribute('data-vl', 'excalidraw');
  st.textContent = css;
  document.head.appendChild(st);
}

// The study colors (NAMING.md) as Excalidraw strokes. Legacy drawings keep their meaning.
const LEGACY_COLORS = { ink: '#1e1e1e', blue: '#1971c2', orange: '#e8590c', green: '#2f9e44', violet: '#6741d9', gray: '#868e96' };
// A box with a fill takes an arrow anywhere inside it. With no fill, only near its border.
// So new boxes get a light solid fill (open-color gray 1). Dark mode inverts it.
const BOX_FILL = '#f1f3f5';
const LANGS = { 'pt-BR': 'pt-BR', pt: 'pt-BR', en: 'en', es: 'es-ES' };
function langCode(language) {
  const l = String(language || 'en');
  return LANGS[l] || LANGS[l.split('-')[0]] || 'en';
}

const live = (elements) => (elements || []).filter((e) => e && !e.isDeleted);
// A plain copy of the live elements, as the note keeps them.
function snapshot(elements) { return JSON.parse(JSON.stringify(live(elements))); }

// mount(host, {elements, dark, language, startTool, onChange(elements), onReady(api)})
function mount(host, opts) {
  injectCss();
  opts = opts || {};
  const initial = restoreElements(opts.elements || [], null, { repairBindings: true });
  let lastHash = hashElementsVersion(initial);
  let api = null;
  let dark = !!opts.dark;
  const root = createRoot(host);
  function render() {
    root.render(
      <Excalidraw
        initialData={{
          elements: initial,
          appState: {
            viewBackgroundColor: '#ffffff',
            currentItemFontFamily: FONT_FAMILY.Nunito,
            currentItemRoughness: 0,
            currentItemRoundness: 'round',
            currentItemStrokeWidth: 2,
            currentItemBackgroundColor: BOX_FILL,
            currentItemFillStyle: 'solid'
          },
          scrollToContent: initial.length > 0
        }}
        theme={dark ? 'dark' : 'light'}
        langCode={langCode(opts.language)}
        aiEnabled={false}
        validateEmbeddable={false}
        handleKeyboardGlobally={false}
        autoFocus={true}
        detectScroll={true}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false, clearCanvas: true, export: false,
            loadScene: false, saveToActiveFile: false, saveAsImage: false, toggleTheme: null
          },
          tools: { image: false }
        }}
        excalidrawAPI={(a) => {
          if (api || !a) return;
          api = a;
          if (opts.startTool) setTimeout(() => api.setActiveTool({ type: opts.startTool }), 0);
          // Show the whole drawing: zoom out to fit, never in past 100 %.
          if (initial.length) {
            setTimeout(() => {
              api.scrollToContent(undefined, { fitToViewport: true, viewportZoomFactor: 0.85, maxZoom: 1, animate: false });
            }, 0);
          }
          if (opts.onReady) opts.onReady(api);
        }}
        onChange={(elements) => {
          const h = hashElementsVersion(elements);
          if (h === lastHash) return;
          lastHash = h;
          if (opts.onChange) opts.onChange(elements);
        }}
      >
        <MainMenu>
          <MainMenu.DefaultItems.ClearCanvas />
          <MainMenu.DefaultItems.Help />
        </MainMenu>
      </Excalidraw>
    );
  }
  render();
  return {
    api: () => api,
    elements: () => snapshot(api ? api.getSceneElementsIncludingDeleted() : initial),
    setDark(on) { dark = !!on; render(); },
    unmount() { root.unmount(); }
  };
}

// An SVG of the elements, with no background. The fonts that its text uses are inside it (data: URLs).
function toSvg(elements, opts) {
  opts = opts || {};
  const els = restoreElements(live(elements), null, { repairBindings: true });
  return exportToSvg({
    elements: els,
    appState: { exportBackground: false, exportWithDarkMode: !!opts.dark, viewBackgroundColor: '#ffffff' },
    files: null,
    exportPadding: opts.padding != null ? opts.padding : 12
  });
}

// The drawing format before Excalidraw ({nodes, edges, strokes}) as Excalidraw elements.
function fromLegacy(data) {
  data = data || {};
  const color = (c) => LEGACY_COLORS[c] || LEGACY_COLORS.ink;
  const skeleton = [];
  const boxes = {};
  // Point on the border of box b, on the line from its center to (tx, ty).
  const border = (b, tx, ty) => {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dx = tx - cx;
    const dy = ty - cy;
    if (!dx && !dy) return [cx, cy];
    const s = Math.min(dx ? (b.w / 2) / Math.abs(dx) : Infinity, dy ? (b.h / 2) / Math.abs(dy) : Infinity);
    return [cx + dx * s, cy + dy * s];
  };
  (Array.isArray(data.nodes) ? data.nodes : []).forEach((n) => {
    if (!n || typeof n !== 'object') return;
    const id = String(n.id);
    boxes[id] = { x: +n.x || 0, y: +n.y || 0, w: +n.w || 120, h: +n.h || 56 };
    const label = String(n.label || '');
    if (n.style === 'plain') {
      skeleton.push({ type: 'text', id, x: +n.x || 0, y: +n.y || 0, text: label || ' ', strokeColor: color(n.color), fontSize: 16, fontFamily: FONT_FAMILY.Nunito });
    } else {
      skeleton.push({
        type: 'rectangle', id, x: +n.x || 0, y: +n.y || 0, width: +n.w || 120, height: +n.h || 56,
        strokeColor: color(n.color), roughness: 0, roundness: { type: 3 }, strokeWidth: 2,
        backgroundColor: BOX_FILL, fillStyle: 'solid',
        label: label ? { text: label, fontSize: 16, fontFamily: FONT_FAMILY.Nunito, strokeColor: LEGACY_COLORS.ink } : undefined
      });
    }
  });
  (Array.isArray(data.edges) ? data.edges : []).forEach((e) => {
    const a = e && boxes[String(e.from)];
    const b = e && boxes[String(e.to)];
    if (!a || !b) return;
    const [x1, y1] = border(a, b.x + b.w / 2, b.y + b.h / 2);
    const [x2, y2] = border(b, a.x + a.w / 2, a.y + a.h / 2);
    skeleton.push({
      type: 'arrow', x: x1, y: y1, width: x2 - x1, height: y2 - y1, points: [[0, 0], [x2 - x1, y2 - y1]],
      roughness: 0, strokeWidth: 2, strokeColor: LEGACY_COLORS.gray,
      start: { id: String(e.from) }, end: { id: String(e.to) },
      label: e.label ? { text: String(e.label), fontSize: 14, fontFamily: FONT_FAMILY.Nunito } : undefined
    });
  });
  const out = convertToExcalidrawElements(skeleton, { regenerateIds: false });
  // Freehand strokes: freedraw elements, points relative to the first point.
  (Array.isArray(data.strokes) ? data.strokes : []).forEach((st, i) => {
    const pts = (st && Array.isArray(st.points) ? st.points : []).filter((p) => Array.isArray(p) && isFinite(p[0]) && isFinite(p[1]));
    if (!pts.length) return;
    const [x0, y0] = pts[0];
    const rel = pts.map((p) => [p[0] - x0, p[1] - y0]);
    const xs = rel.map((p) => p[0]);
    const ys = rel.map((p) => p[1]);
    out.push(...restoreElements([{
      type: 'freedraw', id: 'legacy-stroke-' + i, x: x0, y: y0, points: rel, pressures: [], simulatePressure: true,
      width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys),
      strokeColor: color(st.color), strokeWidth: Math.max(1, Math.min(4, +st.width || 2)), roughness: 0, opacity: 100
    }], null));
  });
  return snapshot(out);
}

// Readable lines for agents: shapes with their text, arrows with their ends.
function summary(elements) {
  const els = live(elements);
  const byId = {};
  els.forEach((e) => { byId[e.id] = e; });
  const textOf = (e) => {
    const t = (e.boundElements || []).map((b) => byId[b.id]).find((x) => x && x.type === 'text');
    return t ? t.text : '';
  };
  return els.filter((e) => !(e.type === 'text' && e.containerId)).map((e) => {
    if (e.type === 'arrow') {
      const a = e.startBinding && byId[e.startBinding.elementId];
      const b = e.endBinding && byId[e.endBinding.elementId];
      return { type: 'arrow', from: a ? textOf(a) || a.type : null, to: b ? textOf(b) || b.type : null, text: textOf(e) };
    }
    return { type: e.type, text: e.type === 'text' ? e.text : textOf(e) };
  });
}

window.VLExcalidraw = { version: '0.18.1', mount, toSvg, fromLegacy, summary, isEmpty: (els) => live(els).length === 0 };
