// ============================================================
// SEARCHABLE DROPDOWN SYSTEM - BACKUP (saved 2026-07-11)
// ============================================================
// Tính năng:
//   - Tự động chuyển đổi <select class="form-select"> có >= 5 options thành searchable input
//   - Lazy loading: nếu options được load sau (async), MutationObserver sẽ trigger khi đủ 5 options
//   - Chỉ show gợi ý khi user gõ text (không show sẵn)
//   - Tối đa 5 kết quả gợi ý, không có scrollbar
//   - Style: nền trắng đục (#ffffff), z-index cao, border rõ
//   - Keyboard navigation: ArrowUp/Down, Enter, Escape
//   - Sync select.value ngược lại input khi có thay đổi programmatic
//   - Intercept select.style.display để ẩn/hiện wrapper thay vì select
//
// Cách dùng:
//   initializeSearchableDropdowns(containerElement);
//   Gọi sau khi inject HTML form vào DOM.
//
// Cần có CSS (public/style.css):
//   .searchable-dropdown-container, .searchable-dropdown-input
//   .searchable-dropdown-arrow, .searchable-dropdown-list
//   .searchable-dropdown-item, .searchable-dropdown-no-results
//
// Cần có i18n keys trong locales/*.json:
//   "form.search_placeholder": "Type to search..."
//   "form.no_results": "No results found"
// ============================================================

window.initializeSearchableDropdowns = function(container = document) {
  const selects = container.querySelectorAll('select.form-select');
  selects.forEach(select => {
    if (select.dataset.searchableInitialized) return;

    const morphToSearchable = () => {
      if (select.dataset.searchableInitialized === 'true') return;
      select.dataset.searchableInitialized = 'true';

      // 1. Get wrapper's initial display
      const initialDisplay = select.style.display === 'none' ? 'none' : '';

      // 2. Create wrapper and replacement input elements
      const wrapper = document.createElement('div');
      wrapper.className = 'searchable-dropdown-container';
      wrapper.style.display = initialDisplay;

      select.parentNode.insertBefore(wrapper, select);
      wrapper.appendChild(select);

      const input = document.createElement('input');
      input.type = 'text';
      input.className = 'form-input searchable-dropdown-input';
      input.autocomplete = 'off';
      input.placeholder = select.options[0]?.textContent || t('form.search_placeholder', 'Type to search...');
      if (select.disabled) input.disabled = true;

      const arrow = document.createElement('span');
      arrow.className = 'material-symbols-rounded searchable-dropdown-arrow';
      arrow.textContent = 'arrow_drop_down';

      const list = document.createElement('div');
      list.className = 'searchable-dropdown-list';

      wrapper.appendChild(input);
      wrapper.appendChild(arrow);
      wrapper.appendChild(list);

      let highlightedIndex = -1;

      // Sync input text with currently selected option label
      const syncSearchInput = () => {
        const selectedOpt = select.options[select.selectedIndex];
        if (selectedOpt && selectedOpt.value !== '') {
          input.value = selectedOpt.textContent;
        } else {
          input.value = '';
        }
      };

      // Render dropdown suggestions (max 5 items, no scrolling)
      const renderSuggestions = (query = '') => {
        list.innerHTML = '';
        const optionsArray = Array.from(select.options);
        const filtered = optionsArray.filter(opt => {
          if (opt.value === '') return false;
          return opt.textContent.toLowerCase().includes(query.toLowerCase());
        }).slice(0, 5); // Suggest maximum of 5 rows

        if (filtered.length === 0) {
          list.innerHTML = `<div class="searchable-dropdown-no-results">${t('form.no_results', 'No results found')}</div>`;
          highlightedIndex = -1;
          return;
        }

        filtered.forEach((opt, index) => {
          const item = document.createElement('div');
          item.className = 'searchable-dropdown-item';
          item.textContent = opt.textContent;
          item.dataset.value = opt.value;
          if (opt.selected) item.classList.add('selected');

          item.addEventListener('click', () => {
            select.value = opt.value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
            syncSearchInput();
            list.style.display = 'none';
          });

          list.appendChild(item);
        });
        highlightedIndex = -1;
      };

      // Focus handles
      input.addEventListener('focus', () => {
        input.select(); // Highlight existing text for easy overwrite
      });

      // Input handles (only show suggestions when user typed text)
      input.addEventListener('input', () => {
        const val = input.value.trim();
        if (val === '') {
          list.style.display = 'none';
        } else {
          list.style.display = 'block';
          renderSuggestions(val);
        }
      });

      // Keyboard navigation (Arrow keys & Enter/Escape)
      input.addEventListener('keydown', (e) => {
        const items = list.querySelectorAll('.searchable-dropdown-item');
        if (list.style.display === 'none') {
          if (e.key === 'ArrowDown' && input.value.trim() !== '') {
            list.style.display = 'block';
            renderSuggestions(input.value);
            e.preventDefault();
          }
          return;
        }

        if (e.key === 'ArrowDown') {
          highlightedIndex = (highlightedIndex + 1) % items.length;
          updateHighlight(items);
          e.preventDefault();
        } else if (e.key === 'ArrowUp') {
          highlightedIndex = (highlightedIndex - 1 + items.length) % items.length;
          updateHighlight(items);
          e.preventDefault();
        } else if (e.key === 'Enter') {
          if (highlightedIndex >= 0 && highlightedIndex < items.length) {
            items[highlightedIndex].click();
          } else if (items.length > 0) {
            items[0].click();
          }
          e.preventDefault();
        } else if (e.key === 'Escape') {
          list.style.display = 'none';
          input.blur();
          e.preventDefault();
        }
      });

      const updateHighlight = (items) => {
        items.forEach((item, idx) => {
          if (idx === highlightedIndex) {
            item.classList.add('highlighted');
            item.scrollIntoView({ block: 'nearest' });
          } else {
            item.classList.remove('highlighted');
          }
        });
      };

      // Override standard focus call
      select.focus = () => {
        input.focus();
      };

      // Overriding select.style property display setters to sync with wrapper
      const originalSetProperty = select.style.setProperty;
      select.style.setProperty = function(prop, val, priority) {
        if (prop === 'display') {
          wrapper.style.setProperty('display', val, priority);
          return originalSetProperty.call(this, 'display', 'none', 'important');
        }
        return originalSetProperty.call(this, prop, val, priority);
      };

      Object.defineProperty(select.style, 'display', {
        get() {
          return wrapper.style.display;
        },
        set(val) {
          wrapper.style.display = val;
        },
        configurable: true
      });

      // Overriding select.value descriptor to detect programmatic updates
      const descriptor = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
      Object.defineProperty(select, 'value', {
        get() {
          return descriptor.get.call(this);
        },
        set(val) {
          descriptor.set.call(this, val);
          syncSearchInput();
        },
        configurable: true
      });

      // Observe dynamic modifications to options
      const observer = new MutationObserver(() => {
        syncSearchInput();
        if (list.style.display === 'block') {
          renderSuggestions(input.value);
        }
      });
      observer.observe(select, { childList: true, attributes: true, attributeFilter: ['disabled'] });

      // Hide the select itself (use originalSetProperty to bypass interceptor)
      originalSetProperty.call(select.style, 'display', 'none', 'important');

      // Sync initial state
      syncSearchInput();
    };

    // Check options count
    const optionsArray = Array.from(select.options);
    const validOptionsCount = optionsArray.filter(o => o.value !== '').length;

    if (validOptionsCount >= 5) {
      morphToSearchable();
    } else {
      // Lazy observe: if options count reaches 5+, morph it immediately!
      const lazyObserver = new MutationObserver(() => {
        if (select.dataset.searchableInitialized === 'true') {
          lazyObserver.disconnect();
          return;
        }
        const currentOptionsCount = Array.from(select.options).filter(o => o.value !== '').length;
        if (currentOptionsCount >= 5) {
          morphToSearchable();
          lazyObserver.disconnect();
        }
      });
      lazyObserver.observe(select, { childList: true });
    }
  });
};

// Global click outside listener to close suggestion lists
// NOTE: Attach this listener once in the main app.js, not here.
// document.addEventListener('click', (e) => {
//   document.querySelectorAll('.searchable-dropdown-container').forEach(container => {
//     if (!container.contains(e.target)) {
//       const list = container.querySelector('.searchable-dropdown-list');
//       if (list) list.style.display = 'none';
//     }
//   });
// });
