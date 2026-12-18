/* ==========================================================================
   MONAL. — Lógica compartida por todo el sitio
   Sitio 100% estático. Sin build, sin dependencias.
   ========================================================================== */

'use strict';

/* --------------------------------------------------------------------------
   1. CONFIGURACIÓN GLOBAL  ·  EDITA SOLO ESTAS LÍNEAS
   -------------------------------------------------------------------------- */

const CONFIG = {
  // ⚠️  Número de WhatsApp en formato internacional, SOLO DÍGITOS (52 = México).
  WHATSAPP_NUMBER: '527225022524',

  // ⚠️  URL final del webhook activo de n8n que recibe los prospectos.
  N8N_WEBHOOK_URL: 'https://n8n.monal.pro/webhook/contacto-monal',

  // Datos de contacto visibles.
  BUSINESS_EMAIL: 'contacto@monal.pro',
  WHATSAPP_DISPLAY: '+52 722 502 2524',

  // Tiempo máximo de espera del webhook antes de ofrecer el respaldo por WhatsApp.
  REQUEST_TIMEOUT_MS: 15000
};

/* --------------------------------------------------------------------------
   2. Utilidades y Analítica Condicionada a Consentimiento de Cookies
   -------------------------------------------------------------------------- */

const WA_DEFAULT_TEXT =
  'Hola MONAL, vengo de su sitio web y me gustaría recibir información sobre sus soluciones.';

function pageWhatsAppText() {
  const body = document.body;
  return (body && body.dataset.waContext) || WA_DEFAULT_TEXT;
}

function buildWhatsAppLink(text) {
  const digits = String(CONFIG.WHATSAPP_NUMBER).replace(/\D/g, '');
  return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text || WA_DEFAULT_TEXT);
}

function hasCookiePermission(category) {
  if (window.MONAL_COOKIES && typeof window.MONAL_COOKIES.hasConsent === 'function') {
    return window.MONAL_COOKIES.hasConsent(category);
  }
  return false;
}

function track(eventName, detail) {
  // Punto único de instrumentación respetando la elección LFPDPPP de cookies.
  if (typeof window.gtag === 'function' && hasCookiePermission('analytics')) {
    window.gtag('event', eventName, detail || {});
  }
  if (typeof window.fbq === 'function' && hasCookiePermission('marketing')) {
    window.fbq('trackCustom', eventName, detail || {});
  }
}

/* --------------------------------------------------------------------------
   3. WhatsApp contextual (CTAs + botón flotante)
   -------------------------------------------------------------------------- */

function initWhatsAppLinks() {
  const defaultText = pageWhatsAppText();

  document.querySelectorAll('[data-wa]').forEach((el) => {
    const text = el.dataset.waText || defaultText;
    el.setAttribute('href', buildWhatsAppLink(text));
    el.setAttribute('target', '_blank');
    el.setAttribute('rel', 'noopener noreferrer');
    el.addEventListener('click', () => track('click_whatsapp', { page: document.body.dataset.origen || '' }));
  });

  const floatBtn = document.querySelector('.wa-float');
  if (floatBtn) {
    floatBtn.setAttribute('href', buildWhatsAppLink(defaultText));
    floatBtn.setAttribute('target', '_blank');
    floatBtn.setAttribute('rel', 'noopener noreferrer');
  }
}

/* --------------------------------------------------------------------------
   4. Menú móvil + desplegable de giros
   -------------------------------------------------------------------------- */

function initNavigation() {
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.nav-toggle');
  const mobileNav = document.getElementById('mobile-nav');
  const dropdown = document.querySelector('.nav-item.has-menu');
  const dropdownBtn = dropdown ? dropdown.querySelector('.nav-dropdown-toggle') : null;

  const closeMobile = () => {
    if (!toggle || !mobileNav) return;
    toggle.setAttribute('aria-expanded', 'false');
    mobileNav.classList.remove('is-open');
    document.body.classList.remove('is-locked');
  };

  if (toggle && mobileNav) {
    toggle.addEventListener('click', () => {
      const isOpen = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!isOpen));
      mobileNav.classList.toggle('is-open', !isOpen);
      document.body.classList.toggle('is-locked', !isOpen);
      if (!isOpen) {
        const firstLink = mobileNav.querySelector('a');
        if (firstLink) firstLink.focus({ preventScroll: true });
      }
    });

    mobileNav.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', closeMobile);
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth >= 900) closeMobile();
    });
  }

  if (dropdown && dropdownBtn) {
    const closeDropdown = () => {
      dropdown.classList.remove('is-open');
      dropdownBtn.setAttribute('aria-expanded', 'false');
    };

    dropdownBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      const isOpen = dropdown.classList.toggle('is-open');
      dropdownBtn.setAttribute('aria-expanded', String(isOpen));
    });

    document.addEventListener('click', (event) => {
      if (!dropdown.contains(event.target)) closeDropdown();
    });

    dropdown.addEventListener('focusout', (event) => {
      if (!dropdown.contains(event.relatedTarget)) closeDropdown();
    });
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    closeMobile();
    if (dropdown && dropdownBtn) {
      dropdown.classList.remove('is-open');
      dropdownBtn.setAttribute('aria-expanded', 'false');
    }
  });

  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }
}

/* --------------------------------------------------------------------------
   5. Captura de UTM / parámetros de QR
   -------------------------------------------------------------------------- */

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const UTM_STORAGE_KEY = 'monal_utm';

function getStoredUTM() {
  try {
    return JSON.parse(sessionStorage.getItem(UTM_STORAGE_KEY) || '{}');
  } catch (error) {
    return {};
  }
}

function initUTMCapture() {
  const params = new URLSearchParams(window.location.search);
  const stored = getStoredUTM();
  const utm = {};

  UTM_KEYS.forEach((key) => {
    const fromUrl = params.get(key);
    if (fromUrl) {
      utm[key] = fromUrl;
    } else if (stored[key]) {
      utm[key] = stored[key];
    }
  });

  // También conservamos un posible identificador de tarjeta / vendedor.
  const ref = params.get('ref') || stored.ref;
  if (ref) utm.ref = ref;

  if (Object.keys(utm).length) {
    try {
      sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(utm));
    } catch (error) {
      /* sessionStorage puede estar bloqueado; el envío sigue funcionando. */
    }
  }

  UTM_KEYS.concat('ref').forEach((key) => {
    document.querySelectorAll('input[name="' + key + '"]').forEach((input) => {
      input.value = utm[key] || '';
    });
  });

  return utm;
}

/* --------------------------------------------------------------------------
   6. Formulario → webhook n8n con consentimiento LFPDPPP y respaldo WhatsApp
   -------------------------------------------------------------------------- */

function initLeadForm() {
  const form = document.getElementById('lead-form');
  if (!form) return;

  const feedback = document.getElementById('form-feedback');
  const fallback = document.getElementById('form-fallback');
  const fallbackLink = document.getElementById('form-fallback-wa');
  const submitBtn = document.getElementById('form-submit');
  const submitLabel = submitBtn ? submitBtn.querySelector('.btn__label') : null;
  const defaultLabel = submitLabel ? submitLabel.textContent : 'Enviar solicitud';
  const consentCheckbox = form.querySelector('input[name="acepto_privacidad"]');

  const setLoading = (loading) => {
    if (!submitBtn) return;
    submitBtn.classList.toggle('is-loading', loading);
    submitBtn.disabled = loading;
    if (submitLabel) submitLabel.textContent = loading ? 'Enviando…' : defaultLabel;
  };

  const showFeedback = (type, html) => {
    if (!feedback) return;
    feedback.className = 'form-feedback is-' + type;
    feedback.innerHTML = html;
    feedback.hidden = false;
  };

  const hideFallback = () => {
    if (fallback) fallback.hidden = true;
  };

  const collectPayload = () => {
    const data = new FormData(form);
    const payload = {
      origen: form.dataset.origen || document.body.dataset.origen || 'matriz-home',
      nombre: (data.get('nombre') || '').toString().trim(),
      negocio: (data.get('negocio') || '').toString().trim(),
      whatsapp: (data.get('whatsapp') || '').toString().trim(),
      email: (data.get('email') || '').toString().trim(),
      servicio: (data.get('servicio') || '').toString().trim(),
      mensaje: (data.get('mensaje') || '').toString().trim(),
      consentimiento_privacidad: Boolean(data.get('acepto_privacidad')),
      aviso_privacidad_url: 'https://monal.pro/privacidad/',
      utm_source: (data.get('utm_source') || '').toString(),
      utm_medium: (data.get('utm_medium') || '').toString(),
      utm_campaign: (data.get('utm_campaign') || '').toString(),
      utm_content: (data.get('utm_content') || '').toString(),
      utm_term: (data.get('utm_term') || '').toString(),
      ref: (data.get('ref') || '').toString(),
      url_actual: window.location.href,
      fecha_iso: new Date().toISOString(),
      user_agent: navigator.userAgent
    };
    return payload;
  };

  const buildFallbackMessage = (payload) => {
    const lines = [
      'Hola MONAL, quiero solicitar un diagnóstico.',
      '',
      'Nombre: ' + payload.nombre,
      'Negocio: ' + (payload.negocio || 'No especificado'),
      'WhatsApp: ' + payload.whatsapp,
      'Correo: ' + (payload.email || 'No especificado'),
      'Interés: ' + payload.servicio,
      'Mensaje: ' + (payload.mensaje || 'Sin mensaje adicional'),
      'Origen: ' + payload.origen
    ];
    return lines.join('\n');
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (consentCheckbox && !consentCheckbox.checked) {
      showFeedback(
        'error',
        'Para enviar tu solicitud, confirma la casilla de aceptación del Aviso de Privacidad.'
      );
      consentCheckbox.focus();
      return;
    }

    const payload = collectPayload();
    hideFallback();
    if (feedback) feedback.hidden = true;
    setLoading(true);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CONFIG.REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(CONFIG.N8N_WEBHOOK_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      if (!response.ok) throw new Error('Webhook respondió ' + response.status);

      showFeedback(
        'success',
        '¡Listo, ' + escapeHTML(payload.nombre.split(' ')[0]) + '! Recibimos tu solicitud. ' +
          'Un especialista de MONAL te contactará por WhatsApp en horario hábil.'
      );
      track('lead_form_success', { origen: payload.origen, servicio: payload.servicio });
      form.reset();

      // Conservamos las UTM tras el reset para envíos posteriores.
      const utm = getStoredUTM();
      UTM_KEYS.concat('ref').forEach((key) => {
        const input = form.querySelector('input[name="' + key + '"]');
        if (input) input.value = utm[key] || '';
      });

      // Restauramos la selección de servicio para que el formulario siga útil.
      const servicio = form.querySelector('select[name="servicio"]');
      if (servicio && servicio.dataset.defaultValue) servicio.value = servicio.dataset.defaultValue;
    } catch (error) {
      showFeedback(
        'error',
        'No pudimos enviar la solicitud en este momento. No pierdas tus datos: ' +
          'envíalos directo por WhatsApp con el botón de abajo.'
      );
      if (fallback && fallbackLink) {
        fallbackLink.setAttribute('href', buildWhatsAppLink(buildFallbackMessage(payload)));
        fallbackLink.setAttribute('target', '_blank');
        fallbackLink.setAttribute('rel', 'noopener noreferrer');
        fallback.hidden = false;
      }
      track('lead_form_error', { origen: payload.origen, motivo: String(error && error.message) });
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  });

  // Botón de WhatsApp del respaldo: registra el evento al salir.
  if (fallbackLink) {
    fallbackLink.addEventListener('click', () => {
      track('lead_form_whatsapp_fallback', { origen: form.dataset.origen || '' });
    });
  }
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/* --------------------------------------------------------------------------
   7. Preselección de paquetes / servicios desde tarjetas
   -------------------------------------------------------------------------- */

function initServicePickers() {
  const form = document.getElementById('lead-form');
  if (!form) return;
  const select = form.querySelector('select[name="servicio"]');

  document.querySelectorAll('[data-pick]').forEach((button) => {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const value = button.dataset.pick;
      if (select) {
        const exists = Array.from(select.options).some((option) => option.value === value);
        if (!exists) {
          const option = document.createElement('option');
          option.value = value;
          option.textContent = value;
          select.appendChild(option);
        }
        select.value = value;
      }
      const target = document.getElementById('contacto');
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const firstField = form.querySelector('input[name="nombre"]');
      if (firstField) setTimeout(() => firstField.focus({ preventScroll: true }), 450);
    });
  });
}

/* --------------------------------------------------------------------------
   8. Filtro interactivo del Catálogo Centralizado de Demos (/demos/)
   -------------------------------------------------------------------------- */

function initCatalogFilter() {
  const buttons = document.querySelectorAll('[data-demo-filter]');
  const cards = document.querySelectorAll('[data-demo-cat]');
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.demoFilter || 'all';
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-pressed', String(active));
      });
      cards.forEach((card) => {
        const cats = (card.dataset.demoCat || '').split(/\s+/);
        const match = cat === 'all' || cats.includes(cat);
        card.hidden = !match;
      });
    });
  });
}

/* --------------------------------------------------------------------------
   9. Acordeón FAQ (un panel abierto a la vez)
   -------------------------------------------------------------------------- */

function initFAQ() {
  const items = document.querySelectorAll('.faq details');
  items.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      items.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });
}

/* --------------------------------------------------------------------------
   10. Animaciones sutiles al hacer scroll
   -------------------------------------------------------------------------- */

function initReveal() {
  const elements = document.querySelectorAll('[data-reveal]');
  if (!elements.length) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceMotion || !('IntersectionObserver' in window)) {
    elements.forEach((el) => el.classList.remove('reveal-pending'));
    return;
  }

  const viewport = window.innerHeight || document.documentElement.clientHeight;
  const pending = [];

  elements.forEach((el) => {
    const rect = el.getBoundingClientRect();
    // Solo ocultamos lo que está claramente debajo del pliegue.
    if (rect.top > viewport * 0.92) {
      el.classList.add('reveal-pending');
      pending.push(el);
    } else {
      el.classList.add('is-visible');
    }
  });

  const reveal = (el) => {
    el.classList.remove('reveal-pending');
    el.classList.add('is-visible');
  };

  if (pending.length) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            reveal(entry.target);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -30px 0px' }
    );

    pending.forEach((el) => observer.observe(el));

    // Red de seguridad: nada debe quedar invisible, pase lo que pase.
    window.setTimeout(() => pending.forEach(reveal), 2400);
    window.addEventListener(
      'scroll',
      () => pending.forEach((el) => {
        if (el.getBoundingClientRect().top < window.innerHeight) reveal(el);
      }),
      { passive: true, once: true }
    );
  }
}

/* --------------------------------------------------------------------------
   10b. Asistente Interactivo Guiado ("¿Cómo te ayudamos hoy?")
   -------------------------------------------------------------------------- */

const WIZARD_RESULTS = {
  micro: {
    eyebrow: 'Recomendación: Monal Go (Línea Rápida)',
    title: 'Soluciones ágiles y accesibles para tu micronegocio',
    price: 'Desde $1,800 MXN setup + $350/mes',
    isGo: true,
    items: [
      'Menú Digital QR, página web de plantilla o tarjeta digital lista en 48–72 horas',
      'Bot sencillo de WhatsApp para responder dudas frecuentes y tomar pedidos',
      'Dominio propio, certificado SSL y soporte local por WhatsApp incluidos',
      'Sin comisiones por venta ni contratos complicados'
    ],
    detailUrl: '/go/',
    detailLabel: 'Ver paquetes Monal Go',
    demoUrl: '/demos/',
    demoLabel: 'Ver demos en vivo',
    waText: 'Hola MONAL, usé el asistente web: tengo un micronegocio y busco una solución rápida de Monal Go (Menú QR, web rápida, tarjeta digital o bot sencillo).'
  },
  comercios: {
    eyebrow: 'Recomendación MONAL. · Comercios y Tiendas',
    title: 'Punto de venta, inventario y pedidos por WhatsApp',
    price: 'Desde $3,500 MXN setup + $750/mes',
    isGo: false,
    items: [
      'Punto de venta con control de caja, tickets y corte diario sin errores',
      'Inventario en tiempo real con alertas de productos por agotarse',
      'Catálogo en línea y pedidos directos a tu WhatsApp sin comisiones',
      'Opción de facturación CFDI y acompañamiento contable con nuestro despacho aliado'
    ],
    detailUrl: '/comercios/',
    detailLabel: 'Ver detalles completos',
    demoUrl: '/demos/ferreteria/',
    demoLabel: 'Ver demo en vivo',
    waText: 'Hola MONAL, usé el asistente web: quiero ordenar y automatizar mi tienda o comercio (punto de venta, inventario y WhatsApp).'
  },
  restaurantes: {
    eyebrow: 'Recomendación MONAL. · Restaurantes y Cafeterías',
    title: 'Menú QR, comandas y pedidos directos sin pagar 30% a apps',
    price: 'Desde $1,800 (Menú QR) · $3,500 + $750/mes (POS)',
    isGo: false,
    items: [
      'Menú digital QR editable al instante desde tu celular',
      'Pedidos para llevar o domicilio directo por WhatsApp sin comisiones',
      'Control de mesas, comandas en cocina y corte de caja diario',
      'Autofacturación para clientes y respaldo contable opcional'
    ],
    detailUrl: '/restaurantes/',
    detailLabel: 'Ver detalles completos',
    demoUrl: 'https://cafeteria.monal.pro/?utm_source=monal&utm_medium=wizard',
    demoLabel: 'Ver demo en vivo',
    waText: 'Hola MONAL, usé el asistente web: quiero ordenar mi restaurante o cafetería (menú QR, comandas y pedidos por WhatsApp).'
  },
  turismo: {
    eyebrow: 'Recomendación MONAL. · Hoteles, Cabañas y Turismo',
    title: 'Reservas directas sin comisión + Concierge IA 24/7',
    price: 'Desde $6,500 MXN setup + $1,500/mes',
    isGo: false,
    items: [
      'Motor de reservas directas en tu propia web sin pagar comisiones a plataformas',
      'Concierge IA por WhatsApp 24/7 que cotiza fechas y responde dudas en segundos',
      'Firma digital de reglamentos y check-in anticipado desde el celular',
      'Bóveda privada para comprobantes, reservas y control financiero'
    ],
    detailUrl: '/turismo/',
    detailLabel: 'Ver detalles completos',
    demoUrl: '/demos/cabanas/',
    demoLabel: 'Ver demo en vivo',
    waText: 'Hola MONAL, usé el asistente web: tengo un hotel o cabañas y me interesa reservas directas sin comisión y Concierge IA 24/7.'
  },
  pymes: {
    eyebrow: 'Recomendación MONAL. · Consultorios, Despachos y PyMEs',
    title: 'Bóveda digital privada, firma electrónica y gestión ordenada',
    price: 'Desde $2,500 MXN setup + $600/mes',
    isGo: false,
    items: [
      'Agenda de citas con recordatorios automáticos por WhatsApp',
      'Bóveda digital privada (Nextcloud) para expedientes y archivos bajo llave',
      'Firma digital sin papel (ágil o con validez legal NOM-151)',
      'Alianza contable, fiscal y de nóminas para llevar el SAT al día'
    ],
    detailUrl: '/pymes/',
    detailLabel: 'Ver detalles completos',
    demoUrl: '/demos/consultorio-medico/',
    demoLabel: 'Ver demo en vivo',
    waText: 'Hola MONAL, usé el asistente web: tengo un consultorio, despacho o PyME y me interesa bóveda digital, citas, firma o contabilidad.'
  },
  empresa: {
    eyebrow: 'Recomendación MONAL. · Consultoría TI Senior',
    title: 'Arquitectura, Cloud/FinOps, desarrollo a medida e IA privada',
    price: 'Cotización a la medida',
    isGo: false,
    items: [
      'Arquitectura cloud, optimización FinOps y migraciones sin interrupción',
      'Desarrollo a la medida en Java, microservicios, integraciones y APIs',
      'Gestión de proyectos TI (PM/Scrum) y gobierno de entregas críticas',
      'Implementación de IA privada y automatización de procesos internos'
    ],
    detailUrl: '/empresas/',
    detailLabel: 'Ver detalles completos',
    demoUrl: '',
    demoLabel: '',
    waText: 'Hola MONAL, usé el asistente web: soy mediana empresa y busco Consultoría TI senior o desarrollo a la medida (Cloud, FinOps, Java/Microservicios, IA privada).'
  }
};

function initGuidedWizard() {
  const root = document.getElementById('guided-wizard');
  if (!root) return;

  const step1 = document.getElementById('wizard-step-1');
  const step2 = document.getElementById('wizard-step-2');
  const resultBox = document.getElementById('wizard-result');
  const pill = document.getElementById('wizard-step-pill');
  const backBtn = document.getElementById('wizard-back');

  const resEyebrow = document.getElementById('wizard-res-eyebrow');
  const resTitle = document.getElementById('wizard-res-title');
  const resPrice = document.getElementById('wizard-res-price');
  const resList = document.getElementById('wizard-res-list');
  const resDetail = document.getElementById('wizard-res-detail');
  const resDemo = document.getElementById('wizard-res-demo');
  const resWa = document.getElementById('wizard-res-wa');

  let currentView = 'step1';
  let cameFromStep2 = false;

  const showStep1 = () => {
    currentView = 'step1';
    cameFromStep2 = false;
    step1.hidden = false;
    step2.hidden = true;
    resultBox.hidden = true;
    if (pill) pill.textContent = 'Paso 1 de 2 · Elige tu situación';
    if (backBtn) backBtn.hidden = true;
  };

  const showStep2 = () => {
    currentView = 'step2';
    step1.hidden = true;
    step2.hidden = false;
    resultBox.hidden = true;
    if (pill) pill.textContent = 'Paso 2 de 2 · Elige tu giro';
    if (backBtn) {
      backBtn.hidden = false;
      backBtn.textContent = '← Volver al paso 1';
    }
  };

  const showResult = (key, fromStep2) => {
    const data = WIZARD_RESULTS[key];
    if (!data) return;
    currentView = 'result';
    cameFromStep2 = Boolean(fromStep2);

    step1.hidden = true;
    step2.hidden = true;
    resultBox.hidden = false;
    resultBox.classList.toggle('is-go', Boolean(data.isGo));

    if (pill) pill.textContent = 'Tu recomendación personalizada';
    if (backBtn) {
      backBtn.hidden = false;
      backBtn.textContent = fromStep2 ? '← Cambiar de giro' : '← Cambiar selección';
    }

    if (resEyebrow) resEyebrow.textContent = data.eyebrow;
    if (resTitle) resTitle.textContent = data.title;
    if (resPrice) resPrice.textContent = data.price;
    if (resList) {
      resList.innerHTML = data.items
        .map(
          (item) =>
            '<li><svg class="icon" aria-hidden="true"><use href="#i-check"></use></svg><span>' +
            escapeHTML(item) +
            '</span></li>'
        )
        .join('');
    }
    if (resDetail) {
      resDetail.setAttribute('href', data.detailUrl);
      resDetail.textContent = data.detailLabel;
    }
    if (resDemo) {
      if (data.demoUrl) {
        resDemo.hidden = false;
        resDemo.setAttribute('href', data.demoUrl);
        resDemo.textContent = data.demoLabel;
      } else {
        resDemo.hidden = true;
      }
    }
    if (resWa) {
      resWa.setAttribute('href', buildWhatsAppLink(data.waText));
      resWa.setAttribute('target', '_blank');
      resWa.setAttribute('rel', 'noopener noreferrer');
    }

    track('wizard_recommendation', { selection: key });
  };

  root.querySelectorAll('[data-wizard-profile]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const profile = btn.dataset.wizardProfile;
      if (profile === 'negocio') {
        showStep2();
      } else {
        showResult(profile, false);
      }
    });
  });

  root.querySelectorAll('[data-wizard-giro]').forEach((btn) => {
    btn.addEventListener('click', () => {
      showResult(btn.dataset.wizardGiro, true);
    });
  });

  if (backBtn) {
    backBtn.addEventListener('click', () => {
      if (currentView === 'result' && cameFromStep2) {
        showStep2();
      } else {
        showStep1();
      }
    });
  }
}

/* --------------------------------------------------------------------------
   11. Arranque
   -------------------------------------------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
  initWhatsAppLinks();
  initNavigation();
  initUTMCapture();
  initLeadForm();
  initServicePickers();
  initCatalogFilter();
  initFAQ();
  initGuidedWizard();
  initReveal();
  if ('serviceWorker' in navigator) {
    const swUrl = '/sw.js';
    window.addEventListener('load', () => {
      navigator.serviceWorker.register(swUrl).catch(() => {});
    });
  }
});
