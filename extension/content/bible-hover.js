// Content script for Phase 7: Bible-reference hover (Douay-Rheims).
//
// Registered dynamically via browser.scripting ONLY when the user opts in on
// the Settings page and grants website access. Never loaded otherwise.

(() => {
  if (window.__narthexBibleHoverLoaded) {
    return;
  }
  window.__narthexBibleHoverLoaded = true;

  const SKIP_TAGS = new Set([
    'SCRIPT',
    'STYLE',
    'NOSCRIPT',
    'TEXTAREA',
    'INPUT',
    'SELECT',
    'OPTION',
    'CODE',
    'PRE',
    'SVG',
    'MATH',
    'IFRAME',
    'CANVAS',
  ]);

  const CANDIDATE_REGEX = /\b\d{1,3}:\d{1,3}\b/;
  const MAX_TEXT_NODES = 200;

  let tooltipHost = null;
  let tooltipCard = null;
  let activeTrigger = null;
  let hideTimer = null;

  function ensureStyles() {
    if (document.getElementById('narthex-bible-ref-style')) {
      return;
    }
    const style = document.createElement('style');
    style.id = 'narthex-bible-ref-style';
    style.textContent =
      '.narthex-bible-ref { text-decoration: underline dotted; text-underline-offset: 0.18em; cursor: help; }';
    (document.head || document.documentElement).append(style);
  }

  function ensureTooltip() {
    if (tooltipHost) {
      return;
    }
    tooltipHost = document.createElement('div');
    tooltipHost.id = 'narthex-bible-tooltip';
    tooltipHost.style.position = 'fixed';
    tooltipHost.style.zIndex = '2147483647';
    tooltipHost.style.top = '0';
    tooltipHost.style.left = '0';
    tooltipHost.style.pointerEvents = 'none';

    const shadow = tooltipHost.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        color-scheme: light dark;
      }
      .card {
        display: none;
        position: fixed;
        max-width: 24rem;
        max-height: 20rem;
        overflow-y: auto;
        padding: 0.85rem 1rem;
        border-radius: 0.35rem;
        border: 1px solid #c7bca8;
        background: #faf7f0;
        color: #1f1b16;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        font-family: 'Iowan Old Style', 'Palatino Linotype', 'URW Palladio L', P052, serif;
        font-size: 0.95rem;
        line-height: 1.5;
        pointer-events: auto;
      }
      .card[data-open="true"] {
        display: block;
      }
      .header {
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 0.75rem;
        margin-bottom: 0.45rem;
        padding-bottom: 0.35rem;
        border-bottom: 1px solid rgba(92, 85, 75, 0.25);
      }
      .ref {
        color: #7a5c2e;
        font-size: 1.02rem;
        font-weight: 600;
      }
      .trans {
        color: #5c554b;
        font-size: 0.8rem;
      }
      .verses {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      .verses li + li {
        margin-top: 0.3rem;
      }
      .num {
        color: #7a5c2e;
        font-size: 0.8rem;
        font-weight: 600;
        vertical-align: super;
        margin-right: 0.2rem;
      }
      .truncated {
        margin: 0.45rem 0 0;
        color: #5c554b;
        font-size: 0.82rem;
        font-style: italic;
      }
      @media (prefers-color-scheme: dark) {
        .card {
          background: #1c1a17;
          color: #f1ece2;
          border-color: #4a453d;
          box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
        }
        .ref, .num {
          color: #d9b77a;
        }
        .trans, .truncated {
          color: #b5ad9f;
        }
      }
    `;

    tooltipCard = document.createElement('div');
    tooltipCard.className = 'card';
    tooltipCard.setAttribute('role', 'tooltip');
    tooltipCard.addEventListener('mouseenter', cancelHide);
    tooltipCard.addEventListener('mouseleave', scheduleHide);

    shadow.append(style, tooltipCard);
    document.documentElement.append(tooltipHost);
  }

  function cancelHide() {
    if (hideTimer !== null) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }
  }

  function hideTooltip() {
    cancelHide();
    activeTrigger = null;
    if (tooltipCard) {
      tooltipCard.removeAttribute('data-open');
    }
  }

  function scheduleHide() {
    cancelHide();
    hideTimer = setTimeout(hideTooltip, 200);
  }

  function positionTooltip(triggerEl) {
    const rect = triggerEl.getBoundingClientRect();
    const margin = 8;
    const cardRect = tooltipCard.getBoundingClientRect();

    let top = rect.bottom + margin;
    if (top + cardRect.height > window.innerHeight - margin) {
      top = Math.max(margin, rect.top - cardRect.height - margin);
    }

    let left = rect.left;
    if (left + cardRect.width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - cardRect.width - margin);
    }

    tooltipCard.style.top = `${Math.round(top)}px`;
    tooltipCard.style.left = `${Math.round(left)}px`;
  }

  function renderPassage(passage, triggerEl) {
    ensureTooltip();
    tooltipCard.replaceChildren();

    const header = document.createElement('div');
    header.className = 'header';

    const refEl = document.createElement('span');
    refEl.className = 'ref';
    refEl.textContent = passage.reference;

    const transEl = document.createElement('span');
    transEl.className = 'trans';
    transEl.textContent = passage.translation;

    header.append(refEl, transEl);

    const list = document.createElement('ul');
    list.className = 'verses';
    for (const verse of passage.verses) {
      const li = document.createElement('li');
      const num = document.createElement('span');
      num.className = 'num';
      num.textContent = String(verse.number);
      li.append(num, verse.text);
      list.append(li);
    }

    tooltipCard.append(header, list);

    if (passage.truncated) {
      const note = document.createElement('p');
      note.className = 'truncated';
      note.textContent = 'Showing first 12 verses.';
      tooltipCard.append(note);
    }

    tooltipCard.setAttribute('data-open', 'true');
    positionTooltip(triggerEl);
  }

  async function handleTriggerEnter(event) {
    const triggerEl = event.currentTarget;
    cancelHide();
    activeTrigger = triggerEl;

    const refData = {
      book: triggerEl.dataset.narthexBook,
      chapter: Number(triggerEl.dataset.narthexChapter),
      startVerse: Number(triggerEl.dataset.narthexStart),
      endVerse: Number(triggerEl.dataset.narthexEnd),
      formatted: triggerEl.dataset.narthexFormatted,
    };

    try {
      const passage = await browser.runtime.sendMessage({
        type: 'lookup-bible',
        ref: refData,
      });
      if (passage && activeTrigger === triggerEl) {
        renderPassage(passage, triggerEl);
      }
    } catch {
      // Ignore transient messaging errors if the background page is restarting.
    }
  }

  function shouldSkipElement(el) {
    if (!el || SKIP_TAGS.has(el.tagName)) {
      return true;
    }
    if (el.isContentEditable) {
      return true;
    }
    if (el.classList && el.classList.contains('narthex-bible-ref')) {
      return true;
    }
    return false;
  }

  async function scanDocument() {
    if (!document.body) {
      return;
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !CANDIDATE_REGEX.test(node.nodeValue)) {
          return NodeFilter.FILTER_REJECT;
        }
        let parent = node.parentElement;
        while (parent) {
          if (shouldSkipElement(parent)) {
            return NodeFilter.FILTER_REJECT;
          }
          parent = parent.parentElement;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const nodes = [];
    let current;
    while ((current = walker.nextNode()) && nodes.length < MAX_TEXT_NODES) {
      nodes.push(current);
    }
    if (nodes.length === 0) {
      return;
    }

    let matchGroups;
    try {
      matchGroups = await browser.runtime.sendMessage({
        type: 'find-bible-refs',
        texts: nodes.map((n) => n.nodeValue),
      });
    } catch {
      return;
    }

    if (!Array.isArray(matchGroups)) {
      return;
    }

    let wrappedAny = false;
    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const matches = matchGroups[i];
      if (!node.parentNode || !Array.isArray(matches) || matches.length === 0) {
        continue;
      }

      const text = node.nodeValue;
      const frag = document.createDocumentFragment();
      let cursor = 0;

      for (const m of matches) {
        if (m.start < cursor || m.end > text.length) {
          continue;
        }
        if (m.start > cursor) {
          frag.append(text.slice(cursor, m.start));
        }

        const span = document.createElement('span');
        span.className = 'narthex-bible-ref';
        span.tabIndex = 0;
        span.textContent = text.slice(m.start, m.end);
        span.dataset.narthexBook = m.book;
        span.dataset.narthexChapter = String(m.chapter);
        span.dataset.narthexStart = String(m.startVerse);
        span.dataset.narthexEnd = String(m.endVerse);
        span.dataset.narthexFormatted = m.formatted;

        span.addEventListener('mouseenter', handleTriggerEnter);
        span.addEventListener('mouseleave', scheduleHide);
        span.addEventListener('focusin', handleTriggerEnter);
        span.addEventListener('focusout', scheduleHide);

        frag.append(span);
        cursor = m.end;
        wrappedAny = true;
      }

      if (cursor < text.length) {
        frag.append(text.slice(cursor));
      }
      node.parentNode.replaceChild(frag, node);
    }

    if (wrappedAny) {
      ensureStyles();
    }
  }

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      hideTooltip();
    }
  });

  scanDocument();
})();
