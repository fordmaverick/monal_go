/* ==========================================================================
   MONAL. — Gestor Modular de Consentimiento de Cookies (LFPDPPP vigente)
   Persistencia en localStorage, modal configurable y reapertura desde footer.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'monal_cookie_consent_v1';

  function readConsent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || parsed.essential !== true) return null;
      return {
        version: 1,
        essential: true,
        analytics: Boolean(parsed.analytics),
        marketing: Boolean(parsed.marketing),
        updatedAt: parsed.updatedAt || ''
      };
    } catch (err) {
      return null;
    }
  }

  function saveConsent(prefs) {
    const record = {
      version: 1,
      essential: true,
      analytics: Boolean(prefs.analytics),
      marketing: Boolean(prefs.marketing),
      updatedAt: new Date().toISOString()
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
    } catch (err) {
      /* Si localStorage está restringido, mantenemos estado en memoria */
    }
    window.__MONAL_CONSENT_STATE = record;
    document.documentElement.dataset.cookieAnalytics = record.analytics ? 'granted' : 'denied';
    document.documentElement.dataset.cookieMarketing = record.marketing ? 'granted' : 'denied';
    try {
      window.dispatchEvent(new CustomEvent('monal:cookies-updated', { detail: record }));
    } catch (err) {
      /* Navegadores antiguos */
    }
    return record;
  }

  function hasConsent(category) {
    if (category === 'essential') return true;
    const state = window.__MONAL_CONSENT_STATE || readConsent();
    if (!state) return false;
    return Boolean(state[category]);
  }

  function buildUI() {
    if (document.getElementById('mc-cookie-banner')) return;

    const banner = document.createElement('aside');
    banner.id = 'mc-cookie-banner';
    banner.className = 'mc-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Aviso sobre uso de cookies');
    banner.hidden = true;
    banner.innerHTML =
      '<div class="mc-banner__inner">' +
        '<div class="mc-banner__copy">' +
          '<p class="mc-banner__title"><span class="mc-banner__dot" aria-hidden="true"></span>Tu privacidad y uso de cookies</p>' +
          '<p class="mc-banner__text">Utilizamos almacenamiento técnico esencial para el funcionamiento seguro del sitio y la continuidad de tus solicitudes, y cookies opcionales para medición y campañas. Consulta nuestro <a href="/privacidad/">Aviso de Privacidad</a>.</p>' +
        '</div>' +
        '<div class="mc-banner__actions">' +
          '<button type="button" class="mc-btn mc-btn--ghost" id="mc-btn-config">Configurar</button>' +
          '<button type="button" class="mc-btn mc-btn--secondary" id="mc-btn-essential">Solo esenciales</button>' +
          '<button type="button" class="mc-btn mc-btn--primary" id="mc-btn-accept">Aceptar todas</button>' +
        '</div>' +
      '</div>';

    const backdrop = document.createElement('div');
    backdrop.id = 'mc-cookie-modal-backdrop';
    backdrop.className = 'mc-modal-backdrop';
    backdrop.hidden = true;
    backdrop.innerHTML =
      '<div class="mc-modal" role="dialog" aria-modal="true" aria-labelledby="mc-modal-title">' +
        '<div class="mc-modal__head">' +
          '<h2 class="mc-modal__title" id="mc-modal-title">Preferencias de Cookies y Privacidad</h2>' +
          '<button type="button" class="mc-modal__close" id="mc-modal-close" aria-label="Cerrar preferencias">&times;</button>' +
        '</div>' +
        '<p class="mc-modal__intro">Conforme a la LFPDPPP vigente en México, puedes elegir qué categorías opcionales autorizas en <strong>monal.pro</strong>. Puedes cambiar tu decisión en cualquier momento desde el pie de página o consultar nuestro <a href="/privacidad/">Aviso de Privacidad Integral</a>.</p>' +
        '<div class="mc-cat">' +
          '<div class="mc-cat__top">' +
            '<span class="mc-cat__name">1. Técnicas y estrictamente esenciales</span>' +
            '<span class="mc-cat__badge">Siempre activas</span>' +
          '</div>' +
          '<p class="mc-cat__desc">Indispensables para servir el sitio de forma segura (Cloudflare), recordar tu elección de cookies y conservar parámetros básicos de navegación durante tu sesión actual.</p>' +
        '</div>' +
        '<div class="mc-cat">' +
          '<div class="mc-cat__top">' +
            '<label class="mc-cat__name" for="mc-chk-analytics">2. Analíticas y desempeño</label>' +
            '<label class="mc-switch" aria-label="Activar cookies analíticas">' +
              '<input type="checkbox" id="mc-chk-analytics" />' +
              '<span class="mc-switch__track"></span>' +
            '</label>' +
          '</div>' +
          '<p class="mc-cat__desc">Nos permiten conocer de forma estadística qué soluciones, verticales y demos interactivas visitan nuestros usuarios para mejorar su claridad y velocidad.</p>' +
        '</div>' +
        '<div class="mc-cat">' +
          '<div class="mc-cat__top">' +
            '<label class="mc-cat__name" for="mc-chk-marketing">3. Marketing y atribución de campañas</label>' +
            '<label class="mc-switch" aria-label="Activar cookies de marketing">' +
              '<input type="checkbox" id="mc-chk-marketing" />' +
              '<span class="mc-switch__track"></span>' +
            '</label>' +
          '</div>' +
          '<p class="mc-cat__desc">Utilizadas únicamente cuando conectamos campañas digitales (como Meta Ads) para medir conversiones hacia nuestros canales de diagnóstico por WhatsApp o formulario.</p>' +
        '</div>' +
        '<div class="mc-modal__foot">' +
          '<button type="button" class="mc-btn mc-btn--ghost" id="mc-modal-essential">Solo esenciales</button>' +
          '<button type="button" class="mc-btn mc-btn--secondary" id="mc-modal-save">Guardar selección</button>' +
          '<button type="button" class="mc-btn mc-btn--primary" id="mc-modal-accept">Aceptar todas</button>' +
        '</div>' +
      '</div>';

    document.body.appendChild(banner);
    document.body.appendChild(backdrop);

    const chkAnalytics = document.getElementById('mc-chk-analytics');
    const chkMarketing = document.getElementById('mc-chk-marketing');

    let lastFocused = null;

    function hideBanner() {
      banner.hidden = true;
    }

    function closeModal() {
      backdrop.hidden = true;
      if (lastFocused && typeof lastFocused.focus === 'function') {
        lastFocused.focus({ preventScroll: true });
      }
    }

    function openModal() {
      lastFocused = document.activeElement;
      const current = readConsent();
      chkAnalytics.checked = current ? current.analytics : false;
      chkMarketing.checked = current ? current.marketing : false;
      backdrop.hidden = false;
      const closeBtn = document.getElementById('mc-modal-close');
      if (closeBtn) closeBtn.focus({ preventScroll: true });
    }

    document.getElementById('mc-btn-accept').addEventListener('click', function () {
      saveConsent({ analytics: true, marketing: true });
      hideBanner();
    });

    document.getElementById('mc-btn-essential').addEventListener('click', function () {
      saveConsent({ analytics: false, marketing: false });
      hideBanner();
    });

    document.getElementById('mc-btn-config').addEventListener('click', function () {
      openModal();
    });

    document.getElementById('mc-modal-close').addEventListener('click', closeModal);

    backdrop.addEventListener('click', function (event) {
      if (event.target === backdrop) closeModal();
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !backdrop.hidden) {
        closeModal();
      }
    });

    document.getElementById('mc-modal-essential').addEventListener('click', function () {
      saveConsent({ analytics: false, marketing: false });
      closeModal();
      hideBanner();
    });

    document.getElementById('mc-modal-save').addEventListener('click', function () {
      saveConsent({
        analytics: chkAnalytics.checked,
        marketing: chkMarketing.checked
      });
      closeModal();
      hideBanner();
    });

    document.getElementById('mc-modal-accept').addEventListener('click', function () {
      saveConsent({ analytics: true, marketing: true });
      closeModal();
      hideBanner();
    });

    // Delegación global para cualquier enlace/botón "Preferencias de Cookies"
    document.addEventListener('click', function (event) {
      const trigger = event.target.closest('[data-cookie-open], a[href="#preferencias-cookies"]');
      if (!trigger) return;
      event.preventDefault();
      openModal();
    });

    const existing = readConsent();
    if (existing) {
      window.__MONAL_CONSENT_STATE = existing;
      document.documentElement.dataset.cookieAnalytics = existing.analytics ? 'granted' : 'denied';
      document.documentElement.dataset.cookieMarketing = existing.marketing ? 'granted' : 'denied';
      banner.hidden = true;
    } else {
      banner.hidden = false;
    }

    window.MONAL_COOKIES = {
      get: readConsent,
      hasConsent: hasConsent,
      openModal: openModal,
      save: saveConsent
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildUI);
  } else {
    buildUI();
  }
})();
