/* =========================================================
   QuizPol — Strona główna (lista quizów, wyszukiwanie, filtry)
   ========================================================= */

(function () {
    const { escapeHtml, loadAllQuizzes, initNavigation } = window.QuizPol;

    const listaQuizow = document.getElementById('lista-quizow');
    const quizCountEl = document.getElementById('quiz-count');
    const activeCatChip = document.getElementById('active-category-chip');
    const statusBanner = document.getElementById('status-banner');

    let allQuizzes = [];
    let searchQuery = new URLSearchParams(window.location.search).get('szukaj') || '';
    let selectedCategory = '';

    const nav = initNavigation({
        activePage: 'home',
        onSearch: query => {
            searchQuery = query;
            renderQuizzes();
        }
    });

    function polishPluralQuestions(count) {
        if (count === 1) return '1 pytanie';
        const mod10 = count % 10;
        const mod100 = count % 100;
        if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
            return `${count} pytania`;
        }
        return `${count} pytań`;
    }

    function polishPluralQuizzes(count) {
        if (count === 1) return '1 dostępny quiz';
        const mod10 = count % 10;
        const mod100 = count % 100;
        if (mod10 >= 2 && mod10 <= 4 && !(mod100 >= 12 && mod100 <= 14)) {
            return `${count} dostępne quizy`;
        }
        return `${count} dostępnych quizów`;
    }

    function setCategoryFilter(category) {
        selectedCategory = selectedCategory === category ? '' : category;
        renderQuizzes();
        renderDrawerCategories();
    }

    activeCatChip.addEventListener('click', () => {
        selectedCategory = '';
        renderQuizzes();
        renderDrawerCategories();
    });

    function renderDrawerCategories() {
        const section = document.getElementById('drawer-categories-section');
        const list = document.getElementById('drawer-categories-list');
        if (!section || !list) return;

        const categorySet = new Set();
        allQuizzes.forEach(q => q.kategorie.forEach(cat => categorySet.add(cat)));
        const categories = Array.from(categorySet).sort((a, b) => a.localeCompare(b, 'pl'));

        if (categories.length === 0) {
            section.style.display = 'none';
            return;
        }

        section.style.display = 'block';
        list.innerHTML = `
            <button type="button" class="drawer-link ${selectedCategory === '' ? 'active' : ''}" data-cat="">
                Wszystkie kategorie (${allQuizzes.length})
            </button>
            ${categories.map(cat => `
                <button type="button" class="drawer-link ${selectedCategory === cat ? 'active' : ''}" data-cat="${escapeHtml(cat)}">
                    🏷️ ${escapeHtml(cat)}
                </button>
            `).join('')}
        `;

        list.querySelectorAll('button[data-cat]').forEach(btn => {
            btn.addEventListener('click', () => {
                selectedCategory = btn.dataset.cat;
                renderQuizzes();
                renderDrawerCategories();
                if (nav && nav.closeDrawer) nav.closeDrawer();
            });
        });
    }

    function renderQuizzes() {
        const query = searchQuery.trim().toLowerCase();

        const filtered = allQuizzes.filter(quiz => {
            if (selectedCategory && !quiz.kategorie.includes(selectedCategory)) {
                return false;
            }
            if (!query) return true;
            const haystack = [
                quiz.tytul,
                quiz.opis,
                ...quiz.kategorie
            ].join(' ').toLowerCase();
            return haystack.includes(query);
        });

        quizCountEl.textContent = polishPluralQuizzes(filtered.length);

        if (selectedCategory) {
            activeCatChip.style.display = 'inline-flex';
            activeCatChip.textContent = `Kategoria: ${selectedCategory} ✕`;
        } else {
            activeCatChip.style.display = 'none';
        }

        if (filtered.length === 0) {
            const hasFilters = Boolean(query || selectedCategory);
            listaQuizow.innerHTML = `
                <div class="empty-state">
                    <h3>${hasFilters ? 'Brak quizów pasujących do wyszukiwania' : 'Brak quizów w katalogu'}</h3>
                    <p>${hasFilters
                        ? 'Spróbuj wpisać inną frazę lub wyczyść aktywne filtry.'
                        : 'Dodaj pliki .json do folderu quizy/ lub utwórz swój pierwszy quiz w kreatorze.'}</p>
                    <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap;">
                        ${hasFilters ? '<button type="button" id="btn-reset-filters" class="btn btn-outline">Wyczyść filtry</button>' : ''}
                        <a href="tworzenie-quiz.html" class="btn btn-primary">+ Utwórz quiz</a>
                    </div>
                </div>
            `;
            const resetBtn = document.getElementById('btn-reset-filters');
            if (resetBtn) {
                resetBtn.addEventListener('click', () => {
                    searchQuery = '';
                    selectedCategory = '';
                    if (nav && nav.setSearchValue) nav.setSearchValue('');
                    renderQuizzes();
                    renderDrawerCategories();
                });
            }
            return;
        }

        listaQuizow.innerHTML = filtered.map(quiz => {
            const tagsHtml = quiz.kategorie.length
                ? quiz.kategorie.map(cat => `
                    <button
                        type="button"
                        class="category-pill ${selectedCategory === cat ? 'active' : ''}"
                        data-category="${escapeHtml(cat)}"
                        title="Filtruj po kategorii: ${escapeHtml(cat)}"
                    >${escapeHtml(cat)}</button>
                `).join('')
                : '<span class="quiz-card-meta">Brak przypisanych kategorii</span>';

            const opisText = quiz.opis
                ? `Opis: ${escapeHtml(quiz.opis)}`
                : 'Opis: Brak opisu quizu.';

            const testUrl = `rozwiaz-quiz.html?id=${encodeURIComponent(quiz.id)}&tryb=test`;
            const studyUrl = `rozwiaz-quiz.html?id=${encodeURIComponent(quiz.id)}&tryb=nauka`;

            return `
                <article class="quiz-card">
                    <div class="quiz-card-info">
                        <div class="quiz-card-header">
                            <div class="quiz-card-title-row">
                                <h2 class="quiz-card-title">${escapeHtml(quiz.tytul)}</h2>
                                <span class="quiz-card-meta">${polishPluralQuestions(quiz.Pytania.length)}</span>
                            </div>
                            <p class="quiz-card-desc">${opisText}</p>
                        </div>
                        <div class="quiz-card-tags">
                            ${tagsHtml}
                        </div>
                    </div>

                    <div class="quiz-card-actions">
                        <a href="${testUrl}" class="btn btn-primary">Rozwiąż</a>
                        <a href="${studyUrl}" class="btn btn-secondary">Tryb Nauki</a>
                    </div>
                </article>
            `;
        }).join('');

        listaQuizow.querySelectorAll('.category-pill').forEach(pill => {
            pill.addEventListener('click', () => setCategoryFilter(pill.dataset.category));
        });
    }

    async function refreshQuizzes() {
        const { quizzes, notice } = await loadAllQuizzes();
        allQuizzes = quizzes;

        if (notice) {
            statusBanner.className = 'info-banner warning';
            statusBanner.textContent = notice;
            statusBanner.style.display = 'flex';
        } else {
            statusBanner.style.display = 'none';
        }

        renderDrawerCategories();
        renderQuizzes();
    }

    refreshQuizzes();
})();
