/* =========================================================
   QuizPol — Formularz tworzenia quizu (walidacja i zapis JSON)
   ========================================================= */

(function () {
    const { escapeHtml, slugifyId, saveQuiz, initNavigation } = window.QuizPol;

    initNavigation({ activePage: 'create' });

    const formularz = document.getElementById('formularz-tworzenie-quizu');
    const tytulInput = document.getElementById('tytul');
    const opisInput = document.getElementById('opis');
    const kategorieInput = document.getElementById('kategorie');
    const kategoriePodglad = document.getElementById('kategorie-podglad');
    const kontenerPytan = document.getElementById('kontener-pytan');
    const przyciskDodaj = document.getElementById('dodaj-pytanie');
    const przyciskZapisz = document.getElementById('btn-zapisz-quiz');
    const statusZapisu = document.getElementById('formularz-status');

    let unikalneIdGrupy = 0;

    function parseCategories(rawText) {
        return rawText
            .split(',')
            .map(s => s.trim())
            .filter(Boolean)
            .filter((val, idx, arr) => arr.indexOf(val) === idx);
    }

    function renderCategoryPreview() {
        const cats = parseCategories(kategorieInput.value);
        kategoriePodglad.innerHTML = cats
            .map(c => `<span class="category-pill" style="cursor:default;">${escapeHtml(c)}</span>`)
            .join('');
    }

    kategorieInput.addEventListener('input', renderCategoryPreview);

    /* ---------- Walidacja pojedynczych pól ---------- */
    function getFieldErrorEl(inputEl) {
        const wrap = inputEl.closest('.field-control');
        return wrap ? wrap.querySelector('.field-error-msg') : null;
    }

    function setFieldError(inputEl, message) {
        const errEl = getFieldErrorEl(inputEl);
        if (message) {
            inputEl.classList.add('field-invalid');
            inputEl.setAttribute('aria-invalid', 'true');
            if (errEl) {
                errEl.textContent = message;
                errEl.classList.add('visible');
            }
        } else {
            inputEl.classList.remove('field-invalid');
            inputEl.removeAttribute('aria-invalid');
            if (errEl) {
                errEl.textContent = '';
                errEl.classList.remove('visible');
            }
        }
    }

    function bindLiveValidation(inputEl, getErrorMessage) {
        inputEl.addEventListener('blur', () => {
            const msg = inputEl.value.trim() ? '' : getErrorMessage();
            setFieldError(inputEl, msg);
        });
        inputEl.addEventListener('input', () => {
            if (inputEl.value.trim()) {
                setFieldError(inputEl, '');
            }
        });
    }

    bindLiveValidation(tytulInput, () => 'Podaj nazwę quizu.');
    bindLiveValidation(opisInput, () => 'Wpisz opis quizu.');

    function aktualizujNumeryPytan() {
        const bloki = Array.from(kontenerPytan.querySelectorAll('.question-block'));
        bloki.forEach((blok, index) => {
            blok.dataset.index = String(index + 1);
            const label = blok.querySelector('.etykieta-pytania');
            if (label) label.textContent = `Pytanie ${index + 1}`;

            const removeBtn = blok.querySelector('.remove-question-btn');
            if (removeBtn) {
                removeBtn.style.visibility = bloki.length > 1 ? 'visible' : 'hidden';
            }
        });
    }

    function dodajBlokPytania(shouldFocus = false) {
        unikalneIdGrupy++;
        const numerGrupy = `poprawna-pytanie-${unikalneIdGrupy}`;
        const aktualnyNumer = kontenerPytan.children.length + 1;

        const blok = document.createElement('div');
        blok.className = 'question-block';
        blok.dataset.index = String(aktualnyNumer);
        blok.innerHTML = `
            <div class="question-block-header">
                <span class="question-help-note">Zaznacz kwadrat po prawej stronie przy poprawnej odpowiedzi</span>
            </div>

            <div class="question-grid-row">
                <label class="etykieta-pytania" for="${numerGrupy}-tresc">Pytanie ${aktualnyNumer}</label>
                <div class="field-control">
                    <input
                        type="text"
                        id="${numerGrupy}-tresc"
                        class="field-input tresc-pytania"
                        placeholder="Wpisz treść pytania..."
                        required
                    >
                    <span class="field-error-msg" role="alert"></span>
                </div>
                <button
                    type="button"
                    class="remove-question-btn"
                    title="Usuń to pytanie"
                    aria-label="Usuń to pytanie"
                >✕</button>
            </div>

            ${[0, 1, 2, 3].map(indeks => `
                <div class="question-grid-row">
                    <label for="${numerGrupy}-odp-${indeks}">Odpowiedź ${indeks + 1}</label>
                    <div class="field-control">
                        <input
                            type="text"
                            id="${numerGrupy}-odp-${indeks}"
                            class="field-input tekst-odpowiedzi"
                            placeholder="Wpisz treść odpowiedzi ${indeks + 1}..."
                            required
                        >
                        <span class="field-error-msg" role="alert"></span>
                    </div>
                    <label class="correct-selector" title="Zaznacz odpowiedź ${indeks + 1} jako poprawną">
                        <input
                            type="radio"
                            name="${numerGrupy}"
                            value="${indeks}"
                            ${indeks === 0 ? 'checked' : ''}
                            aria-label="Odpowiedź ${indeks + 1} jest poprawna"
                        >
                        <span class="correct-box" aria-hidden="true">✓</span>
                    </label>
                </div>
            `).join('')}
        `;

        const trescInput = blok.querySelector('.tresc-pytania');
        bindLiveValidation(trescInput, () => `Uzupełnij treść pytania nr ${blok.dataset.index}.`);

        blok.querySelectorAll('.tekst-odpowiedzi').forEach((odpInput, aIdx) => {
            bindLiveValidation(
                odpInput,
                () => `Uzupełnij odpowiedź ${aIdx + 1} w pytaniu nr ${blok.dataset.index}.`
            );
        });

        blok.querySelector('.remove-question-btn').addEventListener('click', () => {
            if (kontenerPytan.children.length > 1) {
                blok.remove();
                aktualizujNumeryPytan();
            }
        });

        kontenerPytan.appendChild(blok);
        aktualizujNumeryPytan();

        if (shouldFocus && trescInput) {
            trescInput.focus();
        }
    }

    function showStatus(type, htmlContent, shouldScroll = true) {
        statusZapisu.className = `form-status visible ${type}`;
        statusZapisu.innerHTML = htmlContent;
        if (shouldScroll) {
            statusZapisu.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    function clearStatus() {
        statusZapisu.className = 'form-status';
        statusZapisu.innerHTML = '';
    }

    function zbierzIWalidujDaneQuizu() {
        const errors = [];
        let firstInvalidEl = null;

        function markError(el, msg) {
            setFieldError(el, msg);
            errors.push(msg);
            if (!firstInvalidEl) firstInvalidEl = el;
        }

        const tytul = tytulInput.value.trim();
        if (!tytul) {
            markError(tytulInput, 'Podaj nazwę quizu.');
        } else {
            setFieldError(tytulInput, '');
        }

        const opis = opisInput.value.trim();
        if (!opis) {
            markError(opisInput, 'Wpisz opis quizu.');
        } else {
            setFieldError(opisInput, '');
        }

        const kategorie = parseCategories(kategorieInput.value);
        const bloki = Array.from(kontenerPytan.querySelectorAll('.question-block'));

        if (bloki.length === 0) {
            errors.push('Quiz musi zawierać co najmniej jedno pytanie.');
        }

        const Pytania = bloki.map((blok, idx) => {
            const nr = idx + 1;
            const trescEl = blok.querySelector('.tresc-pytania');
            const tresc = trescEl.value.trim();
            if (!tresc) {
                markError(trescEl, `Uzupełnij treść pytania nr ${nr}.`);
            } else {
                setFieldError(trescEl, '');
            }

            const odpInputs = Array.from(blok.querySelectorAll('.tekst-odpowiedzi'));
            const odpowiedzi = odpInputs.map((input, aIdx) => {
                const val = input.value.trim();
                if (!val) {
                    markError(input, `Uzupełnij odpowiedź ${aIdx + 1} w pytaniu nr ${nr}.`);
                } else {
                    setFieldError(input, '');
                }
                return val;
            });

            const checkedRadio = blok.querySelector('input[type="radio"]:checked');
            const poprawna = checkedRadio ? Number(checkedRadio.value) : 0;

            return { tresc, odpowiedzi, poprawna };
        });

        if (errors.length > 0) {
            return { valid: false, errors, firstInvalidEl };
        }

        return {
            valid: true,
            quiz: {
                id: slugifyId(tytul),
                tytul,
                kategoria: kategorie[0] || '',
                kategorie,
                opis,
                Pytania
            }
        };
    }

    przyciskDodaj.addEventListener('click', () => dodajBlokPytania(true));

    formularz.addEventListener('submit', async e => {
        e.preventDefault();
        clearStatus();

        const validation = zbierzIWalidujDaneQuizu();
        if (!validation.valid) {
            const listItems = validation.errors
                .slice(0, 8)
                .map(msg => `<li>${escapeHtml(msg)}</li>`)
                .join('');
            const moreCount = validation.errors.length - 8;
            const moreHtml = moreCount > 0 ? `<li>… oraz jeszcze ${moreCount} brakujących pól.</li>` : '';

            showStatus(
                'error',
                `
                    <strong>Uzupełnij brakujące pola formularza (${validation.errors.length}):</strong>
                    <ul class="form-status-list">${listItems}${moreHtml}</ul>
                `,
                false
            );

            if (validation.firstInvalidEl) {
                validation.firstInvalidEl.focus();
                validation.firstInvalidEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
            return;
        }

        przyciskZapisz.disabled = true;
        const originalText = przyciskZapisz.textContent;
        przyciskZapisz.textContent = 'Zapisywanie...';

        try {
            const result = await saveQuiz(validation.quiz);

            const testUrl = `rozwiaz-quiz.html?id=${encodeURIComponent(result.quiz.id)}&tryb=test`;
            const studyUrl = `rozwiaz-quiz.html?id=${encodeURIComponent(result.quiz.id)}&tryb=nauka`;

            showStatus('success', `
                <strong>Quiz „${escapeHtml(result.quiz.tytul)}” został utworzony i zapisany!</strong>
                <div style="margin-top:6px;">
                    Zapisano plik <code>quizy/${escapeHtml(result.fileName)}</code> — quiz jest już dostępny na stronie głównej.
                </div>
                <div class="form-status-actions">
                    <a href="${testUrl}" class="btn btn-primary">Rozwiąż teraz</a>
                    <a href="${studyUrl}" class="btn btn-secondary">Tryb Nauki</a>
                    <a href="index.html" class="btn btn-outline">Wróć do strony głównej</a>
                </div>
            `);
        } catch (err) {
            showStatus(
                'error',
                `<strong>Nie udało się zapisać quizu:</strong> ${escapeHtml(err.message)}`
            );
        } finally {
            przyciskZapisz.disabled = false;
            przyciskZapisz.textContent = originalText;
        }
    });

    // Dodaj pierwsze pytanie startowe
    dodajBlokPytania(false);
})();
