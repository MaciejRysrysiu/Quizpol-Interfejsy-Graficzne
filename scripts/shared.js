/* =========================================================
   QuizPol - Wspólna logika (nawigacja, motywy, obsługa JSON)
   ========================================================= */

(function (window) {
    const STORAGE_KEYS = {
        THEME: 'quizpol_theme',
        LOCAL_QUIZZES: 'quizpol_local_quizzes',
        HISTORY: 'quizpol_history',
        USERNAME: 'quizpol_username',
        FRIENDS: 'quizpol_friends'
    };

    const PALETTES = [
        {
            id: 'indygo',
            name: 'Indygo Edukacja',
            swatches: ['#F5F7FB', '#4F46E5', '#0D9488', '#1E293B']
        },
        {
            id: 'pergamin',
            name: 'Ciepły Pergamin',
            swatches: ['#FAF6F0', '#C85A32', '#3D7A5E', '#2B2118']
        },
        {
            id: 'noc',
            name: 'Nocny Fokus',
            swatches: ['#0F172A', '#6366F1', '#10B981', '#F1F5F9']
        },
        {
            id: 'las',
            name: 'Leśna Świeżość',
            swatches: ['#F2F7F4', '#15803D', '#0284C7', '#14261C']
        }
    ];

    const DEFAULT_FRIENDS = [
        { name: 'Anna Nowak', status: 'Rozwiązała: Stolice Europy (100%)', initials: 'AN' },
        { name: 'Piotr Kowalski', status: 'W Trybie Nauki: Historia Polski', initials: 'PK' },
        { name: 'Kasia Wiśniewska', status: 'Ostatnio aktywna 12 min temu', initials: 'KW' }
    ];

    /* ---------- Motywy (Palety kolorów) ---------- */
    function getTheme() {
        const saved = localStorage.getItem(STORAGE_KEYS.THEME);
        return PALETTES.some(p => p.id === saved) ? saved : 'indygo';
    }

    function setTheme(themeId) {
        if (!PALETTES.some(p => p.id === themeId)) return;
        document.documentElement.setAttribute('data-theme', themeId);
        localStorage.setItem(STORAGE_KEYS.THEME, themeId);
        document.querySelectorAll('.palette-option').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.themeId === themeId);
        });
    }

    // Zastosuj motyw od razu po załadowaniu skryptu
    document.documentElement.setAttribute('data-theme', getTheme());

    /* ---------- Narzędzia pomocnicze ---------- */
    function escapeHtml(str) {
        return String(str ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function slugifyId(title) {
        const polishMap = {
            'ą': 'a', 'ć': 'c', 'ę': 'e', 'ł': 'l', 'ń': 'n',
            'ó': 'o', 'ś': 's', 'ź': 'z', 'ż': 'z',
            'Ą': 'A', 'Ć': 'C', 'Ę': 'E', 'Ł': 'L', 'Ń': 'N',
            'Ó': 'O', 'Ś': 'S', 'Ź': 'Z', 'Ż': 'Z'
        };
        const replaced = String(title || 'quiz')
            .trim()
            .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, ch => polishMap[ch] || ch)
            .replace(/[^a-zA-Z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
        return replaced || `Quiz-${Date.now()}`;
    }

    function extractCategories(raw) {
        const list = [];
        if (Array.isArray(raw.kategorie)) {
            raw.kategorie.forEach(item => {
                const clean = String(item || '').trim();
                if (clean && !list.includes(clean)) list.push(clean);
            });
        }
        if (typeof raw.kategoria === 'string' && raw.kategoria.trim()) {
            raw.kategoria.split(',').forEach(part => {
                const clean = part.trim();
                if (clean && !list.includes(clean)) list.push(clean);
            });
        } else if (Array.isArray(raw.kategoria)) {
            raw.kategoria.forEach(item => {
                const clean = String(item || '').trim();
                if (clean && !list.includes(clean)) list.push(clean);
            });
        }
        return list;
    }

    function normalizeQuiz(raw, fallbackFile) {
        if (!raw || typeof raw !== 'object') return null;
        const pytaniaRaw = Array.isArray(raw.Pytania)
            ? raw.Pytania
            : (Array.isArray(raw.pytania) ? raw.pytania : []);

        const pytania = pytaniaRaw
            .filter(q => q && typeof q.tresc === 'string' && Array.isArray(q.odpowiedzi))
            .map(q => ({
                tresc: q.tresc.trim(),
                odpowiedzi: q.odpowiedzi.map(a => String(a ?? '').trim()),
                poprawna: Number.isInteger(Number(q.poprawna)) ? Number(q.poprawna) : 0
            }));

        if (!raw.tytul || pytania.length === 0) return null;

        const kategorie = extractCategories(raw);
        const id = raw.id
            ? String(raw.id).trim()
            : (fallbackFile ? fallbackFile.replace(/\.json$/i, '') : slugifyId(raw.tytul));

        return {
            id,
            tytul: String(raw.tytul).trim(),
            opis: String(raw.opis || '').trim(),
            kategoria: kategorie[0] || '',
            kategorie,
            Pytania: pytania,
            _source: raw._source || 'file'
        };
    }

    function toExportJson(quiz) {
        const categories = extractCategories(quiz);
        const output = {
            id: quiz.id || slugifyId(quiz.tytul),
            tytul: quiz.tytul,
            kategoria: categories[0] || '',
            ...(categories.length > 0 ? { kategorie: categories } : {}),
            opis: quiz.opis || '',
            Pytania: quiz.Pytania.map(q => ({
                tresc: q.tresc,
                odpowiedzi: q.odpowiedzi,
                poprawna: Number(q.poprawna)
            }))
        };
        return output;
    }

    /* ---------- LocalStorage Helpers ---------- */
    function getLocalQuizzes() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOCAL_QUIZZES) || '[]');
            return Array.isArray(parsed)
                ? parsed.map(q => normalizeQuiz({ ...q, _source: 'local' })).filter(Boolean)
                : [];
        } catch {
            return [];
        }
    }

    function saveLocalQuiz(quizObj) {
        const current = getLocalQuizzes();
        const normalized = normalizeQuiz({ ...quizObj, _source: 'local' });
        if (!normalized) return;
        const filtered = current.filter(q => q.id !== normalized.id);
        filtered.unshift(normalized);
        localStorage.setItem(STORAGE_KEYS.LOCAL_QUIZZES, JSON.stringify(filtered.map(toExportJson)));
    }

    function getHistory() {
        try {
            const parsed = JSON.parse(localStorage.getItem(STORAGE_KEYS.HISTORY) || '[]');
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    function saveAttempt(attempt) {
        const history = getHistory();
        history.unshift({
            ...attempt,
            date: new Date().toISOString()
        });
        localStorage.setItem(STORAGE_KEYS.HISTORY, JSON.stringify(history.slice(0, 30)));
    }

    /* ---------- Ładowanie i zapisywanie quizów JSON ---------- */
    function getApiBases() {
        const bases = [];
        if (window.location.protocol !== 'file:') {
            bases.push('');
        }
        const origin = window.location.origin || '';
        if (origin !== 'http://127.0.0.1:8000' && origin !== 'http://localhost:8000') {
            bases.push('http://127.0.0.1:8000');
        }
        return bases;
    }

    async function loadAllQuizzes() {
        let loaded = [];
        let source = 'local-only';
        let notice = '';

        // 1. Próba pobrania dynamicznej listy z lokalnego serwera (skanuje folder quizy/)
        for (const base of getApiBases()) {
            try {
                const res = await fetch(`${base}/api/quizy`, { cache: 'no-store' });
                if (res.ok) {
                    const data = await res.json();
                    if (Array.isArray(data)) {
                        loaded = data.map(item => normalizeQuiz({ ...item, _source: 'server' })).filter(Boolean);
                        source = 'server';
                        break;
                    }
                }
            } catch {
                // spróbuj kolejnego adresu lub fallbacku statycznego
            }
        }

        // 2. Fallback: statyczny serwer HTTP (czyta quizy/manifest.json i ładuje pliki JSON)
        if (source !== 'server' && window.location.protocol !== 'file:') {
            try {
                const manifestRes = await fetch('quizy/manifest.json', { cache: 'no-store' });
                if (manifestRes.ok) {
                    const files = await manifestRes.json();
                    if (Array.isArray(files)) {
                        const results = await Promise.all(
                            files.map(async fileName => {
                                try {
                                    const r = await fetch(`quizy/${encodeURIComponent(fileName)}`, { cache: 'no-store' });
                                    if (!r.ok) return null;
                                    const json = await r.json();
                                    return normalizeQuiz({ ...json, _source: 'static' }, fileName);
                                } catch {
                                    return null;
                                }
                            })
                        );
                        loaded = results.filter(Boolean);
                        source = 'static';
                    }
                }
            } catch {
                // nie udało się odczytać manifestu
            }
        }

        if (source !== 'server' && window.location.protocol === 'file:') {
            notice = 'Otwarto stronę bezpośrednio jako plik (file://) bez uruchomionego serwera QuizPol. Uruchom plik uruchom.bat lub wpisz w terminalu: python server.py, aby wczytywać i zapisywać pliki JSON z folderu quizy/.';
        }

        // Połącz z lokalnie utworzonymi quizami (bez duplikatów ID)
        const existingIds = new Set(loaded.map(q => q.id));
        const localQuizzes = getLocalQuizzes().filter(q => !existingIds.has(q.id));
        const combined = [...loaded, ...localQuizzes];

        return { quizzes: combined, source, notice };
    }

    async function loadQuizById(id) {
        if (!id) return null;

        for (const base of getApiBases()) {
            try {
                const res = await fetch(`${base}/api/quizy/${encodeURIComponent(id)}`, { cache: 'no-store' });
                if (res.ok) {
                    const json = await res.json();
                    return normalizeQuiz({ ...json, _source: 'server' });
                }
            } catch {
                // spróbuj dalej
            }
        }

        if (window.location.protocol !== 'file:') {
            try {
                const res = await fetch(`quizy/${encodeURIComponent(id)}.json`, { cache: 'no-store' });
                if (res.ok) {
                    const json = await res.json();
                    return normalizeQuiz({ ...json, _source: 'static' }, `${id}.json`);
                }
            } catch {
                // fallback
            }
        }

        const localMatch = getLocalQuizzes().find(q => q.id === id);
        if (localMatch) return localMatch;

        const { quizzes } = await loadAllQuizzes();
        return quizzes.find(q => q.id === id) || null;
    }

    async function saveQuiz(quizObj) {
        const exportObj = toExportJson(quizObj);
        let serverErrorMsg = '';

        for (const base of getApiBases()) {
            try {
                const res = await fetch(`${base}/api/quizy`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(exportObj)
                });

                const contentType = res.headers.get('content-type') || '';
                const isJson = contentType.includes('application/json');

                if (res.ok && isJson) {
                    const saved = await res.json();
                    return {
                        ok: true,
                        savedToDisk: true,
                        fileName: saved.fileName || `${exportObj.id}.json`,
                        quiz: normalizeQuiz(saved.quiz || exportObj)
                    };
                }

                // Jeśli to nasz serwer API zwrócił błąd walidacji/zapisu (np. 400 lub 500), przekaż dokładny komunikat
                if (isJson) {
                    const errBody = await res.json().catch(() => null);
                    if (errBody && errBody.error) {
                        serverErrorMsg = errBody.error;
                        break;
                    }
                }
            } catch {
                // Ten adres nie odpowiada — spróbuj kolejnego
            }
        }

        if (serverErrorMsg) {
            throw new Error(serverErrorMsg);
        }

        throw new Error(
            'Nie udało się zapisać pliku JSON w folderze quizy/, ponieważ serwer QuizPol nie odpowiada. Uruchom plik uruchom.bat lub wpisz w terminalu: python server.py (a następnie otwórz http://localhost:8000).'
        );
    }

    /* ---------- Wspólny nagłówek, szuflada menu i okna modalne ---------- */
    function renderPaletteMenuItems() {
        const activeTheme = getTheme();
        return `
            <div class="theme-dropdown-title">Paleta kolorów</div>
            <div class="theme-dropdown-list">
                ${PALETTES.map(p => `
                    <button
                        type="button"
                        role="menuitemradio"
                        aria-checked="${p.id === activeTheme ? 'true' : 'false'}"
                        class="palette-option ${p.id === activeTheme ? 'active' : ''}"
                        data-theme-id="${p.id}"
                    >
                        <span class="palette-option-main">
                            <span class="palette-name">${escapeHtml(p.name)}</span>
                            <span class="palette-swatches">
                                ${p.swatches.map(hex => `<span class="palette-swatch" style="background:${hex}"></span>`).join('')}
                            </span>
                        </span>
                        <span class="palette-check" aria-hidden="true">✓</span>
                    </button>
                `).join('')}
            </div>
        `;
    }

    function initNavigation(options = {}) {
        const { activePage = 'home', onSearch = null } = options;

        const headerSlot = document.getElementById('app-header');
        if (!headerSlot) return;

        headerSlot.innerHTML = `
            <header class="topbar">
                <div class="topbar-inner">
                    <a href="index.html" class="logo-box" aria-label="QuizPol — Strona główna">
                        <span class="logo-mark">Q</span>
                        <span>QuizPol</span>
                    </a>

                    <div class="topbar-center">
                        <button type="button" id="btn-open-menu" class="menu-btn" aria-label="Otwórz menu" aria-expanded="false">
                            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                                <line x1="3" y1="6" x2="21" y2="6"></line>
                                <line x1="3" y1="12" x2="21" y2="12"></line>
                                <line x1="3" y1="18" x2="21" y2="18"></line>
                            </svg>
                        </button>
                        <div class="search-wrap">
                            <input
                                type="search"
                                id="global-search"
                                class="search-input"
                                placeholder="Wyszukaj"
                                aria-label="Wyszukaj quizy"
                                autocomplete="off"
                            >
                            <button type="button" id="global-search-clear" class="search-clear" aria-label="Wyczyść wyszukiwanie">✕</button>
                        </div>
                    </div>

                    <div class="topbar-actions">
                        <button type="button" id="btn-friends" class="nav-pill-btn">Znajomi</button>
                        <button type="button" id="btn-account" class="nav-pill-btn">Konto</button>
                        <div class="theme-dropdown-wrap" id="theme-dropdown-wrap">
                            <button
                                type="button"
                                id="btn-theme-menu"
                                class="nav-pill-btn theme-pill-btn"
                                aria-haspopup="menu"
                                aria-expanded="false"
                                aria-controls="theme-dropdown"
                                title="Wybierz paletę kolorów"
                            >
                                <span class="theme-btn-dot" aria-hidden="true"></span>
                                <span>Motyw</span>
                                <span class="theme-btn-caret" aria-hidden="true">▾</span>
                            </button>
                            <div id="theme-dropdown" class="theme-dropdown" role="menu" aria-label="Palety kolorów">
                                ${renderPaletteMenuItems()}
                            </div>
                        </div>
                    </div>
                </div>
            </header>

            <div id="drawer-backdrop" class="nav-drawer-backdrop"></div>
            <aside id="nav-drawer" class="nav-drawer" aria-label="Menu nawigacyjne">
                <div class="drawer-header">
                    <span class="drawer-title">Menu QuizPol</span>
                    <button type="button" id="btn-close-menu" class="icon-close-btn" aria-label="Zamknij menu">✕</button>
                </div>

                <div class="drawer-section">
                    <p class="drawer-section-label">Nawigacja</p>
                    <div class="drawer-links">
                        <a href="index.html" class="drawer-link ${activePage === 'home' ? 'active' : ''}">🏠 Strona główna</a>
                        <a href="tworzenie-quiz.html" class="drawer-link ${activePage === 'create' ? 'active' : ''}">➕ Utwórz nowy quiz</a>
                    </div>
                </div>

                <div class="drawer-section" id="drawer-categories-section" style="display:none;">
                    <p class="drawer-section-label">Kategorie</p>
                    <div id="drawer-categories-list" class="drawer-links"></div>
                </div>
            </aside>

            <div id="app-modal-backdrop" class="modal-backdrop" role="dialog" aria-modal="true" aria-hidden="true">
                <div class="modal-card">
                    <div class="modal-header">
                        <h3 id="app-modal-title"></h3>
                        <button type="button" id="app-modal-close" class="icon-close-btn" aria-label="Zamknij okno">✕</button>
                    </div>
                    <div id="app-modal-body" class="modal-body"></div>
                </div>
            </div>
        `;

        const menuBtn = document.getElementById('btn-open-menu');
        const closeMenuBtn = document.getElementById('btn-close-menu');
        const drawer = document.getElementById('nav-drawer');
        const drawerBackdrop = document.getElementById('drawer-backdrop');
        const searchInput = document.getElementById('global-search');
        const searchClear = document.getElementById('global-search-clear');
        const friendsBtn = document.getElementById('btn-friends');
        const accountBtn = document.getElementById('btn-account');
        const themeWrap = document.getElementById('theme-dropdown-wrap');
        const themeBtn = document.getElementById('btn-theme-menu');
        const themeDropdown = document.getElementById('theme-dropdown');
        const modalBackdrop = document.getElementById('app-modal-backdrop');
        const modalClose = document.getElementById('app-modal-close');
        const modalTitle = document.getElementById('app-modal-title');
        const modalBody = document.getElementById('app-modal-body');

        function toggleDrawer(open) {
            drawer.classList.toggle('open', open);
            drawerBackdrop.classList.toggle('open', open);
            menuBtn.setAttribute('aria-expanded', String(open));
        }

        function toggleThemeDropdown(open) {
            themeDropdown.classList.toggle('open', open);
            themeBtn.setAttribute('aria-expanded', String(open));
        }

        menuBtn.addEventListener('click', () => {
            toggleThemeDropdown(false);
            toggleDrawer(!drawer.classList.contains('open'));
        });
        closeMenuBtn.addEventListener('click', () => toggleDrawer(false));
        drawerBackdrop.addEventListener('click', () => toggleDrawer(false));

        // Rozwijane menu palet kolorów w górnym pasku
        themeBtn.addEventListener('click', e => {
            e.stopPropagation();
            toggleDrawer(false);
            toggleThemeDropdown(!themeDropdown.classList.contains('open'));
        });

        themeDropdown.querySelectorAll('.palette-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const chosen = btn.dataset.themeId;
                setTheme(chosen);
                themeDropdown.querySelectorAll('.palette-option').forEach(opt => {
                    opt.setAttribute('aria-checked', String(opt.dataset.themeId === chosen));
                });
                toggleThemeDropdown(false);
            });
        });

        document.addEventListener('click', e => {
            if (!themeWrap.contains(e.target)) {
                toggleThemeDropdown(false);
            }
        });

        // Wyszukiwarka
        const urlParams = new URLSearchParams(window.location.search);
        const initialQuery = urlParams.get('szukaj') || '';
        if (initialQuery && activePage === 'home') {
            searchInput.value = initialQuery;
            searchClear.classList.add('visible');
        }

        searchInput.addEventListener('input', () => {
            const val = searchInput.value;
            searchClear.classList.toggle('visible', val.length > 0);
            if (onSearch) onSearch(val);
        });

        searchInput.addEventListener('keydown', e => {
            if (e.key === 'Enter' && !onSearch) {
                const q = searchInput.value.trim();
                window.location.href = q ? `index.html?szukaj=${encodeURIComponent(q)}` : 'index.html';
            }
        });

        searchClear.addEventListener('click', () => {
            searchInput.value = '';
            searchClear.classList.remove('visible');
            if (onSearch) onSearch('');
            searchInput.focus();
        });

        // Okno modalne
        function openModal(title, htmlContent) {
            toggleThemeDropdown(false);
            modalTitle.textContent = title;
            modalBody.innerHTML = htmlContent;
            modalBackdrop.classList.add('open');
            modalBackdrop.setAttribute('aria-hidden', 'false');
        }

        function closeModal() {
            modalBackdrop.classList.remove('open');
            modalBackdrop.setAttribute('aria-hidden', 'true');
        }

        modalClose.addEventListener('click', closeModal);
        modalBackdrop.addEventListener('click', e => {
            if (e.target === modalBackdrop) closeModal();
        });
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') {
                closeModal();
                toggleDrawer(false);
                toggleThemeDropdown(false);
            }
        });

        // Przycisk "Znajomi"
        friendsBtn.addEventListener('click', () => {
            let friends = DEFAULT_FRIENDS;
            try {
                const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.FRIENDS) || 'null');
                if (Array.isArray(stored) && stored.length) friends = stored;
            } catch { /* domyślna lista */ }

            openModal('Znajomi', `
                <div class="friends-list">
                    ${friends.map(f => `
                        <div class="friend-row">
                            <span class="friend-avatar">${escapeHtml(f.initials)}</span>
                            <div class="friend-info">
                                <div class="friend-name">${escapeHtml(f.name)}</div>
                                <div class="friend-sub">${escapeHtml(f.status)}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <form id="add-friend-form" style="margin-top:16px; display:flex; gap:8px;">
                    <input type="text" id="new-friend-name" class="field-input" placeholder="Dodaj znajomego (nick lub imię)" required>
                    <button type="submit" class="btn btn-primary">Dodaj</button>
                </form>
            `);

            const form = document.getElementById('add-friend-form');
            form.addEventListener('submit', e => {
                e.preventDefault();
                const input = document.getElementById('new-friend-name');
                const name = input.value.trim();
                if (!name) return;
                const initials = name.split(/\s+/).map(s => s[0]).join('').slice(0, 2).toUpperCase();
                friends = [{ name, status: 'Dodano do znajomych', initials }, ...friends];
                localStorage.setItem(STORAGE_KEYS.FRIENDS, JSON.stringify(friends));
                friendsBtn.click();
            });
        });

        // Przycisk "Konto"
        accountBtn.addEventListener('click', () => {
            const username = localStorage.getItem(STORAGE_KEYS.USERNAME) || 'Uczeń QuizPol';
            const history = getHistory();
            const localCount = getLocalQuizzes().length;
            const avg = history.length
                ? Math.round(history.reduce((acc, h) => acc + h.percent, 0) / history.length)
                : 0;

            openModal('Konto', `
                <div style="display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:16px;">
                    <div>
                        <div style="font-size:1.1rem; font-weight:800;">${escapeHtml(username)}</div>
                        <div style="font-size:0.84rem; color:var(--text-muted);">Profil lokalny</div>
                    </div>
                    <a href="tworzenie-quiz.html" class="btn btn-primary">+ Utwórz quiz</a>
                </div>

                <div class="stat-grid">
                    <div class="stat-box">
                        <div class="stat-value">${history.length}</div>
                        <div class="stat-label">Rozwiązanych</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value">${avg}%</div>
                        <div class="stat-label">Średni wynik</div>
                    </div>
                    <div class="stat-box">
                        <div class="stat-value">${localCount}</div>
                        <div class="stat-label">Lokalnych quizów</div>
                    </div>
                </div>

                <p class="drawer-section-label">Ostatnie podejścia</p>
                ${history.length ? `
                    <div class="history-list">
                        ${history.slice(0, 5).map(h => `
                            <div class="history-row">
                                <div>
                                    <div class="friend-name">${escapeHtml(h.tytul)}</div>
                                    <div class="friend-sub">${h.mode === 'nauka' ? 'Tryb Nauki' : 'Rozwiąż (Test)'}</div>
                                </div>
                                <strong>${h.score}/${h.total} (${h.percent}%)</strong>
                            </div>
                        `).join('')}
                    </div>
                ` : '<p style="margin:0; font-size:0.9rem; color:var(--text-muted);">Nie rozwiązano jeszcze żadnego quizu.</p>'}
            `);
        });

        return {
            closeDrawer: () => toggleDrawer(false),
            setSearchValue: val => {
                searchInput.value = val;
                searchClear.classList.toggle('visible', val.length > 0);
            }
        };
    }

    window.QuizPol = {
        PALETTES,
        getTheme,
        setTheme,
        escapeHtml,
        slugifyId,
        extractCategories,
        normalizeQuiz,
        toExportJson,
        loadAllQuizzes,
        loadQuizById,
        saveQuiz,
        saveAttempt,
        getHistory,
        initNavigation
    };
})(window);
