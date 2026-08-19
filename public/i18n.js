// ============================================================
// CRC APP - Internationalization (i18n) Engine
// ============================================================

const SUPPORTED_LANGS = {
  en: { label: 'English', flag: '🇬🇧' },
  vi: { label: 'Tiếng Việt', flag: '🇻🇳' },
  km: { label: 'ភាសាខ្មែរ', flag: '🇰🇭' },
  my: { label: 'မြန်မာ', flag: '🇲🇲' },
  zh: { label: '中文', flag: '🇨🇳' },
};

let currentLang = localStorage.getItem('crc_lang') || 'en';
let _translations = {};

// Load locale JSON file
async function loadLocale(lang) {
  try {
    const res = await fetch(`/locales/${lang}.json?v=` + new Date().getTime());
    if (!res.ok) throw new Error(`Locale ${lang} not found`);
    _translations = await res.json();
    currentLang = lang;
    localStorage.setItem('crc_lang', lang);
  } catch (e) {
    console.warn(`[i18n] Failed to load locale "${lang}", falling back to en`, e);
    if (lang !== 'en') {
      await loadLocale('en');
    }
  }
}

/**
 * Translate a key. Falls back to the provided fallback string or the key itself.
 * Usage: t('btn.save')  →  "Lưu" (vi) or "Save" (en)
 *        t('field.full_name', 'Full Name')  →  uses 'Full Name' if key not found
 */
function t(key, fallback) {
  if (!key || key === 'col.undefined' || key === 'col.null' || key === 'col.') return fallback || '';
  let result = key;
  if (key in _translations) {
    result = _translations[key];
  } else if (fallback !== undefined) {
    result = fallback;
  } else {
    console.debug(`[i18n] Missing translation key: "${key}"`);
    return key;
  }
  
  // Dynamic replacement for Base Currency / VN / VND in labels
  if (typeof result === 'string' && key !== 'col.base_currency') {
    const hasBaseCurrency = result.includes('Base Currency') || result.includes('base currency');
    const hasBalanceInVN = result.includes('BALANCE IN VN') || result.includes('BASE IN VN');
    const hasInVnd = /in\s+VND/i.test(result) || /_in_vnd/i.test(result);
    if (hasBaseCurrency || hasBalanceInVN || hasInVnd) {
      const activeCurrency = (typeof window !== 'undefined' && typeof window.getActiveBaseCurrency === 'function') ? window.getActiveBaseCurrency() : 'VND';
      result = result.replace(/Base Currency/g, activeCurrency)
                    .replace(/base currency/g, activeCurrency.toLowerCase())
                    .replace(/BALANCE IN VN/g, 'BALANCE IN ' + activeCurrency)
                    .replace(/BASE IN VN/g, 'BALANCE IN ' + activeCurrency)
                    .replace(/in\s+VND/ig, (m) => {
                      if (m.startsWith('IN ') || m.startsWith('IN\t')) return 'IN ' + activeCurrency.toUpperCase();
                      if (m.startsWith('In ') || m.startsWith('In\t')) return 'In ' + activeCurrency;
                      return 'in ' + activeCurrency;
                    })
                    .replace(/_in_vnd/ig, '_in_' + activeCurrency.toLowerCase());
    }
  }
  return result;
}

/**
 * Translate a data value for display only.
 * DB values remain English; this translates for UI display.
 * Usage: t_val('Active')  →  "Đang hoạt động" (vi)
 *        t_val('Male')    →  "Nam" (vi)
 */
function t_val(value) {
  if (!value) return '';
  const key = 'val.' + String(value).toLowerCase().replace(/\s+/g, '_');
  return _translations[key] || value;
}

/**
 * Update all elements with data-i18n and data-i18n-placeholder attributes.
 */
function updateStaticTexts() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    const translated = t(key);
    if (translated !== key) {
      el.textContent = translated;
    }
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    const translated = t(key);
    if (translated !== key) {
      el.placeholder = translated;
    }
  });
  document.querySelectorAll('[data-i18n-html]').forEach(el => {
    const key = el.getAttribute('data-i18n-html');
    const translated = t(key);
    if (translated !== key) {
      el.innerHTML = translated;
    }
  });
}

/**
 * Build the language selector dropdown HTML.
 * @param {string} currentVal - Currently selected language code
 * @param {string} [selectId] - HTML id for the select element
 * @param {string} [extraStyle] - Extra inline CSS
 */
function buildLangSelectorHTML(selectId = 'lang-selector', extraStyle = '') {
  let html = `<div class="lang-selector-container" style="position: relative; display: flex; align-items: center; width: 100%;">`;
  html += `<span class="material-symbols-rounded" style="position: absolute; left: 12px; font-size: 18px; color: rgba(255,255,255,0.6); pointer-events: none;">language</span>`;
  html += `<select id="${selectId}" onchange="switchLanguage(this.value)" style="
    padding: 8px 30px 8px 36px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.15);
    background: rgba(0,0,0,0.2); color: #f8fafc; font-size: 13px; cursor: pointer;
    font-family: inherit; width: 100%; -webkit-appearance: none; -moz-appearance: none; appearance: none;
    background-image: url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.6)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>');
    background-repeat: no-repeat; background-position: right 10px center; background-size: 14px;
    ${extraStyle}">`;
  for (const [code, meta] of Object.entries(SUPPORTED_LANGS)) {
    const selected = code === currentLang ? 'selected' : '';
    const label = code === 'en' ? 'English (GB)' : meta.label;
    html += `<option value="${code}" style="background: #0f172a; color: #f8fafc;" ${selected}>${meta.flag} ${label}</option>`;
  }
  html += '</select></div>';
  return html;
}

/**
 * Switch language, reload translations, and re-render current view.
 */
async function switchLanguage(lang) {
  if (!SUPPORTED_LANGS[lang]) return;
  await loadLocale(lang);
  updateStaticTexts();
  // Sync all language selectors on the page
  document.querySelectorAll('select[id$="lang-selector"], #lang-selector, #sidebar-lang-selector').forEach(sel => {
    if (sel.value !== lang) sel.value = lang;
  });
  // Re-render current module view
  if (typeof currentModule !== 'undefined' && currentModule) {
    if (currentModule === 'setup' && typeof loadSetupView === 'function') {
      await loadSetupView();
    } else if (typeof loadModule === 'function') {
      if (typeof currentView !== 'undefined' && currentView === 'detail' && typeof currentRecord !== 'undefined' && currentRecord) {
        const mod = MODULES[currentModule];
        const pkVal = currentRecord[mod.pk];
        if (typeof openDetailInternal === 'function') {
          // force=true, silent=false, skipFetch=true
          await openDetailInternal(currentModule, pkVal, true, false, true);
        }
      } else {
        // skipFetch=true
        await loadModule(currentModule, true);
      }
    }
  }
}
