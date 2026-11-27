(function () {
  document.addEventListener("DOMContentLoaded", () => {
    const Audio = window.MorseAudio;

    // 1. Tab Navigation
    const tabButtons = document.querySelectorAll(".tab-btn");
    const tabPanels = document.querySelectorAll(".tab-panel");

    function switchTab(tabId) {
      Audio.stopAll();
      tabButtons.forEach((btn) => {
        const active = btn.dataset.tab === tabId;
        btn.classList.toggle("active", active);
        btn.setAttribute("aria-selected", active ? "true" : "false");
      });
      tabPanels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === `panel-${tabId}`);
      });
    }

    tabButtons.forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    // 2. Initialize Modules
    const learnApi = window.initLearnTabs ? window.initLearnTabs() : null;
    if (window.initStudioTab) window.initStudioTab();

    // 3. Global Audio Settings
    const wpmSlider = document.getElementById("global-wpm");
    const wpmVal = document.getElementById("global-wpm-val");
    const freqSlider = document.getElementById("global-freq");
    const freqVal = document.getElementById("global-freq-val");
    const muteBtn = document.getElementById("global-mute-btn");

    const savedWpm = localStorage.getItem("morse_wpm");
    const savedFreq = localStorage.getItem("morse_freq");

    if (savedWpm && wpmSlider) wpmSlider.value = savedWpm;
    if (savedFreq && freqSlider) freqSlider.value = savedFreq;

    function applyWpm() {
      const val = Number(wpmSlider?.value || 15);
      Audio.setWpm(val);
      if (wpmVal) wpmVal.textContent = `${val} WPM`;
      localStorage.setItem("morse_wpm", String(val));
      if (learnApi?.refreshTiming) learnApi.refreshTiming();
    }

    function applyFreq() {
      const val = Number(freqSlider?.value || 625);
      Audio.setFreq(val);
      if (freqVal) freqVal.textContent = `${val} Hz`;
      localStorage.setItem("morse_freq", String(val));
    }

    wpmSlider?.addEventListener("input", applyWpm);
    freqSlider?.addEventListener("input", applyFreq);

    muteBtn?.addEventListener("click", () => {
      const nextMuted = !Audio.muted;
      Audio.setMuted(nextMuted);
      muteBtn.setAttribute("aria-pressed", nextMuted ? "true" : "false");
      muteBtn.textContent = nextMuted ? "🔇 Silenciado" : "🔊 Som Ativo";
    });

    applyWpm();
    applyFreq();

    // 4. Signal Lamps Sync
    const lamps = [
      document.getElementById("global-lamp"),
      document.getElementById("studio-lamp"),
      document.getElementById("decode-lamp")
    ].filter(Boolean);

    Audio.subscribeLamp((lit) => {
      lamps.forEach((el) => el.classList.toggle("lit", lit));
    });
  });
})();
