/**
 * SLAYwrapped — Lumiverse Spindle Frontend Entry
 *
 * Mounts styles, registers a Lumiverse Drawer Tab (+ Command Palette entry),
 * binds the Spindle context into host.js, and boots SLAYwrapped.
 */

// @ts-ignore — Bun bundles .css with `{ type: 'text' }` as an inline string
import styleCss from './style.css' with { type: 'text' };
import { bindLumiverseContext, openWrapped, unbindLumiverseContext } from './host.js';

const GIFT_ICON_SVG =
  '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
  '<rect x="3" y="8" width="18" height="4" rx="1"/>' +
  '<path d="M12 8v13"/>' +
  '<path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/>' +
  '<path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/>' +
  '</svg>';

export function setup(ctx: any) {
  ctx.deferReady?.();

  // Inject SLAYwrapped stylesheet safely through Lumiverse's DOM helper
  if (typeof ctx.dom?.injectCSS === 'function') {
    ctx.dom.injectCSS(styleCss);
  } else {
    const styleEl = document.createElement('style');
    styleEl.id = 'swr_lumiverse_css';
    styleEl.textContent = styleCss;
    document.head.appendChild(styleEl);
  }

  // Register a native Drawer Tab (automatically adds SLAYwrapped to sidebar & Ctrl+K)
  let tabHandle: any = null;
  if (typeof ctx.ui?.registerDrawerTab === 'function') {
    tabHandle = ctx.ui.registerDrawerTab({
      id: 'slay_wrapped',
      title: 'SLAYwrapped',
      shortName: 'Wrapped',
      headerTitle: 'SLAYwrapped',
      description: 'Your year in Lumiverse as Spotify Wrapped-style stories',
      keywords: ['wrapped', 'slay', 'stats', 'year', 'recap', 'summary'],
      iconSvg: GIFT_ICON_SVG,
    });

    const wrap = document.createElement('div');
    wrap.style.cssText = 'padding:16px;display:flex;flex-direction:column;gap:12px;';
    wrap.innerHTML = `
      <h3 style="margin:0;font-size:18px;font-weight:800;">SLAYwrapped</h3>
      <p style="margin:0;opacity:0.8;font-size:13px;line-height:1.45;">
        Count your Lumiverse chats for the year and watch your Spotify Wrapped-style story recap.
      </p>
      <button type="button" id="swr_tab_open" style="padding:12px 16px;border-radius:999px;border:0;font-weight:800;cursor:pointer;background:linear-gradient(135deg,#f472b6,#f9a8d4);color:#17171d;">
        Open SLAYwrapped
      </button>
      <p style="margin:0;opacity:0.55;font-size:11px;">
        Ported from wewwaistyping/SLAYwrapped
      </p>
    `;
    wrap.querySelector('#swr_tab_open')?.addEventListener('click', () => openWrapped());
    tabHandle.root.appendChild(wrap);
  }

  // Bind backend bridge first, then dynamically load index.js so HOST is ready
  void bindLumiverseContext(ctx)
    .then(() => import('./index.js'))
    .catch((err) => console.error('[SLAYwrapped] Failed to initialize:', err))
    .finally(() => ctx.ready?.());

  return () => {
    (globalThis as any).__swrDispose?.();
    unbindLumiverseContext();
    tabHandle?.destroy?.();
    ctx.dom?.cleanup?.();
    document.getElementById('swr_lumiverse_css')?.remove();
  };
}
