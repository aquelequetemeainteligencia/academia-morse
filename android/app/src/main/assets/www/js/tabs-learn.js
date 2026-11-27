(function () {
  function initLearnTabs() {
    const D = window.MorseData;
    const Audio = window.MorseAudio;

    // =========================================================
    // ABA 1: HISTÓRIA
    // =========================================================
    const historicQuoteEl = document.getElementById("historic-quote-morse");
    const historicText = "WHAT HATH GOD WROUGHT";
    const historicMorse = D.textToMorse(historicText);
    if (historicQuoteEl) historicQuoteEl.textContent = historicMorse;

    document.getElementById("play-historic-btn")?.addEventListener("click", () => {
      Audio.playMorse(historicMorse);
    });

    document.getElementById("play-sos-btn")?.addEventListener("click", () => {
      // SOS sent without inter-letter gaps in maritime distress, or standard "... --- ..."
      Audio.playMorse("...---...");
    });

    const timelineGrid = document.getElementById("history-timeline");
    if (timelineGrid) {
      timelineGrid.innerHTML = "";
      D.HISTORY_TIMELINE.forEach((item, idx) => {
        const card = document.createElement("article");
        card.className = "timeline-item" + (idx === 1 ? " active" : "");
        const morse = D.textToMorse(item.sampleText);
        card.innerHTML = `
          <div>
            <div class="timeline-year">${item.year}</div>
            <h4>${item.title}</h4>
            <p>${item.desc}</p>
          </div>
          <div class="timeline-sample">
            <span>▶ ${item.sampleLabel}</span>
            <span>${morse.length > 22 ? morse.slice(0, 22) + "…" : morse}</span>
          </div>
        `;
        card.addEventListener("click", () => {
          timelineGrid.querySelectorAll(".timeline-item").forEach((el) => el.classList.remove("active"));
          card.classList.add("active");
          Audio.playMorse(morse);
        });
        timelineGrid.appendChild(card);
      });
    }

    // =========================================================
    // ABA 2: COMO INICIAR
    // =========================================================
    const starterCardsEl = document.getElementById("starter-cards");
    const starterTabsEl = document.getElementById("starter-group-tabs");

    function renderStarterGroup(groupKey) {
      if (!starterCardsEl) return;
      const chars = D.STARTER_GROUPS[groupKey] || D.STARTER_GROUPS.et;
      starterCardsEl.innerHTML = "";
      chars.forEach((ch) => {
        const code = D.MORSE_DICT[ch];
        const card = document.createElement("button");
        card.type = "button";
        card.className = "starter-card";
        card.innerHTML = `
          <div class="big-char">${ch}</div>
          <div class="morse-code">${code}</div>
          <div class="phonetic">${D.toPhonetic(code)}</div>
          <div class="mnemonic">${D.MNEMONICS_PT[ch] || ""}</div>
        `;
        card.addEventListener("click", () => {
          starterCardsEl.querySelectorAll(".starter-card").forEach((c) => c.classList.remove("playing"));
          card.classList.add("playing");
          Audio.playMorse(code, {
            onDone: () => card.classList.remove("playing")
          });
        });
        starterCardsEl.appendChild(card);
      });
    }

    starterTabsEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-group]");
      if (!btn) return;
      starterTabsEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      renderStarterGroup(btn.dataset.group);
    });
    renderStarterGroup("et");

    // Tabela completa clicável
    const refGridEl = document.getElementById("morse-reference-grid");
    const dictFiltersEl = document.getElementById("dict-filters");

    function renderReferenceTable(filter = "all") {
      if (!refGridEl) return;
      refGridEl.innerHTML = "";
      Object.entries(D.MORSE_DICT).forEach(([ch, code]) => {
        const cat = D.getCategory(ch);
        if (filter !== "all" && cat !== filter) return;
        const tile = document.createElement("button");
        tile.type = "button";
        tile.className = "morse-tile";
        tile.title = D.MNEMONICS_PT[ch] || `Símbolo ${ch}`;
        tile.innerHTML = `
          <div class="tile-char">${ch}</div>
          <div class="tile-code">${code}</div>
          <div class="tile-say">${D.toPhonetic(code)}</div>
        `;
        tile.addEventListener("click", () => {
          refGridEl.querySelectorAll(".morse-tile").forEach((t) => t.classList.remove("playing"));
          tile.classList.add("playing");
          Audio.playMorse(code, {
            onDone: () => tile.classList.remove("playing")
          });
        });
        refGridEl.appendChild(tile);
      });
    }

    dictFiltersEl?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-filter]");
      if (!btn) return;
      dictFiltersEl.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
      btn.classList.add("active");
      renderReferenceTable(btn.dataset.filter);
    });
    renderReferenceTable("all");

    // =========================================================
    // ABA 3: RACIOCÍNIO DA ESCRITA (EFICIÊNCIA + RAIO-X + ÁRVORE)
    // =========================================================
    const effInput = document.getElementById("efficiency-word-input");
    const effMetrics = document.getElementById("efficiency-metrics");
    const xrayWordLabel = document.getElementById("xray-word-label");
    const xrayTimeline = document.getElementById("xray-timeline");
    const playXrayBtn = document.getElementById("play-xray-btn");

    function renderLogicAnalysis() {
      const raw = (effInput?.value || "MORSE").trim();
      const norm = D.normalizeTextForMorse(raw) || "MORSE";
      const stats = D.calculateUnits(norm);
      const unitMs = Audio.getUnitMs();
      const totalSec = ((stats.totalUnits * unitMs) / 1000).toFixed(2);

      if (xrayWordLabel) xrayWordLabel.textContent = norm;

      if (effMetrics) {
        effMetrics.innerHTML = `
          <div class="metric-chip">Código: <strong>${D.textToMorse(norm) || "—"}</strong></div>
          <div class="metric-chip">Pontos (1u): <strong>${stats.dits}</strong></div>
          <div class="metric-chip">Traços (3u): <strong>${stats.dahs}</strong></div>
          <div class="metric-chip">Custo total: <strong>${stats.totalUnits} unidades</strong></div>
          <div class="metric-chip">Duração a ${Audio.wpm} WPM: <strong>${totalSec}s</strong></div>
        `;
      }

      if (xrayTimeline) {
        xrayTimeline.innerHTML = "";
        stats.timeline.forEach((blk, idx) => {
          const el = document.createElement("div");
          el.className = `xray-block ${blk.type}`;
          el.dataset.blockIndex = String(idx);
          el.title = `${blk.units} unidade(s)${blk.char ? " — letra " + blk.char : ""}`;
          el.textContent = blk.label;
          xrayTimeline.appendChild(el);
        });
      }
    }

    effInput?.addEventListener("input", renderLogicAnalysis);
    playXrayBtn?.addEventListener("click", () => {
      const norm = D.normalizeTextForMorse(effInput?.value || "MORSE").trim() || "MORSE";
      const morse = D.textToMorse(norm);
      const blocks = xrayTimeline ? [...xrayTimeline.querySelectorAll(".xray-block")] : [];
      Audio.playMorse(morse, {
        onBlockStart: (bIdx) => {
          blocks.forEach((b) => b.classList.remove("active-pulse"));
          if (blocks[bIdx]) blocks[bIdx].classList.add("active-pulse");
        },
        onDone: () => {
          blocks.forEach((b) => b.classList.remove("active-pulse"));
        }
      });
    });

    // Árvore Binária de Decisão
    const treeContainer = document.getElementById("binary-tree-container");
    const treePathCode = document.getElementById("tree-path-code");
    const treeCurrentChar = document.getElementById("tree-current-char");
    let currentTreePath = "";

    const TREE_LEVELS = [
      [""],
      [".", "-"],
      ["..", ".-", "-.", "--"],
      ["...", "..-", ".-.", ".--", "-..", "-.-", "--.", "---"],
      [
        "....", "...-", "..-.", "..--",
        ".-..", ".-.-", ".--.", ".---",
        "-...", "-..-", "-.-.", "-.--",
        "--..", "--.-", "---.", "----"
      ]
    ];

    function updateTreeHighlight() {
      if (treePathCode) {
        treePathCode.textContent = currentTreePath || "Início (Raiz)";
      }
      if (treeCurrentChar) {
        treeCurrentChar.textContent = currentTreePath
          ? (D.REVERSE_DICT[currentTreePath] || "Sem letra padrão")
          : "—";
      }

      if (!treeContainer) return;
      treeContainer.querySelectorAll(".tree-node").forEach((node) => {
        const code = node.dataset.code || "";
        node.classList.remove("in-path", "active-target");
        if (code === currentTreePath) {
          node.classList.add("active-target");
        } else if (code !== "" && currentTreePath.startsWith(code)) {
          node.classList.add("in-path");
        }
      });
    }

    function renderBinaryTree() {
      if (!treeContainer) return;
      treeContainer.innerHTML = "";

      TREE_LEVELS.forEach((codes, levelIdx) => {
        const row = document.createElement("div");
        row.className = "tree-level";
        if (levelIdx > 0) {
          row.style.gridTemplateColumns = `repeat(${codes.length}, minmax(0, 1fr))`;
        }

        codes.forEach((code) => {
          const node = document.createElement("div");
          node.dataset.code = code;

          if (levelIdx === 0) {
            node.className = "tree-node root-node";
            node.innerHTML = `
              <div class="node-char">INÍCIO</div>
              <div class="node-dir">← · Ponto | Traço — →</div>
            `;
            node.addEventListener("click", () => {
              currentTreePath = "";
              updateTreeHighlight();
            });
          } else {
            const ch = D.REVERSE_DICT[code];
            node.className = "tree-node" + (ch ? "" : " empty");
            const lastSym = code[code.length - 1] === "." ? "·" : "—";
            node.innerHTML = `
              <div class="node-char">${ch || "∅"}</div>
              <div class="node-code">${code}</div>
              <div class="node-dir">${lastSym}</div>
            `;
            if (ch) {
              node.addEventListener("click", () => {
                currentTreePath = code;
                updateTreeHighlight();
                Audio.playMorse(code);
              });
            }
          }
          row.appendChild(node);
        });

        treeContainer.appendChild(row);
      });

      updateTreeHighlight();
    }

    document.getElementById("tree-step-dit")?.addEventListener("click", () => {
      if (currentTreePath.length >= 4) currentTreePath = "";
      currentTreePath += ".";
      updateTreeHighlight();
      Audio.playMorse(".");
    });

    document.getElementById("tree-step-dah")?.addEventListener("click", () => {
      if (currentTreePath.length >= 4) currentTreePath = "";
      currentTreePath += "-";
      updateTreeHighlight();
      Audio.playMorse("-");
    });

    document.getElementById("tree-step-back")?.addEventListener("click", () => {
      currentTreePath = currentTreePath.slice(0, -1);
      updateTreeHighlight();
    });

    document.getElementById("tree-step-reset")?.addEventListener("click", () => {
      currentTreePath = "";
      updateTreeHighlight();
    });

    renderLogicAnalysis();
    renderBinaryTree();

    return {
      refreshTiming: renderLogicAnalysis
    };
  }

  window.initLearnTabs = initLearnTabs;
})();
