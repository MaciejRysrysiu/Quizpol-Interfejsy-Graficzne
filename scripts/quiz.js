/* =========================================================
   QuizPol — Rozwiązywanie quizu (Tryb Testu i Tryb Nauki)
   ========================================================= */

(function () {
    const { escapeHtml, loadQuizById, saveAttempt, initNavigation } = window.QuizPol;

    initNavigation({ activePage: 'quiz' });

    const root = document.getElementById('quiz-root');
    const params = new URLSearchParams(window.location.search);
    const quizId = params.get('id') || '';
    let mode = params.get('tryb') === 'nauka' ? 'nauka' : 'test';

    const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'];

    let quiz = null;
    let activeQuestions = [];
    let currentIndex = 0;
    let userAnswers = []; // wybrany indeks lub null
    let finished = false;

    function startSession(questionsSubset = null) {
        activeQuestions = questionsSubset ? questionsSubset.slice() : quiz.Pytania.slice();
        currentIndex = 0;
        userAnswers = new Array(activeQuestions.length).fill(null);
        finished = false;
        renderQuestionView();
    }

    function renderNotFound() {
        root.innerHTML = `
            <div class="empty-state">
                <h3>Nie znaleziono quizu</h3>
                <p>Wybrany quiz nie istnieje lub nie udało się odczytać pliku JSON.</p>
                <a href="index.html" class="btn btn-primary">Wróć do strony głównej</a>
            </div>
        `;
    }

    function renderQuestionView() {
        const total = activeQuestions.length;
        const currentQ = activeQuestions[currentIndex];
        const chosen = userAnswers[currentIndex];
        const isStudy = mode === 'nauka';
        const isAnswered = chosen !== null;
        const answeredCount = userAnswers.filter(a => a !== null).length;
        const progressPercent = Math.round(((currentIndex + 1) / total) * 100);

        const switchTarget = isStudy ? 'test' : 'nauka';
        const switchLabel = isStudy ? 'Przełącz na Rozwiąż (Test)' : 'Przełącz na Tryb Nauki';

        let feedbackHtml = '';
        if (isStudy && isAnswered) {
            const isRight = chosen === currentQ.poprawna;
            feedbackHtml = `
                <div class="study-feedback visible ${isRight ? 'correct' : 'wrong'}">
                    ${isRight
                        ? '✓ Świetnie! To jest poprawna odpowiedź.'
                        : `✕ Błędna odpowiedź. Poprawna odpowiedź to: „${escapeHtml(currentQ.odpowiedzi[currentQ.poprawna])}”.`}
                </div>
            `;
        }

        const isLast = currentIndex === total - 1;
        const nextBtnLabel = isLast
            ? (isStudy ? 'Zobacz podsumowanie' : 'Zakończ i sprawdź wynik')
            : 'Następne pytanie →';

        root.innerHTML = `
            <section class="quiz-runner-header">
                <div class="runner-top-row">
                    <div>
                        <h1 class="runner-title">${escapeHtml(quiz.tytul)}</h1>
                        ${quiz.opis ? `<p class="quiz-card-desc" style="margin-top:4px;">${escapeHtml(quiz.opis)}</p>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
                        <span class="mode-badge ${mode}">${isStudy ? 'Tryb Nauki' : 'Tryb: Rozwiąż'}</span>
                        <a href="rozwiaz-quiz.html?id=${encodeURIComponent(quiz.id)}&tryb=${switchTarget}" class="btn btn-outline" style="padding:7px 12px; font-size:0.85rem;">${switchLabel}</a>
                    </div>
                </div>

                <div class="progress-meta">
                    <span>Pytanie ${currentIndex + 1} z ${total}</span>
                    <span>Udzielono odpowiedzi: ${answeredCount}/${total}</span>
                </div>
                <div class="progress-track">
                    <div class="progress-fill ${mode}" style="width: ${progressPercent}%"></div>
                </div>

                <div class="question-dots" aria-label="Nawigacja po pytaniach">
                    ${activeQuestions.map((q, idx) => {
                        const ans = userAnswers[idx];
                        let cls = 'q-dot';
                        if (idx === currentIndex) cls += ' current';
                        if (ans !== null) {
                            if (isStudy) {
                                cls += ans === q.poprawna ? ' correct' : ' wrong';
                            } else {
                                cls += ' answered';
                            }
                        }
                        return `<button type="button" class="${cls}" data-jump="${idx}" title="Przejdź do pytania ${idx + 1}">${idx + 1}</button>`;
                    }).join('')}
                </div>
            </section>

            <section class="question-stage">
                <h2 class="stage-question-text">${escapeHtml(currentQ.tresc)}</h2>

                <div class="answers-grid">
                    ${currentQ.odpowiedzi.map((ansText, idx) => {
                        let optionClass = 'answer-option';
                        const disabled = isStudy && isAnswered;

                        if (isStudy && isAnswered) {
                            if (idx === currentQ.poprawna) {
                                optionClass += ' correct';
                            } else if (idx === chosen) {
                                optionClass += ' wrong';
                            }
                        } else if (idx === chosen) {
                            optionClass += ' selected';
                        }

                        return `
                            <button
                                type="button"
                                class="${optionClass}"
                                data-answer="${idx}"
                                ${disabled ? 'disabled' : ''}
                            >
                                <span class="answer-letter">${LETTERS[idx] || idx + 1}</span>
                                <span>${escapeHtml(ansText)}</span>
                            </button>
                        `;
                    }).join('')}
                </div>

                ${feedbackHtml}

                <div class="stage-controls">
                    <div style="display:flex; gap:10px; flex-wrap:wrap;">
                        <a href="index.html" class="btn btn-ghost">← Lista quizów</a>
                        ${currentIndex > 0 ? '<button type="button" id="btn-prev" class="btn btn-outline">← Poprzednie</button>' : ''}
                    </div>
                    <button type="button" id="btn-next" class="btn ${isStudy ? 'btn-secondary' : 'btn-primary'}">
                        ${nextBtnLabel}
                    </button>
                </div>
            </section>
        `;

        root.querySelectorAll('.answer-option').forEach(btn => {
            btn.addEventListener('click', () => {
                const idx = Number(btn.dataset.answer);
                if (isStudy && userAnswers[currentIndex] !== null) return;
                userAnswers[currentIndex] = idx;
                renderQuestionView();
            });
        });

        root.querySelectorAll('.q-dot').forEach(dot => {
            dot.addEventListener('click', () => {
                currentIndex = Number(dot.dataset.jump);
                renderQuestionView();
            });
        });

        const prevBtn = document.getElementById('btn-prev');
        if (prevBtn) {
            prevBtn.addEventListener('click', () => {
                if (currentIndex > 0) {
                    currentIndex--;
                    renderQuestionView();
                }
            });
        }

        const nextBtn = document.getElementById('btn-next');
        nextBtn.addEventListener('click', () => {
            if (!isLast) {
                currentIndex++;
                renderQuestionView();
            } else {
                finishQuiz();
            }
        });
    }

    function finishQuiz() {
        finished = true;
        const total = activeQuestions.length;
        let score = 0;
        const missedQuestions = [];

        activeQuestions.forEach((q, idx) => {
            if (userAnswers[idx] === q.poprawna) {
                score++;
            } else {
                missedQuestions.push(q);
            }
        });

        const percent = total > 0 ? Math.round((score / total) * 100) : 0;

        saveAttempt({
            quizId: quiz.id,
            tytul: quiz.tytul,
            mode,
            score,
            total,
            percent
        });

        let message = 'Świetna robota!';
        if (percent === 100) message = 'Perfekcyjny wynik! Wszystkie odpowiedzi poprawne!';
        else if (percent >= 80) message = 'Bardzo dobry wynik!';
        else if (percent >= 50) message = 'Niezły wynik — jeszcze chwila powtórki i będzie 100%!';
        else message = 'Warto powtórzyć materiał w Trybie Nauki!';

        root.innerHTML = `
            <section class="summary-card">
                <div class="summary-hero">
                    <div class="score-circle">
                        <span class="score-percent">${percent}%</span>
                        <span class="score-fraction">${score} / ${total}</span>
                    </div>
                    <h1 style="margin:0 0 6px 0;">${escapeHtml(quiz.tytul)}</h1>
                    <p style="margin:0; color:var(--text-secondary); font-weight:600;">${message}</p>

                    <div class="summary-actions">
                        <button type="button" id="btn-retry-all" class="btn btn-primary">Rozwiąż ponownie</button>
                        ${missedQuestions.length > 0 ? `
                            <button type="button" id="btn-retry-missed" class="btn btn-secondary">
                                Powtórz błędne (${missedQuestions.length})
                            </button>
                        ` : ''}
                        <a href="index.html" class="btn btn-outline">Powrót do listy quizów</a>
                    </div>
                </div>

                <h2 style="margin:0 0 14px 0; font-size:1.15rem;">Podsumowanie odpowiedzi</h2>
                <div class="review-list">
                    ${activeQuestions.map((q, idx) => {
                        const chosen = userAnswers[idx];
                        const isRight = chosen === q.poprawna;
                        const chosenText = chosen !== null ? q.odpowiedzi[chosen] : 'Brak odpowiedzi';
                        const correctText = q.odpowiedzi[q.poprawna];

                        return `
                            <div class="review-item ${isRight ? 'correct' : 'wrong'}">
                                <p class="review-q">${idx + 1}. ${escapeHtml(q.tresc)}</p>
                                <div class="review-answers">
                                    <div>
                                        Twoja odpowiedź:
                                        <span class="${isRight ? 'text-success' : 'text-danger'}">
                                            ${isRight ? '✓' : '✕'} ${escapeHtml(chosenText)}
                                        </span>
                                    </div>
                                    ${!isRight ? `
                                        <div>
                                            Poprawna odpowiedź:
                                            <span class="text-success">✓ ${escapeHtml(correctText)}</span>
                                        </div>
                                    ` : ''}
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </section>
        `;

        document.getElementById('btn-retry-all').addEventListener('click', () => startSession());

        const retryMissedBtn = document.getElementById('btn-retry-missed');
        if (retryMissedBtn) {
            retryMissedBtn.addEventListener('click', () => {
                mode = 'nauka';
                startSession(missedQuestions);
            });
        }
    }

    // Skróty klawiszowe (1-4 wybór odpowiedzi, Enter następne pytanie)
    document.addEventListener('keydown', e => {
        if (!quiz || finished) return;
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

        const keyNum = Number(e.key);
        if (keyNum >= 1 && keyNum <= 6) {
            const q = activeQuestions[currentIndex];
            if (q && keyNum <= q.odpowiedzi.length) {
                if (mode === 'nauka' && userAnswers[currentIndex] !== null) return;
                userAnswers[currentIndex] = keyNum - 1;
                renderQuestionView();
            }
        } else if (e.key === 'Enter') {
            const nextBtn = document.getElementById('btn-next');
            if (nextBtn) nextBtn.click();
        }
    });

    async function init() {
        quiz = await loadQuizById(quizId);
        if (!quiz) {
            renderNotFound();
            return;
        }
        document.title = `QuizPol — ${quiz.tytul}`;
        startSession();
    }

    init();
})();
