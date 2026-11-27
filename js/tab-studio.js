(function () {
  function initStudioTab() {
    const D = window.MorseData;
    const Audio = window.MorseAudio;

    // Mode switching inside Tab 4
    const modeButtons = document.querySelectorAll("[data-studio-mode]");
    const studioViews = document.querySelectorAll(".studio-view");
    let activeStudioMode = "write";

    function setStudioMode(mode) {
      activeStudioMode = mode;
      Audio.stopAll();
      modeButtons.forEach((b) => b.classList.toggle("active", b.dataset.studioMode === mode));
      studioViews.forEach((v) => v.classList.toggle("active", v.id === `studio-view-${mode}`));
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener("click", () => setStudioMode(btn.dataset.studioMode));
    });

    // =========================================================
    // SUBMODO 1: ESCREVER & TRADUZIR + MANIPULADOR TELEGRÁFICO
    // =========================================================
    const plainInput = document.getElementById("plain-text-input");
    const morseInput = document.getElementById("morse-code-input");
    const accentNote = document.getElementById("accent-note");
    const tokenStrip = document.getElementById("studio-token-strip");
    const playBtn = document.getElementById("studio-play-btn");
    const stopBtn = document.getElementById("studio-stop-btn");
    const playbackStatus = document.getElementById("studio-playback-status");
    const oscCanvas = document.getElementById("oscilloscope-canvas");

    Audio.startOscilloscope(oscCanvas);

    function renderTokenStrip(morseStr) {
      if (!tokenStrip) return;
      tokenStrip.innerHTML = "";
      const clean = String(morseStr || "").trim();
      if (!clean) return;
      const tokens = clean.split(/\s+/);
      tokens.forEach((tok, idx) => {
        const pill = document.createElement("span");
        pill.className = "token-pill";
        pill.dataset.tokenIdx = String(idx);
        if (tok === "/") {
          pill.textContent = "/ (espaço)";
        } else {
          const decoded = D.REVERSE_DICT[tok] || "?";
          pill.textContent = `${decoded} (${tok})`;
        }
        tokenStrip.appendChild(pill);
      });
    }

    function syncFromPlain() {
      const val = plainInput?.value || "";
      const info = D.hasAccentsOrUnsupported(val);
      if (accentNote) {
        if (info.unsupported.length > 0) {
          accentNote.textContent = `Símbolos sem equivalente padrão ignorados: ${info.unsupported.join(", ")}.`;
        } else if (info.hasDiacritics) {
          accentNote.textContent = "Acentos convertidos automaticamente para o padrão internacional (ex: Á → A, Ç → C).";
        } else {
          accentNote.textContent = "Acentos são convertidos automaticamente para o padrão internacional (ex: Á → A, Ç → C).";
        }
      }
      const morse = D.textToMorse(val);
      if (morseInput) morseInput.value = morse;
      renderTokenStrip(morse);
    }

    function syncFromMorse() {
      const morse = morseInput?.value || "";
      const decoded = D.morseToText(morse);
      if (plainInput) plainInput.value = decoded;
      renderTokenStrip(morse);
    }

    plainInput?.addEventListener("input", syncFromPlain);
    morseInput?.addEventListener("input", syncFromMorse);

    document.getElementById("clear-text-btn")?.addEventListener("click", () => {
      if (plainInput) plainInput.value = "";
      if (morseInput) morseInput.value = "";
      renderTokenStrip("");
    });

    document.getElementById("clear-morse-btn")?.addEventListener("click", () => {
      if (plainInput) plainInput.value = "";
      if (morseInput) morseInput.value = "";
      keyerBuffer = "";
      updateKeyerBufferUI();
      renderTokenStrip("");
    });

    document.getElementById("copy-morse-btn")?.addEventListener("click", async () => {
      const text = morseInput?.value || "";
      if (!text) return;
      try {
        await navigator.clipboard.writeText(text);
        if (playbackStatus) playbackStatus.textContent = "Código Morse copiado!";
      } catch (_) {
        if (playbackStatus) playbackStatus.textContent = "Selecione e copie manualmente (Ctrl+C).";
      }
    });

    playBtn?.addEventListener("click", () => {
      const morse = morseInput?.value || "";
      if (!morse.trim()) return;
      playBtn.disabled = true;
      if (stopBtn) stopBtn.disabled = false;
      if (playbackStatus) playbackStatus.textContent = "Transmitindo...";

      const pills = tokenStrip ? [...tokenStrip.querySelectorAll(".token-pill")] : [];
      Audio.playMorse(morse, {
        onTokenStart: (idx) => {
          pills.forEach((p) => p.classList.remove("active"));
          if (pills[idx]) pills[idx].classList.add("active");
        },
        onDone: () => {
          pills.forEach((p) => p.classList.remove("active"));
          playBtn.disabled = false;
          if (stopBtn) stopBtn.disabled = true;
          if (playbackStatus) playbackStatus.textContent = "Transmissão concluída.";
        }
      });
    });

    stopBtn?.addEventListener("click", () => {
      Audio.stopAll();
      if (playBtn) playBtn.disabled = false;
      stopBtn.disabled = true;
      if (playbackStatus) playbackStatus.textContent = "Transmissão interrompida.";
      tokenStrip?.querySelectorAll(".token-pill").forEach((p) => p.classList.remove("active"));
    });

    renderTokenStrip(morseInput?.value || "");

    // --- Manipulador Telegráfico (Chave Morse) ---
    const keyBtn = document.getElementById("telegraph-key-btn");
    const autoSpaceChk = document.getElementById("keyer-auto-space");
    const keyerBufferEl = document.getElementById("keyer-current-symbols");
    const keyerGuessEl = document.getElementById("keyer-live-guess");
    const pauseFillEl = document.getElementById("keyer-pause-fill");
    const pauseLabelEl = document.getElementById("keyer-pause-label");

    let keyDownAt = 0;
    let isKeyPressed = false;
    let keyerBuffer = "";
    let pauseRAF = null;
    let lastReleaseAt = 0;
    let letterCommitted = false;
    let wordCommitted = false;

    function updateKeyerBufferUI() {
      if (keyerBufferEl) keyerBufferEl.textContent = keyerBuffer || "—";
      if (keyerGuessEl) {
        if (!keyerBuffer) {
          keyerGuessEl.textContent = "";
        } else {
          const match = D.REVERSE_DICT[keyerBuffer];
          keyerGuessEl.textContent = match ? `→ ${match}` : "→ ?";
        }
      }
    }

    function appendSymbolToMorse(sym) {
      if (!morseInput) return;
      const cur = morseInput.value;
      const needsSeparator = keyerBuffer === "" && cur.trim().length > 0 && !/\s$/.test(cur);
      morseInput.value = (needsSeparator ? cur + " " : cur) + sym;
      keyerBuffer += sym;
      updateKeyerBufferUI();
      syncFromMorse();
    }

    function commitLetterSpace() {
      if (!morseInput) return;
      const cur = morseInput.value;
      if (cur && !cur.endsWith(" ") && !cur.endsWith("/")) {
        morseInput.value = cur + " ";
      }
      keyerBuffer = "";
      updateKeyerBufferUI();
      syncFromMorse();
    }

    function commitWordSlash() {
      if (!morseInput) return;
      let cur = morseInput.value.trimEnd();
      if (cur && !cur.endsWith("/")) {
        morseInput.value = cur + " / ";
      }
      keyerBuffer = "";
      updateKeyerBufferUI();
      syncFromMorse();
    }

    function startPauseMonitor() {
      if (pauseRAF) cancelAnimationFrame(pauseRAF);
      if (!autoSpaceChk?.checked) {
        if (pauseFillEl) pauseFillEl.style.width = "0%";
        return;
      }

      const unitMs = Audio.getUnitMs();
      const letterGapMs = Math.max(340, unitMs * 3.8);
      const wordGapMs = Math.max(780, unitMs * 8.2);

      const tick = () => {
        if (isKeyPressed || !lastReleaseAt) return;
        const elapsed = performance.now() - lastReleaseAt;
        const pct = Math.min(100, (elapsed / wordGapMs) * 100);
        if (pauseFillEl) pauseFillEl.style.width = `${pct}%`;

        if (elapsed >= letterGapMs && !letterCommitted) {
          letterCommitted = true;
          commitLetterSpace();
          if (pauseLabelEl) pauseLabelEl.textContent = "Letra fechada — continue para nova palavra";
        }
        if (elapsed >= wordGapMs && !wordCommitted) {
          wordCommitted = true;
          commitWordSlash();
          if (pauseLabelEl) pauseLabelEl.textContent = "Nova palavra (/)";
          if (pauseFillEl) pauseFillEl.style.width = "0%";
          return;
        }
        pauseRAF = requestAnimationFrame(tick);
      };
      if (pauseLabelEl) pauseLabelEl.textContent = "Aguardando próxima batida...";
      pauseRAF = requestAnimationFrame(tick);
    }

    function pressTelegraphKey() {
      if (isKeyPressed) return;
      isKeyPressed = true;
      if (pauseRAF) cancelAnimationFrame(pauseRAF);
      if (pauseFillEl) pauseFillEl.style.width = "0%";
      keyDownAt = performance.now();
      keyBtn?.classList.add("pressed");
      Audio.startManualTone();
    }

    function releaseTelegraphKey() {
      if (!isKeyPressed) return;
      isKeyPressed = false;
      keyBtn?.classList.remove("pressed");
      Audio.stopManualTone();

      const heldMs = performance.now() - keyDownAt;
      const ditDahThreshold = Math.max(150, Audio.getUnitMs() * 2.1);
      const sym = heldMs < ditDahThreshold ? "." : "-";
      appendSymbolToMorse(sym);

      lastReleaseAt = performance.now();
      letterCommitted = false;
      wordCommitted = false;
      startPauseMonitor();
    }

    keyBtn?.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      pressTelegraphKey();
    });
    window.addEventListener("pointerup", releaseTelegraphKey);
    window.addEventListener("pointercancel", releaseTelegraphKey);

    document.getElementById("keyer-insert-dit")?.addEventListener("click", () => {
      appendSymbolToMorse(".");
      Audio.playMorse(".");
    });
    document.getElementById("keyer-insert-dah")?.addEventListener("click", () => {
      appendSymbolToMorse("-");
      Audio.playMorse("-");
    });
    document.getElementById("keyer-next-letter")?.addEventListener("click", commitLetterSpace);
    document.getElementById("keyer-next-word")?.addEventListener("click", commitWordSlash);
    document.getElementById("keyer-backspace")?.addEventListener("click", () => {
      if (!morseInput) return;
      morseInput.value = morseInput.value.replace(/\s*\/\s*$/, " ").slice(0, -1);
      const parts = morseInput.value.split(/\s+/);
      const last = parts[parts.length - 1] || "";
      keyerBuffer = last === "/" ? "" : last;
      updateKeyerBufferUI();
      syncFromMorse();
    });

    // =========================================================
    // SUBMODO 2: TENTAR ENTENDER (DECIFRAR)
    // =========================================================
    const diffSelect = document.getElementById("decode-difficulty");
    const senseSelect = document.getElementById("decode-sense-mode");
    const customBox = document.getElementById("custom-morse-box");
    const customPasteInput = document.getElementById("custom-morse-paste");
    const loadCustomBtn = document.getElementById("load-custom-morse-btn");

    const decodeDisplay = document.getElementById("decode-morse-display");
    const decodePlayBtn = document.getElementById("decode-play-btn");
    const decodeHintBtn = document.getElementById("decode-hint-btn");
    const decodeNewBtn = document.getElementById("decode-new-btn");
    const decodeHintText = document.getElementById("decode-hint-text");
    const decodeAnswerForm = document.getElementById("decode-answer-form");
    const decodeAnswerInput = document.getElementById("decode-answer-input");
    const decodeRevealBtn = document.getElementById("decode-reveal-btn");
    const decodeFeedback = document.getElementById("decode-feedback");

    const scoreCorrectEl = document.getElementById("score-correct");
    const scoreStreakEl = document.getElementById("score-streak");
    const scoreAccEl = document.getElementById("score-accuracy");

    let currentChallenge = { text: "OLA", morse: "--- .-.. .-" };
    let hintStep = 0;
    let challengeSolved = false;
    let stats = { correct: 0, attempts: 0, streak: 0 };

    function updateScoreUI() {
      if (scoreCorrectEl) scoreCorrectEl.textContent = String(stats.correct);
      if (scoreStreakEl) scoreStreakEl.textContent = String(stats.streak);
      if (scoreAccEl) {
        scoreAccEl.textContent = stats.attempts === 0
          ? "—"
          : `${Math.round((stats.correct / stats.attempts) * 100)}%`;
      }
    }

    function renderChallengeDisplay() {
      const sense = senseSelect?.value || "both";
      if (!decodeDisplay) return;
      if (sense === "audio") {
        decodeDisplay.textContent = "•••• [Modo Rádio: Ouça o som ou observe a luz] ••••";
        decodeDisplay.style.fontSize = "1rem";
      } else {
        decodeDisplay.textContent = currentChallenge.morse || "—";
        decodeDisplay.style.fontSize = "1.45rem";
      }
      if (decodePlayBtn) {
        decodePlayBtn.disabled = sense === "visual";
      }
    }

    function loadNewChallenge() {
      const diff = diffSelect?.value || "level2";
      if (customBox) customBox.classList.toggle("hidden", diff !== "custom");

      hintStep = 0;
      challengeSolved = false;
      decodeHintText?.classList.add("hidden");
      decodeFeedback?.classList.add("hidden");
      if (decodeAnswerInput) decodeAnswerInput.value = "";

      if (diff === "custom") {
        const pasted = (customPasteInput?.value || ".--. .- --..").trim();
        const decoded = D.morseToText(pasted);
        currentChallenge = { text: decoded, morse: pasted };
      } else {
        const bank = D.DECODE_BANKS[diff] || D.DECODE_BANKS.level2;
        let pick = bank[Math.floor(Math.random() * bank.length)];
        if (bank.length > 1 && pick === currentChallenge.text) {
          pick = bank[(bank.indexOf(pick) + 1) % bank.length];
        }
        currentChallenge = {
          text: pick,
          morse: D.textToMorse(pick)
        };
      }

      renderChallengeDisplay();
    }

    diffSelect?.addEventListener("change", loadNewChallenge);
    senseSelect?.addEventListener("change", renderChallengeDisplay);
    loadCustomBtn?.addEventListener("click", loadNewChallenge);
    customPasteInput?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        loadNewChallenge();
      }
    });

    decodePlayBtn?.addEventListener("click", () => {
      Audio.playMorse(currentChallenge.morse);
    });

    decodeNewBtn?.addEventListener("click", () => {
      loadNewChallenge();
      if ((senseSelect?.value || "both") !== "visual") {
        Audio.playMorse(currentChallenge.morse);
      }
    });

    decodeHintBtn?.addEventListener("click", () => {
      if (!decodeHintText) return;
      hintStep++;
      const cleanAns = currentChallenge.text;
      const firstChar = cleanAns[0] || "?";
      const firstMorse = D.MORSE_DICT[firstChar] || currentChallenge.morse.split(/\s+/)[0];

      if (hintStep === 1) {
        decodeHintText.textContent = `Dica 1: A mensagem tem ${cleanAns.replace(/\s+/g, "").length} caractere(s) (em ${cleanAns.split(/\s+/).length} palavra(s)). O 1º código é ${firstMorse} (${D.toPhonetic(firstMorse)}).`;
      } else {
        decodeHintText.textContent = `Dica 2: A primeira letra é "${firstChar}" (${firstMorse}).`;
      }
      decodeHintText.classList.remove("hidden");
    });

    function buildBreakdownHtml(text) {
      const norm = D.normalizeTextForMorse(text);
      return [...norm]
        .map((ch) => (ch === " " ? "<strong>/</strong>" : `<code>${ch}:${D.MORSE_DICT[ch] || "?"}</code>`))
        .join(" ");
    }

    decodeAnswerForm?.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!decodeAnswerInput || !decodeFeedback) return;

      const userGuess = D.normalizeTextForMorse(decodeAnswerInput.value).replace(/\s+/g, " ").trim();
      const target = D.normalizeTextForMorse(currentChallenge.text).replace(/\s+/g, " ").trim();

      if (!userGuess) return;

      if (!challengeSolved) {
        stats.attempts++;
      }

      if (userGuess === target) {
        if (!challengeSolved) {
          stats.correct++;
          stats.streak++;
          challengeSolved = true;
        }
        decodeFeedback.className = "decode-feedback success";
        decodeFeedback.innerHTML = `
          <strong>Correto!</strong> A mensagem era <strong>${target}</strong>.<br/>
          <small>Detalhamento: ${buildBreakdownHtml(target)}</small>
        `;
      } else {
        stats.streak = 0;
        decodeFeedback.className = "decode-feedback error";
        decodeFeedback.innerHTML = `
          <strong>Ainda não foi dessa vez.</strong> Você digitou <code>${userGuess}</code>.<br/>
          <small>Dica: verifique os espaços entre letras no código <code>${currentChallenge.morse}</code> ou clique em "💡 Dica".</small>
        `;
      }

      decodeFeedback.classList.remove("hidden");
      updateScoreUI();
    });

    decodeRevealBtn?.addEventListener("click", () => {
      if (!decodeFeedback) return;
      stats.streak = 0;
      challengeSolved = true;
      updateScoreUI();
      decodeFeedback.className = "decode-feedback info";
      decodeFeedback.innerHTML = `
        <strong>Resposta:</strong> <strong>${currentChallenge.text}</strong><br/>
        <small>Código completo: <code>${currentChallenge.morse}</code><br/>Letra por letra: ${buildBreakdownHtml(currentChallenge.text)}</small>
      `;
      decodeFeedback.classList.remove("hidden");
    });

    // Cheat sheet in Decode panel
    const cheatGrid = document.getElementById("decode-cheat-grid");
    const toggleCheatBtn = document.getElementById("toggle-cheat-btn");
    if (cheatGrid) {
      cheatGrid.innerHTML = "";
      Object.entries(D.MORSE_DICT).forEach(([ch, code]) => {
        if (D.getCategory(ch) === "punctuation") return;
        const cell = document.createElement("button");
        cell.type = "button";
        cell.className = "cheat-cell";
        cell.innerHTML = `<strong>${ch}</strong><code>${code}</code>`;
        cell.addEventListener("click", () => Audio.playMorse(code));
        cheatGrid.appendChild(cell);
      });
    }
    toggleCheatBtn?.addEventListener("click", () => {
      const hidden = cheatGrid?.classList.toggle("hidden");
      toggleCheatBtn.textContent = hidden ? "Mostrar" : "Ocultar";
    });

    loadNewChallenge();
    updateScoreUI();

    // =========================================================
    // SUBMODO 3: DESAFIO DE ESCRITA NA CHAVE
    // =========================================================
    const dictateTargetCharsEl = document.getElementById("dictate-target-chars");
    const dictateActiveCharEl = document.getElementById("dictate-active-char");
    const dictateCodeDisplayEl = document.getElementById("dictate-code-display");
    const dictateFeedbackEl = document.getElementById("dictate-feedback");
    const dictateScoreEl = document.getElementById("dictate-score");

    let dictateWord = "SOL";
    let dictateIdx = 0;
    let dictateBuffer = "";
    let dictateScore = 0;
    let dictateNextTimer = null;

    function pickNextDictateWord() {
      if (dictateNextTimer) {
        clearTimeout(dictateNextTimer);
        dictateNextTimer = null;
      }
      const words = D.DICTATE_WORDS;
      let next = words[Math.floor(Math.random() * words.length)];
      if (words.length > 1 && next === dictateWord) {
        next = words[(words.indexOf(next) + 1) % words.length];
      }
      dictateWord = next;
      dictateIdx = 0;
      dictateBuffer = "";
      if (dictateFeedbackEl) dictateFeedbackEl.textContent = "";
      renderDictateState();
    }

    function renderDictateState() {
      if (dictateTargetCharsEl) {
        dictateTargetCharsEl.innerHTML = "";
        [...dictateWord].forEach((ch, idx) => {
          const pill = document.createElement("div");
          pill.className = "target-char-pill";
          if (idx < dictateIdx) pill.classList.add("done");
          else if (idx === dictateIdx) pill.classList.add("current");
          pill.textContent = ch;
          dictateTargetCharsEl.appendChild(pill);
        });
      }
      if (dictateActiveCharEl) {
        dictateActiveCharEl.textContent = dictateWord[dictateIdx] || "✓";
      }
      if (dictateCodeDisplayEl) {
        dictateCodeDisplayEl.textContent = dictateBuffer || "—";
      }
      if (dictateScoreEl) {
        dictateScoreEl.textContent = String(dictateScore);
      }
    }

    function dictateAddSym(sym) {
      dictateBuffer += sym;
      Audio.playMorse(sym);
      renderDictateState();
    }

    function dictateSubmitChar() {
      const targetChar = dictateWord[dictateIdx];
      if (!targetChar) return;
      const expected = D.MORSE_DICT[targetChar];

      if (dictateBuffer === expected) {
        dictateIdx++;
        dictateBuffer = "";
        if (dictateIdx >= dictateWord.length) {
          dictateScore++;
          if (dictateFeedbackEl) {
            dictateFeedbackEl.style.color = "var(--emerald)";
            dictateFeedbackEl.textContent = `Excelente! Você escreveu "${dictateWord}" em Morse!`;
          }
          renderDictateState();
          if (dictateNextTimer) clearTimeout(dictateNextTimer);
          dictateNextTimer = setTimeout(pickNextDictateWord, 1200);
          return;
        }
        if (dictateFeedbackEl) {
          dictateFeedbackEl.style.color = "var(--emerald)";
          dictateFeedbackEl.textContent = `Correto! (${targetChar} = ${expected})`;
        }
      } else {
        if (dictateFeedbackEl) {
          dictateFeedbackEl.style.color = "var(--rose)";
          dictateFeedbackEl.textContent = `Ops! "${dictateBuffer || "vazio"}" não é ${targetChar}. Tente de novo! (Dica: tem ${expected.length} sinais)`;
        }
        dictateBuffer = "";
      }
      renderDictateState();
    }

    document.getElementById("dictate-dit-btn")?.addEventListener("click", () => dictateAddSym("."));
    document.getElementById("dictate-dah-btn")?.addEventListener("click", () => dictateAddSym("-"));
    document.getElementById("dictate-clear-char-btn")?.addEventListener("click", () => {
      dictateBuffer = "";
      renderDictateState();
    });
    document.getElementById("dictate-submit-char-btn")?.addEventListener("click", dictateSubmitChar);
    document.getElementById("dictate-hear-btn")?.addEventListener("click", () => {
      Audio.playMorse(D.textToMorse(dictateWord));
    });
    document.getElementById("dictate-skip-btn")?.addEventListener("click", pickNextDictateWord);

    renderDictateState();

    // =========================================================
    // ATALHOS DE TECLADO QUANDO ABA ESTÚDIO ESTÁ ATIVA
    // =========================================================
    function isStudioVisible() {
      return document.getElementById("panel-studio")?.classList.contains("active");
    }

    function isTypingInField(target) {
      if (!target) return false;
      const tag = target.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
    }

    window.addEventListener("keydown", (e) => {
      if (!isStudioVisible() || isTypingInField(e.target)) return;

      if (activeStudioMode === "write") {
        if (e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) pressTelegraphKey();
        } else if (e.key === "." || e.key.toLowerCase() === "j") {
          e.preventDefault();
          appendSymbolToMorse(".");
          Audio.playMorse(".");
        } else if (e.key === "-" || e.key.toLowerCase() === "k") {
          e.preventDefault();
          appendSymbolToMorse("-");
          Audio.playMorse("-");
        }
      } else if (activeStudioMode === "dictate") {
        if (e.key === "." || e.key.toLowerCase() === "j") {
          e.preventDefault();
          dictateAddSym(".");
        } else if (e.key === "-" || e.key.toLowerCase() === "k") {
          e.preventDefault();
          dictateAddSym("-");
        } else if (e.key === "Enter" || e.code === "Space") {
          e.preventDefault();
          dictateSubmitChar();
        } else if (e.key === "Backspace") {
          e.preventDefault();
          dictateBuffer = dictateBuffer.slice(0, -1);
          renderDictateState();
        }
      }
    });

    window.addEventListener("keyup", (e) => {
      if (!isStudioVisible()) return;
      if (activeStudioMode === "write" && e.code === "Space" && !isTypingInField(e.target)) {
        e.preventDefault();
        releaseTelegraphKey();
      }
    });
  }

  window.initStudioTab = initStudioTab;
})();
