/* Shared page helpers: stacked-table labels, current-page mark, number formats, copy button, toast. */
(function () {
  'use strict';
  function label() {
    for (const c of document.querySelectorAll('.stack td:not([data-l])')) {
      let i = 0, p = c; while ((p = p.previousElementSibling)) i += p.colSpan;
      const t = c.closest('table'); const h = t.tHead && t.tHead.rows[0];
      c.dataset.l = h && h.cells[i] ? h.cells[i].textContent : '';
    }
  }
  const mo = new MutationObserver(label);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => {
    label();
    const here = location.pathname.split('/').pop() || 'index.html';
    for (const a of document.querySelectorAll('.tnav a')) if (a.getAttribute('href') === here) a.setAttribute('aria-current', 'page');
  });
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = (d) => new Intl.NumberFormat('en-CA', { minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = {
    n: (x, d = 0) => nf(d).format(x),
    usd: (x, d = 0) => (x < 0 ? '−$' : '$') + nf(d).format(Math.abs(x)),
    musd: (x, d = 1) => (x < 0 ? '−$' : '$') + nf(d).format(Math.abs(x)) + 'M',
    pct: (x, d = 0) => nf(d).format(x * 100) + '%'
  };
  let tt;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2200);
  }
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); toast('Copied'); }
    catch (e) { toast('Copy was blocked here. Select the text and copy it instead.'); }
  }
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  window.AU = { esc, fmt, toast, copy, store };
})();
