(function () {
  if (window.Mintrail) return;

  var scriptEl = document.currentScript;
  var baseOrigin = '';
  try {
    baseOrigin = scriptEl && scriptEl.src ? new URL(scriptEl.src).origin : window.location.origin;
  } catch (_) {
    baseOrigin = window.location.origin;
  }

  var activeOverlay = null;
  var activeCallbacks = {};

  function closeModal() {
    if (!activeOverlay) return;
    var el = activeOverlay;
    activeOverlay = null;
    el.style.opacity = '0';
    var frameWrap = el.firstChild;
    if (frameWrap) frameWrap.style.transform = 'scale(0.96) translateY(8px)';
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 220);
    if (typeof activeCallbacks.onClose === 'function') {
      activeCallbacks.onClose();
    }
    activeCallbacks = {};
  }

  function openModal(opts) {
    if (!opts || (!opts.slug && !opts.orderId)) {
      console.error('[Mintrail] open() requires { slug } or { orderId }');
      return;
    }
    closeModal();
    activeCallbacks = { onPaid: opts.onPaid, onClose: opts.onClose };

    var origin = (opts.baseUrl || baseOrigin).replace(/\/+$/, '');
    var targetUrl = opts.orderId
      ? origin + '/checkout/' + encodeURIComponent(opts.orderId) + '?embed=1'
      : origin + '/p/' + encodeURIComponent(opts.slug) + '?embed=1';

    var overlay = document.createElement('div');
    overlay.setAttribute('data-mintrail-overlay', 'true');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:2147483647',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
      'background:rgba(15,23,42,0.58)',
      'backdrop-filter:blur(8px)',
      '-webkit-backdrop-filter:blur(8px)',
      'opacity:0',
      'transition:opacity 220ms cubic-bezier(0.22,1,0.36,1)',
    ].join(';');

    var container = document.createElement('div');
    container.style.cssText = [
      'position:relative',
      'width:100%',
      'max-width:500px',
      'height:min(760px,92vh)',
      'border-radius:24px',
      'overflow:hidden',
      'box-shadow:0 25px 60px -12px rgba(0,0,0,0.35)',
      'background:#0f172a',
      'transform:scale(0.96) translateY(10px)',
      'transition:transform 260ms cubic-bezier(0.22,1,0.36,1)',
    ].join(';');

    var iframe = document.createElement('iframe');
    iframe.src = targetUrl;
    iframe.allow = 'clipboard-write; payment';
    iframe.style.cssText = 'width:100%;height:100%;border:0;display:block;background:transparent;';

    container.appendChild(iframe);
    overlay.appendChild(container);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeModal();
    });

    document.body.appendChild(overlay);
    activeOverlay = overlay;

    requestAnimationFrame(function () {
      overlay.style.opacity = '1';
      container.style.transform = 'scale(1) translateY(0)';
    });
  }

  window.addEventListener('message', function (ev) {
    if (!ev.data || typeof ev.data !== 'object') return;
    if (ev.data.type === 'mintrail:close') {
      closeModal();
    } else if (ev.data.type === 'mintrail:paid') {
      if (typeof activeCallbacks.onPaid === 'function') {
        activeCallbacks.onPaid(ev.data);
      }
    }
  });

  window.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && activeOverlay) closeModal();
  });

  document.addEventListener('click', function (ev) {
    var target = ev.target && ev.target.closest ? ev.target.closest('[data-mintrail-slug],[data-mintrail-order]') : null;
    if (!target) return;
    ev.preventDefault();
    var slug = target.getAttribute('data-mintrail-slug');
    var orderId = target.getAttribute('data-mintrail-order');
    openModal({ slug: slug, orderId: orderId });
  });

  window.Mintrail = {
    open: openModal,
    close: closeModal,
  };
})();
