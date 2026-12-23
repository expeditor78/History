(function () {
  'use strict';

  var KEY = 'hist7.russia.v1';
  var NAMES = ['Не начато', 'Читаем', 'Повторить', 'Усвоено'];
  var LETTERS = 'АБВГДЕ';

  function isPlainObject(v) {
    return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  }

  function loadState() {
    var raw = null;
    try {
      raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    } catch (e) {
      raw = {};
    }
    var obj = isPlainObject(raw) ? raw : {};
    obj.st = isPlainObject(obj.st) ? obj.st : {};
    obj.quiz = isPlainObject(obj.quiz) ? obj.quiz : {};
    obj.craft = isPlainObject(obj.craft) ? obj.craft : {};
    obj.quest = isPlainObject(obj.quest) ? obj.quest : {};
    obj.ach = Array.isArray(obj.ach) ? obj.ach : [];
    return obj;
  }

  var S = loadState();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(S));
    } catch (e) {}
  }

  function clampStatus(v) {
    var n = parseInt(v, 10);
    return n >= 0 && n <= 3 ? n : 0;
  }

  function clearEl(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  // Безопасный рендер текста карточек: поддерживается только <b>...</b>
  function appendRichText(parent, text) {
    var str = String(text || '');
    var re = /<b>([\s\S]*?)<\/b>/g;
    var last = 0;
    var m;
    while ((m = re.exec(str)) !== null) {
      if (m.index > last) {
        parent.appendChild(document.createTextNode(str.slice(last, m.index)));
      }
      var b = document.createElement('b');
      b.appendChild(document.createTextNode(m[1]));
      parent.appendChild(b);
      last = re.lastIndex;
    }
    if (last < str.length) {
      parent.appendChild(document.createTextNode(str.slice(last)));
    }
  }

  function shuffleCopy(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function readJsonScript(id) {
    var node = document.getElementById(id);
    if (!node) return null;
    try {
      return JSON.parse(node.textContent || '{}');
    } catch (e) {
      return null;
    }
  }

  var lessonId = document.body ? (document.body.dataset.historyId || '') : '';

  // ========================
  // 1. ХАБ КУРСА (index.html)
  // ========================
  if (!lessonId) {
    var cards = [].slice.call(document.querySelectorAll('.card[data-r]'));
    var total = cards.length;
    var done = 0;
    var nextCard = null;

    cards.forEach(function (card) {
      var id = card.dataset.r;
      var s = clampStatus(S.st[id]);
      card.dataset.s = String(s);
      var badge = card.querySelector('.badge');
      if (badge) badge.textContent = NAMES[s];
      if (s === 3) {
        done++;
      } else if (!nextCard) {
        nextCard = card;
      }
    });

    var doneEl = document.getElementById('r-done');
    if (doneEl) doneEl.textContent = String(done);

    var doneTxt = document.getElementById('r-done-txt');
    if (doneTxt) doneTxt.textContent = String(done);

    var ratio = total ? done / total : 0;
    var ringEl = document.getElementById('r-ring');
    if (ringEl) {
      var circ = 232.48;
      ringEl.style.strokeDashoffset = String(circ * (1 - ratio));
    }

    var barEl = document.getElementById('r-bar');
    if (barEl) barEl.style.width = (ratio * 100) + '%';

    var contEl = document.getElementById('r-cont');
    if (contEl && total > 0) {
      if (nextCard) {
        var sNext = clampStatus(S.st[nextCard.dataset.r]);
        var cp = nextCard.querySelector('.cp');
        var ct = nextCard.querySelector('.ct');
        var m = cp ? cp.textContent.trim() : ((ct ? ct.textContent : '').match(/^(§\s*[\d–]+)/) || [''])[0];
        contEl.href = nextCard.getAttribute('href') || '01.html';
        contEl.textContent = (sNext ? 'Продолжить' : 'Начать') + (m ? ' ' + m : '') + ' →';
      } else {
        contEl.href = cards[0].getAttribute('href') || '01.html';
        contEl.textContent = 'Пройдено · Повторить →';
      }
    }

    var achBox = document.getElementById('r-ach');
    if (achBox) {
      var indexData = readJsonScript('russia-index-data');
      var known = Array.isArray(indexData) ? indexData : [];
      var byId = {};
      known.forEach(function (item) {
        if (item && item.id) byId[item.id] = item;
      });
      var seen = {};
      var earned = [];
      S.ach.forEach(function (aid) {
        if (aid && !seen[aid] && byId[aid]) {
          seen[aid] = true;
          earned.push(byId[aid]);
        }
      });
      if (earned.length > 0) {
        clearEl(achBox);
        var hdr = el('div', 'russia-ach-head', 'Достижения: ' + earned.length + (known.length ? ' из ' + known.length : ''));
        var list = el('div', 'russia-ach-list');
        earned.forEach(function (item) {
          var pill = el('a', 'russia-ach-pill');
          pill.href = item.href || '#';
          pill.title = item.label || item.title;
          pill.appendChild(el('span', 'russia-ach-ico', item.icon || '🏆'));
          pill.appendChild(el('span', 'russia-ach-title', item.title));
          list.appendChild(pill);
        });
        achBox.appendChild(hdr);
        achBox.appendChild(list);
        achBox.hidden = false;
      } else {
        achBox.hidden = true;
      }
    }
    return;
  }

  // ========================
  // 2. СТРАНИЦА УРОКА (XX.html)
  // ========================
  var stWrap = document.querySelector('.status[data-r]');
  var stBtn = document.getElementById('r-st');

  function paintStatus() {
    if (!stWrap || !stBtn) return;
    var s = clampStatus(S.st[lessonId]);
    stWrap.dataset.s = String(s);
    stBtn.textContent = NAMES[s];
  }

  if (stBtn) {
    stBtn.addEventListener('click', function () {
      S.st[lessonId] = (clampStatus(S.st[lessonId]) + 1) % 4;
      save();
      paintStatus();
    });
  }
  paintStatus();

  // Полоса прогресса чтения в шапке
  var progEl = document.getElementById('r-prog');
  if (progEl) {
    var rafPending = false;
    function updateProg() {
      rafPending = false;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.max(0, Math.min(100, (window.scrollY / max) * 100)) : 0;
      progEl.style.width = pct.toFixed(1) + '%';
    }
    window.addEventListener('scroll', function () {
      if (!rafPending) {
        rafPending = true;
        window.requestAnimationFrame(updateProg);
      }
    }, { passive: true });
    updateProg();
  }

  var data = readJsonScript('russia-lesson-data') || {};
  var sectionMeta = data.section_meta && typeof data.section_meta === 'object' ? data.section_meta : {};

  // --- Сторис-режим и синхронизация с brief-nav.js ---
  var navEl = document.getElementById('history-nav');
  var allBtn = document.getElementById('history-all');
  var selEl = document.getElementById('history-select');
  var prevBtn = document.getElementById('history-prev');
  var nextBtn = document.getElementById('history-next');
  var sections = [].slice.call(document.querySelectorAll('.history-part'));
  var storyControllers = [];

  sections.forEach(function (sec, idx) {
    var partIdx = sec.dataset.partIdx !== undefined ? sec.dataset.partIdx : String(idx);
    var meta = sectionMeta[partIdx];
    if (!meta || !Array.isArray(meta.cards) || meta.cards.length === 0) return;

    var cardsList = meta.cards;
    var state = {
      sec: sec,
      cards: cardsList,
      cardIdx: 0,
      expandedFull: false
    };

    var box = el('div', 'russia-story');
    var body = el('div', 'russia-story-body');
    var dots = el('div', 'story-dots');
    dots.setAttribute('role', 'tablist');
    dots.setAttribute('aria-label', 'Карточки пункта');

    var dotBtns = [];
    cardsList.forEach(function (_, cIdx) {
      var d = el('button', 'story-dot');
      d.type = 'button';
      d.setAttribute('aria-label', 'Карточка ' + (cIdx + 1) + ' из ' + cardsList.length);
      d.addEventListener('click', function () {
        state.cardIdx = cIdx;
        renderCard();
      });
      dotBtns.push(d);
      dots.appendChild(d);
    });

    var cardEl = el('div', 'story-card');
    var navRow = el('div', 'story-nav');
    var btnPrev = el('button', 'story-btn', '←');
    btnPrev.type = 'button';
    btnPrev.setAttribute('aria-label', 'Предыдущая карточка');
    var counter = el('span', 'story-counter');
    var btnNext = el('button', 'story-btn', '→');
    btnNext.type = 'button';
    btnNext.setAttribute('aria-label', 'Следующая карточка');

    btnPrev.addEventListener('click', function () {
      if (state.cardIdx > 0) {
        state.cardIdx--;
        renderCard();
      }
    });
    btnNext.addEventListener('click', function () {
      if (state.cardIdx < cardsList.length - 1) {
        state.cardIdx++;
        renderCard();
      }
    });

    navRow.appendChild(btnPrev);
    navRow.appendChild(counter);
    navRow.appendChild(btnNext);

    var swipeHint = el('p', 'story-swipe-hint', '← Свайпни карточку влево или вправо →');
    body.appendChild(dots);
    body.appendChild(cardEl);
    body.appendChild(navRow);
    if (cardsList.length > 1) body.appendChild(swipeHint);

    // Поддержка свайпа пальцем на телефоне
    var touchX = null;
    var touchY = null;
    cardEl.addEventListener('touchstart', function (e) {
      if (!e.touches || !e.touches.length) return;
      touchX = e.touches[0].clientX;
      touchY = e.touches[0].clientY;
    }, { passive: true });
    cardEl.addEventListener('touchend', function (e) {
      if (touchX === null || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - touchX;
      var dy = e.changedTouches[0].clientY - touchY;
      touchX = null;
      touchY = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0 && state.cardIdx < cardsList.length - 1) {
          state.cardIdx++;
          renderCard();
        } else if (dx > 0 && state.cardIdx > 0) {
          state.cardIdx--;
          renderCard();
        }
      }
    }, { passive: true });

    var toggleBtn = el('button', 'story-toggle', 'Показать полный текст пункта');
    toggleBtn.type = 'button';
    toggleBtn.addEventListener('click', function () {
      state.expandedFull = !state.expandedFull;
      syncStoryMode();
    });

    box.appendChild(body);
    box.appendChild(toggleBtn);

    function renderCard() {
      clearEl(cardEl);
      var p = el('p', 'story-card-p');
      appendRichText(p, cardsList[state.cardIdx]);
      cardEl.appendChild(p);
      counter.textContent = (state.cardIdx + 1) + ' / ' + cardsList.length;
      btnPrev.disabled = state.cardIdx === 0;
      btnNext.disabled = state.cardIdx === cardsList.length - 1;
      dotBtns.forEach(function (d, i) {
        d.classList.toggle('active', i === state.cardIdx);
        d.classList.toggle('done', i < state.cardIdx);
        d.setAttribute('aria-selected', i === state.cardIdx ? 'true' : 'false');
      });
    }

    // Вставляем строго после .russia-tldr (если есть) или после <h2> (<h2> всегда остаётся первым!)
    var tldrEl = sec.querySelector('.russia-tldr');
    var h2El = sec.querySelector('h2');
    var anchor = tldrEl || h2El;
    if (anchor && anchor.parentNode === sec) {
      sec.insertBefore(box, anchor.nextSibling);
    } else {
      sec.appendChild(box);
    }

    renderCard();
    state.box = box;
    state.body = body;
    state.toggleBtn = toggleBtn;
    storyControllers.push(state);
  });

  function syncStoryMode() {
    var navActive = navEl && !navEl.hidden;
    var isPointMode = Boolean(navActive && allBtn && allBtn.getAttribute('aria-pressed') === 'false');
    storyControllers.forEach(function (st) {
      if (!isPointMode) {
        st.sec.classList.remove('russia-story-on');
        st.box.hidden = true;
      } else if (st.expandedFull) {
        st.sec.classList.remove('russia-story-on');
        st.box.hidden = false;
        st.body.hidden = true;
        st.toggleBtn.textContent = 'Вернуться к карточкам';
      } else {
        st.sec.classList.add('russia-story-on');
        st.box.hidden = false;
        st.body.hidden = false;
        st.toggleBtn.textContent = 'Показать полный текст пункта';
      }
    });
  }

  if (storyControllers.length > 0) {
    if (allBtn) {
      allBtn.addEventListener('click', function () {
        setTimeout(syncStoryMode, 0);
      });
      if (typeof MutationObserver !== 'undefined') {
        new MutationObserver(syncStoryMode).observe(allBtn, {
          attributes: true,
          attributeFilter: ['aria-pressed']
        });
      }
    }
    if (navEl && typeof MutationObserver !== 'undefined') {
      new MutationObserver(syncStoryMode).observe(navEl, {
        attributes: true,
        attributeFilter: ['hidden']
      });
    }
    if (selEl) {
      selEl.addEventListener('change', function () {
        setTimeout(syncStoryMode, 0);
      });
    }
    if (prevBtn) {
      prevBtn.addEventListener('click', function () {
        setTimeout(syncStoryMode, 0);
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener('click', function () {
        setTimeout(syncStoryMode, 0);
      });
    }
    document.addEventListener('DOMContentLoaded', syncStoryMode);
    syncStoryMode();
  }

  // --- Инлайн-квиз и «Верю / Не верю» с анти-перебором ---
  var questions = [];
  var slots = [].slice.call(document.querySelectorAll('.russia-check-slot[data-part-idx]'));

  slots.forEach(function (slot) {
    var partIdx = slot.dataset.partIdx;
    var meta = sectionMeta[partIdx];
    if (!meta) return;

    if (meta.inline_quiz) {
      var qList = Array.isArray(meta.inline_quiz) ? meta.inline_quiz : [meta.inline_quiz];
      qList.forEach(function (iq) {
        if (!iq || !Array.isArray(iq.opts) || iq.opts.length === 0) return;
        var opts = iq.opts.map(function (txt, i) {
          return { label: String(txt), ok: i === iq.a };
        });
        questions.push({
          type: 'quiz',
          slot: slot,
          prompt: String(iq.q || ''),
          options: opts,
          baseOptions: opts.slice(),
          expl: String(iq.expl || ''),
          hadWrong: false,
          solved: false,
          firstTry: false
        });
      });
    }

    if (meta.true_false) {
      var tfList = Array.isArray(meta.true_false) ? meta.true_false : [meta.true_false];
      tfList.forEach(function (tf) {
        if (!tf) return;
        var truth = Boolean(tf.truth);
        var tfOpts = [
          { label: 'Верю', ok: truth === true },
          { label: 'Не верю', ok: truth === false }
        ];
        questions.push({
          type: 'tf',
          slot: slot,
          prompt: String(tf.stmt || ''),
          options: tfOpts,
          baseOptions: tfOpts.slice(),
          expl: String(tf.expl || ''),
          hadWrong: false,
          solved: false,
          firstTry: false
        });
      });
    }
  });

  var solvedCount = 0;
  var firstTryOk = 0;
  var anyAttempted = false;
  var craftDone = Boolean(S.craft[lessonId]);
  var questDone = Boolean(S.quest[lessonId]);

  var achBanner = document.getElementById('r-lesson-ach');
  var craftSlot = document.getElementById('russia-craft-slot');
  var questSlot = document.getElementById('russia-quest-slot');

  function showAchievementBanner(isNew) {
    if (!achBanner || !data.achievement || !data.achievement.id) return;
    clearEl(achBanner);
    achBanner.classList.toggle('is-new', Boolean(isNew));
    achBanner.appendChild(el('span', 'russia-ach-ico', data.achievement.icon || '🏆'));
    var txtWrap = el('div', 'russia-lesson-ach-txt');
    txtWrap.appendChild(el('strong', '', isNew ? 'Достижение открыто: ' + (data.achievement.title || '') : 'Достижение получено: ' + (data.achievement.title || '')));
    achBanner.appendChild(txtWrap);
    achBanner.hidden = false;
  }

  function checkAchievement(notifyNew) {
    var hasInteractive = questions.length > 0 || Boolean(data.craft) || Boolean(data.quest);

    var quizPassed = true;
    if (questions.length > 0) {
      var curPassed = solvedCount === questions.length && (firstTryOk / questions.length) >= 0.7;
      var savedQ = S.quiz[lessonId];
      var savedPassed = Boolean(savedQ && savedQ.total > 0 && savedQ.ok === savedQ.total && (savedQ.firstTryOk / savedQ.total) >= 0.7);
      quizPassed = curPassed || savedPassed;
    }

    var craftPassed = data.craft ? Boolean(craftDone || S.craft[lessonId]) : true;
    var questPassed = data.quest ? Boolean(questDone || S.quest[lessonId]) : true;
    var allDone = quizPassed && craftPassed && questPassed;

    if (notifyNew && hasInteractive) {
      if (allDone) {
        if (clampStatus(S.st[lessonId]) !== 3) {
          S.st[lessonId] = 3;
          paintStatus();
          save();
        }
      } else if (clampStatus(S.st[lessonId]) === 0) {
        S.st[lessonId] = 1;
        paintStatus();
        save();
      }
    }

    if (!data.achievement || !data.achievement.id) return;
    var achId = data.achievement.id;

    if (allDone) {
      var isNew = S.ach.indexOf(achId) === -1;
      if (isNew) {
        S.ach.push(achId);
        save();
      }
      showAchievementBanner(isNew && notifyNew);
    } else if (S.ach.indexOf(achId) !== -1) {
      showAchievementBanner(false);
    }
  }

  // Сводка квиза и кнопка «Пройти заново»
  var quizSummaryEl = null;
  var quizSummaryTxt = null;
  var quizRetryBtn = null;

  if (questions.length > 0) {
    quizSummaryEl = el('div', 'russia-quiz-summary');
    quizSummaryTxt = el('div', 'russia-quiz-score');
    quizRetryBtn = el('button', 'btn ghost russia-quiz-retry', 'Пройти заново');
    quizRetryBtn.type = 'button';
    quizSummaryEl.appendChild(quizSummaryTxt);
    quizSummaryEl.appendChild(quizRetryBtn);

    if (craftSlot && craftSlot.parentNode) {
      craftSlot.parentNode.insertBefore(quizSummaryEl, craftSlot);
    } else if (navEl && navEl.parentNode) {
      navEl.parentNode.appendChild(quizSummaryEl);
    }
  }

  function updateQuizSummary() {
    if (!quizSummaryTxt) return;
    var total = questions.length;
    quizSummaryTxt.classList.remove('done', 'warn');

    if (solvedCount === 0 && !anyAttempted) {
      var prevQ = S.quiz[lessonId];
      if (prevQ && prevQ.total) {
        quizSummaryTxt.textContent = 'Вопросы урока (' + total + '): прошлый результат — ' + prevQ.firstTryOk + ' из ' + prevQ.total + ' с первой попытки.';
      } else {
        quizSummaryTxt.textContent = 'Самопроверка по пунктам: ответь на ' + total + ' ' + (total === 1 ? 'вопрос' : total < 5 ? 'вопроса' : 'вопросов') + ' (для ачивки нужно ≥ 70% с первой попытки).';
      }
      return;
    }

    if (solvedCount < total) {
      quizSummaryTxt.textContent = 'Отвечено: ' + solvedCount + ' из ' + total + ' · с первой попытки: ' + firstTryOk;
      return;
    }

    var pct = Math.round((firstTryOk / total) * 100);
    if (firstTryOk / total >= 0.7) {
      quizSummaryTxt.classList.add('done');
      quizSummaryTxt.textContent = 'Итог: ' + firstTryOk + ' из ' + total + ' с первой попытки (' + pct + '%) 🎉';
    } else {
      quizSummaryTxt.classList.add('warn');
      quizSummaryTxt.textContent = 'Итог: ' + firstTryOk + ' из ' + total + ' с первой попытки (' + pct + '%) — для ачивки нужно ≥ 70%, попробуй снова!';
    }
  }

  function renderQuestions() {
    slots.forEach(clearEl);
    questions.forEach(function (q, qIndex) {
      var card = el('div', 'russia-check ' + (q.type === 'quiz' ? 'russia-quiz' : 'russia-tf'));
      var tag = el('span', 'russia-check-tag', q.type === 'quiz' ? 'Мини-квиз' : 'Верю / Не верю');
      var qt = el('p', 'qt');
      qt.appendChild(el('span', 'qn', String(qIndex + 1)));
      qt.appendChild(document.createTextNode(q.prompt));

      var optsWrap = el('div', 'opts');
      var statusNote = el('p', 'russia-check-status');
      statusNote.hidden = true;
      var explEl = el('p', 'expl', q.expl);
      explEl.hidden = true;

      var optBtns = [];
      q.options.forEach(function (opt, oIdx) {
        var b = el('button', 'opt');
        b.type = 'button';
        if (q.type === 'quiz') {
          b.appendChild(el('b', '', LETTERS[oIdx] || String(oIdx + 1)));
        }
        b.appendChild(document.createTextNode(opt.label));
        b.addEventListener('click', function () {
          if (q.solved || b.disabled) return;
          anyAttempted = true;
          if (opt.ok) {
            b.classList.add('ok');
            optBtns.forEach(function (other) { other.disabled = true; });
            q.solved = true;
            solvedCount++;
            if (!q.hadWrong) {
              q.firstTry = true;
              firstTryOk++;
              statusNote.textContent = '✓ Верно с первой попытки!';
              statusNote.className = 'russia-check-status ok';
            } else {
              statusNote.textContent = '✓ Верно (ответ найден не с первой попытки).';
              statusNote.className = 'russia-check-status hint';
            }
            statusNote.hidden = false;
            if (q.expl) explEl.hidden = false;

            if (solvedCount === questions.length) {
              S.quiz[lessonId] = {
                ok: solvedCount,
                total: questions.length,
                firstTryOk: firstTryOk
              };
              save();
              checkAchievement(true);
            }
            updateQuizSummary();
          } else {
            q.hadWrong = true;
            b.classList.add('bad');
            b.disabled = true;
            statusNote.textContent = 'Неверно — попробуй другой вариант.';
            statusNote.className = 'russia-check-status bad';
            statusNote.hidden = false;
            updateQuizSummary();
          }
        });
        optBtns.push(b);
        optsWrap.appendChild(b);
      });

      card.appendChild(tag);
      card.appendChild(qt);
      card.appendChild(optsWrap);
      card.appendChild(statusNote);
      if (q.expl) card.appendChild(explEl);
      q.slot.appendChild(card);
    });
    updateQuizSummary();
  }

  if (questions.length > 0) {
    renderQuestions();
    if (quizRetryBtn) {
      quizRetryBtn.addEventListener('click', function () {
        solvedCount = 0;
        firstTryOk = 0;
        anyAttempted = false;
        questions.forEach(function (q) {
          q.hadWrong = false;
          q.solved = false;
          q.firstTry = false;
          if (q.type === 'quiz') {
            q.options = shuffleCopy(q.baseOptions);
          }
        });
        renderQuestions();
      });
    }
  }

  // --- Верстак эпохи (craft) ---
  if (craftSlot && data.craft && Array.isArray(data.craft.items)) {
    (function initCraft(craft) {
      function renderCraft() {
        clearEl(craftSlot);
        var box = el('section', 'russia-craft');
        box.appendChild(el('h3', '', '🛠️ ' + (craft.title || 'Верстак эпохи')));
        if (craft.goal) box.appendChild(el('p', 'russia-craft-goal', craft.goal));

        var items = craft.items;
        var needOk = items.filter(function (it) { return Boolean(it && it.ok); }).length;
        var pickedOk = 0;
        var finished = false;

        var counterEl = el('p', 'russia-craft-count', 'Выбрано верных элементов: 0 из ' + needOk);
        var fbEl = el('p', 'russia-craft-fb');
        fbEl.hidden = true;
        var rewardEl = el('div', 'russia-craft-reward');
        rewardEl.hidden = true;
        var grid = el('div', 'craft-items');
        var btns = [];

        items.forEach(function (item) {
          if (!item) return;
          var btn = el('button', 'craft-item', item.label || '');
          btn.type = 'button';
          btn.addEventListener('click', function () {
            if (finished || btn.disabled) return;
            btn.disabled = true;
            if (item.ok) {
              btn.classList.add('ok');
              pickedOk++;
              counterEl.textContent = 'Выбрано верных элементов: ' + pickedOk + ' из ' + needOk;
              fbEl.textContent = item.why ? ('✓ ' + item.why) : '✓ Верно! Элемент добавлен в сборку.';
              fbEl.className = 'russia-craft-fb ok';
              fbEl.hidden = false;
              if (pickedOk >= needOk) {
                finished = true;
                btns.forEach(function (b) { b.disabled = true; });
                rewardEl.textContent = '🏆 ' + (craft.reward || 'Сборка завершена!');
                rewardEl.hidden = false;
                craftDone = true;
                S.craft[lessonId] = true;
                save();
                checkAchievement(true);
              }
            } else {
              btn.classList.add('bad');
              fbEl.textContent = '✕ ' + (item.why || 'Этот элемент не подходит для данной задачи.');
              fbEl.className = 'russia-craft-fb bad';
              fbEl.hidden = false;
            }
          });
          btns.push(btn);
          grid.appendChild(btn);
        });

        var resetBtn = el('button', 'btn ghost russia-craft-reset', 'Сбросить верстак');
        resetBtn.type = 'button';
        resetBtn.addEventListener('click', renderCraft);

        box.appendChild(counterEl);
        box.appendChild(grid);
        box.appendChild(fbEl);
        box.appendChild(rewardEl);
        box.appendChild(resetBtn);
        craftSlot.appendChild(box);
      }

      renderCraft();
    })(data.craft);
  }

  // --- Ветвящийся квест (quest) ---
  if (questSlot && data.quest && data.quest.nodes) {
    (function initQuest(quest) {
      var nodes = quest.nodes;
      var startId = quest.start || 's1';
      var currentId = startId;
      var history = [];

      function renderQuest() {
        clearEl(questSlot);
        var box = el('section', 'russia-quest');
        box.appendChild(el('h3', '', '🧭 ' + (quest.title || 'Исторический мини-квест')));

        var node = nodes[currentId];
        if (!node) return;

        var stepEl = el('p', 'quest-step', 'Шаг ' + (history.length + 1));
        var textEl = el('p', 'quest-text', node.text || '');
        box.appendChild(stepEl);
        box.appendChild(textEl);

        if (Array.isArray(node.choices) && node.choices.length > 0) {
          var choicesWrap = el('div', 'quest-choices');
          node.choices.forEach(function (ch) {
            var btn = el('button', 'quest-choice', ch.label || '');
            btn.type = 'button';
            btn.addEventListener('click', function () {
              if (ch.next && nodes[ch.next]) {
                history.push(currentId);
                currentId = ch.next;
                renderQuest();
              }
            });
            choicesWrap.appendChild(btn);
          });
          box.appendChild(choicesWrap);
        } else {
          var isWin = Boolean(node.win);
          var resEl = el('div', 'russia-quest-res ' + (isWin ? 'ok' : 'bad'), isWin ? '🎉 Исторически верное решение!' : '⚠️ Неудачный исход. Попробуй другое решение.');
          box.appendChild(resEl);

          var actions = el('div', 'quest-actions');
          if (!isWin) {
            var retryStep = el('button', 'btn ghost', 'Попробовать другой ход');
            retryStep.type = 'button';
            retryStep.addEventListener('click', function () {
              currentId = history.length ? history.pop() : startId;
              renderQuest();
            });
            actions.appendChild(retryStep);
          } else {
            questDone = true;
            S.quest[lessonId] = true;
            save();
            checkAchievement(true);
            var replayBtn = el('button', 'btn ghost', 'Пройти квест заново');
            replayBtn.type = 'button';
            replayBtn.addEventListener('click', function () {
              history = [];
              currentId = startId;
              renderQuest();
            });
            actions.appendChild(replayBtn);
          }
          box.appendChild(actions);
        }

        questSlot.appendChild(box);
      }

      renderQuest();
    })(data.quest);
  }

  // Проверим ачивку при загрузке (если уже получена ранее)
  checkAchievement(false);
})();
