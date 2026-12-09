/**
 * Unified Custom Dropdown Menu replacing native OS <select> popups.
 * - Preserves all existing <select id="..."> DOM nodes, change events, and programmatic .value writes.
 * - Supports focused mouse-wheel option cycling, keyboard navigation, and automatic upward flip.
 */

const CHEVRON_SVG = `<svg class="cselect-arrow" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 4.25L6 7.75L9.5 4.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CHECK_SVG = `<svg class="cselect-check" width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2.5 6.2L4.9 8.6L9.6 3.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const nativeIndexDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');

export function initCustomSelects(root = document) {
  let openInstance = null;
  const instances = new Map();

  const menuEl = document.createElement('div');
  menuEl.className = 'cselect-menu hidden';
  menuEl.setAttribute('role', 'listbox');
  document.body.appendChild(menuEl);

  function closeMenu() {
    if (!openInstance) return;
    openInstance.trigger.classList.remove('open');
    openInstance.trigger.setAttribute('aria-expanded', 'false');
    menuEl.classList.add('hidden');
    openInstance = null;
  }

  function positionMenu(trigger) {
    const rect = trigger.getBoundingClientRect();
    const gap = 5;
    const width = Math.max(rect.width, 136);
    menuEl.style.width = `${width}px`;
    menuEl.style.left = `${Math.min(window.innerWidth - width - 8, Math.max(8, rect.left))}px`;

    const menuH = Math.min(256, menuEl.scrollHeight || 220);
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    if (spaceBelow < menuH && spaceAbove > spaceBelow) {
      menuEl.style.top = `${Math.max(8, rect.top - Math.min(menuH, spaceAbove) - gap)}px`;
      menuEl.style.maxHeight = `${Math.min(256, spaceAbove)}px`;
    } else {
      menuEl.style.top = `${rect.bottom + gap}px`;
      menuEl.style.maxHeight = `${Math.min(256, Math.max(120, spaceBelow))}px`;
    }
  }

  function enhanceSelect(sel) {
    if (sel.dataset.cselectReady === '1' || sel.dataset.orbBacked === '1') return;
    sel.dataset.cselectReady = '1';

    const wrap = document.createElement('div');
    wrap.className = 'cselect';
    sel.parentNode.insertBefore(wrap, sel);
    sel.classList.add('cselect-native');
    sel.tabIndex = -1;
    wrap.appendChild(sel);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'cselect-trigger';
    trigger.setAttribute('role', 'combobox');
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    if (sel.id) trigger.dataset.for = sel.id;
    trigger.innerHTML = `<span class="cselect-label"></span>${CHEVRON_SVG}`;
    wrap.appendChild(trigger);

    const labelEl = trigger.querySelector('.cselect-label');

    function syncTriggerLabel() {
      const opt = sel.selectedOptions[0] || sel.options[sel.selectedIndex] || sel.options[0];
      labelEl.textContent = opt ? opt.textContent : '';
      labelEl.style.fontFamily = opt?.dataset?.font || '';
    }

    // Intercept programmatic .value and .selectedIndex mutations so presets/resets stay 100% synced
    Object.defineProperty(sel, 'value', {
      configurable: true,
      get() {
        return nativeValueDesc.get.call(this);
      },
      set(val) {
        nativeValueDesc.set.call(this, val);
        syncTriggerLabel();
        if (openInstance?.sel === sel) renderMenuOptions(instance);
      }
    });

    Object.defineProperty(sel, 'selectedIndex', {
      configurable: true,
      get() {
        return nativeIndexDesc.get.call(this);
      },
      set(idx) {
        nativeIndexDesc.set.call(this, idx);
        syncTriggerLabel();
        if (openInstance?.sel === sel) renderMenuOptions(instance);
      }
    });

    sel.addEventListener('change', syncTriggerLabel);

    const instance = { sel, trigger, syncTriggerLabel };
    instances.set(sel, instance);

    function cycleEnabled(dir) {
      const enabled = [];
      for (let i = 0; i < sel.options.length; i++) if (!sel.options[i].disabled) enabled.push(i);
      if (enabled.length < 2) return;
      const cur = enabled.indexOf(sel.selectedIndex);
      const nextIdx =
        enabled[cur === -1 ? (dir > 0 ? 0 : enabled.length - 1) : (cur + dir + enabled.length) % enabled.length];
      nativeIndexDesc.set.call(sel, nextIdx);
      syncTriggerLabel();
      sel.dispatchEvent(new Event('change', { bubbles: true }));
      if (openInstance?.sel === sel) renderMenuOptions(instance);
    }

    function openMenu() {
      if (openInstance === instance) {
        closeMenu();
        return;
      }
      closeMenu();
      openInstance = instance;
      trigger.classList.add('open');
      trigger.setAttribute('aria-expanded', 'true');
      renderMenuOptions(instance);
      menuEl.classList.remove('hidden');
      positionMenu(trigger);
      const activeOpt = menuEl.querySelector('.cselect-option.selected');
      if (activeOpt) activeOpt.scrollIntoView({ block: 'nearest' });
    }

    trigger.addEventListener('click', (e) => {
      e.stopPropagation();
      trigger.focus();
      openMenu();
    });

    // Focused mouse-wheel option cycling (matches native focused wheel behavior cleanly)
    trigger.addEventListener(
      'wheel',
      (e) => {
        if (document.activeElement !== trigger) return;
        e.preventDefault();
        e.stopPropagation();
        cycleEnabled(e.deltaY > 0 ? 1 : -1);
      },
      { passive: false }
    );

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        cycleEnabled(1);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        cycleEnabled(-1);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openMenu();
      } else if (e.key === 'Escape') {
        closeMenu();
      }
    });

    // Click associated <label for="..."> focuses and opens the custom dropdown
    if (sel.id) {
      const assocLabel = root.querySelector(`label[for="${CSS.escape(sel.id)}"]`);
      assocLabel?.addEventListener('click', (e) => {
        e.preventDefault();
        trigger.focus();
        openMenu();
      });
    }

    syncTriggerLabel();
  }

  function renderMenuOptions(inst) {
    const { sel } = inst;
    menuEl.innerHTML = '';
    for (let i = 0; i < sel.options.length; i++) {
      const opt = sel.options[i];
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'cselect-option';
      item.setAttribute('role', 'option');
      const isSelected = i === sel.selectedIndex;
      if (isSelected) item.classList.add('selected');
      item.setAttribute('aria-selected', String(isSelected));
      if (opt.disabled) {
        item.disabled = true;
        item.classList.add('disabled');
      }
      const hasFont = Boolean(opt.dataset?.font);
      if (hasFont) item.style.fontFamily = opt.dataset.font;
      const previewHtml = opt.dataset?.preview ? `<span class="cselect-opt-preview">${opt.dataset.preview}</span>` : '';
      item.innerHTML = `<span class="cselect-opt-text"></span><span class="cselect-opt-right">${previewHtml}${isSelected ? CHECK_SVG : ''}</span>`;
      item.querySelector('.cselect-opt-text').textContent = opt.textContent;
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        if (opt.disabled) return;
        if (sel.selectedIndex !== i) {
          nativeIndexDesc.set.call(sel, i);
          inst.syncTriggerLabel();
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
        closeMenu();
        inst.trigger.focus();
      });
      menuEl.appendChild(item);
    }
  }

  root.querySelectorAll('select').forEach(enhanceSelect);

  document.addEventListener('pointerdown', (e) => {
    if (!openInstance) return;
    if (!menuEl.contains(e.target) && !openInstance.trigger.contains(e.target)) {
      closeMenu();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && openInstance) closeMenu();
  });
  window.addEventListener('resize', () => {
    if (openInstance) positionMenu(openInstance.trigger);
  });
  document.querySelector('.panel-scroll')?.addEventListener('scroll', () => {
    if (openInstance) closeMenu();
  });

  function refreshSelect(sel) {
    const inst = instances.get(sel);
    if (!inst) return;
    inst.syncTriggerLabel();
    if (openInstance === inst) renderMenuOptions(inst);
  }

  return { closeMenu, refreshSelect };
}
