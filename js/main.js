/* ==========================================================================
   LinguaBona — Main Interactivity (i18n, Mobile Nav, FAQ, Multi-file Upload)
   ========================================================================== */

(function () {
  const SUPPORTED_LANGS = ['hu', 'en', 'de'];
  const DEFAULT_LANG = 'hu';
  const MAX_TOTAL_BYTES = 20 * 1024 * 1024; // 20 MB

  function getInitialLang() {
    const params = new URLSearchParams(window.location.search);
    const urlLang = params.get('lang');
    if (urlLang && SUPPORTED_LANGS.includes(urlLang)) {
      localStorage.setItem('linguabona_lang', urlLang);
      return urlLang;
    }
    const stored = localStorage.getItem('linguabona_lang');
    if (stored && SUPPORTED_LANGS.includes(stored)) {
      return stored;
    }
    return DEFAULT_LANG;
  }

  let currentLang = getInitialLang();

  function t(key) {
    const dict = window.LINGUABONA_I18N?.[currentLang] || window.LINGUABONA_I18N?.hu || {};
    return dict[key] ?? key;
  }

  function applyLanguage(lang) {
    if (!SUPPORTED_LANGS.includes(lang)) return;
    currentLang = lang;
    localStorage.setItem('linguabona_lang', lang);
    document.documentElement.lang = lang;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const val = t(key);
      if (val !== key) el.textContent = val;
    });

    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const key = el.getAttribute('data-i18n-html');
      const val = t(key);
      if (val !== key) el.innerHTML = val;
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.getAttribute('data-i18n-placeholder');
      const val = t(key);
      if (val !== key) el.setAttribute('placeholder', val);
    });

    // Show/hide language-specific long-form blocks (e.g., legal docs)
    document.querySelectorAll('[data-lang-block]').forEach((el) => {
      el.style.display = el.getAttribute('data-lang-block') === lang ? 'block' : 'none';
    });

    // Update active state on language buttons
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === lang);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    applyLanguage(currentLang);

    // Language switcher buttons
    document.querySelectorAll('.lang-btn').forEach((btn) => {
      btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });

    // Mobile navigation toggle
    const mobileToggle = document.getElementById('mobileToggle');
    const mainNav = document.getElementById('mainNav');
    if (mobileToggle && mainNav) {
      mobileToggle.addEventListener('click', () => {
        const isOpen = mainNav.classList.toggle('open');
        mobileToggle.setAttribute('aria-expanded', String(isOpen));
      });

      mainNav.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => {
          mainNav.classList.remove('open');
          mobileToggle.setAttribute('aria-expanded', 'false');
        });
      });
    }

    // FAQ accordion
    document.querySelectorAll('.faq-question').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = btn.closest('.faq-item');
        if (item) item.classList.toggle('open');
      });
    });

    // Multi-file upload & Quote form
    const form = document.getElementById('quoteForm');
    if (!form) return;

    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const fileListEl = document.getElementById('fileList');
    const formStatus = document.getElementById('formStatus');
    const submitBtn = document.getElementById('submitBtn');

    let selectedFiles = [];

    function formatBytes(bytes) {
      if (bytes < 1024) return bytes + ' B';
      if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
      return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    }

    function renderFileList() {
      fileListEl.innerHTML = '';
      selectedFiles.forEach((file, index) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        const nameSpan = document.createElement('span');
        nameSpan.textContent = `${file.name} (${formatBytes(file.size)})`;

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'file-remove';
        removeBtn.textContent = '×';
        removeBtn.setAttribute('aria-label', 'Remove file');
        removeBtn.addEventListener('click', () => {
          selectedFiles.splice(index, 1);
          renderFileList();
        });

        li.appendChild(nameSpan);
        li.appendChild(removeBtn);
        fileListEl.appendChild(li);
      });
    }

    function addFiles(files) {
      for (const file of files) {
        const exists = selectedFiles.some(
          (f) => f.name === file.name && f.size === file.size
        );
        if (!exists) {
          selectedFiles.push(file);
        }
      }
      renderFileList();
    }

    if (dropzone && fileInput) {
      dropzone.addEventListener('click', () => fileInput.click());
      dropzone.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          fileInput.click();
        }
      });

      fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
          addFiles(fileInput.files);
          fileInput.value = '';
        }
      });

      ['dragenter', 'dragover'].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropzone.classList.add('dragover');
        });
      });

      ['dragleave', 'drop'].forEach((evt) => {
        dropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dropzone.classList.remove('dragover');
        });
      });

      dropzone.addEventListener('drop', (e) => {
        if (e.dataTransfer?.files?.length) {
          addFiles(e.dataTransfer.files);
        }
      });
    }

    function showStatus(type, msg) {
      formStatus.className = 'form-status ' + type;
      formStatus.textContent = msg;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      formStatus.className = 'form-status';
      formStatus.textContent = '';

      const name = form.querySelector('[name="name"]').value.trim();
      const email = form.querySelector('[name="email"]').value.trim();
      const message = form.querySelector('[name="message"]').value.trim();
      const consent = form.querySelector('[name="consent"]').checked;

      if (!name || !email || !message || !consent || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showStatus('error', t('form.err_required'));
        return;
      }

      const totalSize = selectedFiles.reduce((acc, f) => acc + f.size, 0);
      if (totalSize > MAX_TOTAL_BYTES) {
        showStatus('error', t('form.err_size'));
        return;
      }

      const formData = new FormData(form);
      formData.delete('files[]');
      selectedFiles.forEach((f) => formData.append('files[]', f));
      formData.append('lang', currentLang);

      const originalText = submitBtn.textContent;
      submitBtn.disabled = true;
      submitBtn.textContent = t('form.sending');

      try {
        const res = await fetch('api/send-quote.php', {
          method: 'POST',
          body: formData
        });
        const data = await res.json().catch(() => null);
        if (res.ok && data?.ok) {
          showStatus('success', t('form.success'));
          form.reset();
          selectedFiles = [];
          renderFileList();
        } else {
          showStatus('error', data?.message || t('form.err_server'));
        }
      } catch {
        showStatus('error', t('form.err_server'));
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = originalText;
      }
    });
  });
})();
