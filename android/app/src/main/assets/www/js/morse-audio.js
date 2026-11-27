(function () {
  class MorseAudioEngine {
    constructor() {
      this.ctx = null;
      this.wpm = 15;
      this.freq = 625;
      this.muted = false;

      this.manualOsc = null;
      this.manualGain = null;
      this.isLampLit = false;

      this.playbackRunId = 0;
      this.activeTimers = [];
      this.activeNodes = [];
      this.lampSubscribers = new Set();
      this.oscilloscopePhase = 0;
      this.oscilloscopeRAF = null;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    getUnitMs() {
      // PARIS standard: 1 dit = 1200 / WPM ms
      return 1200 / Math.max(5, this.wpm);
    }

    setWpm(wpm) {
      this.wpm = Number(wpm) || 15;
    }

    setFreq(freq) {
      this.freq = Number(freq) || 625;
      if (this.manualOsc && this.ctx) {
        this.manualOsc.frequency.setTargetAtTime(this.freq, this.ctx.currentTime, 0.01);
      }
    }

    setMuted(muted) {
      this.muted = Boolean(muted);
      if (this.muted && this.manualGain && this.ctx) {
        this.manualGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.005);
      }
    }

    subscribeLamp(cb) {
      this.lampSubscribers.add(cb);
      return () => this.lampSubscribers.delete(cb);
    }

    setLamp(lit) {
      this.isLampLit = lit;
      this.lampSubscribers.forEach((cb) => {
        try {
          cb(lit);
        } catch (_) {}
      });
    }

    startManualTone() {
      this.setLamp(true);
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx) return;

      this.stopManualAudioOnly();

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(this.freq, ctx.currentTime);

      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.28, ctx.currentTime + 0.008);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();

      this.manualOsc = osc;
      this.manualGain = gain;
    }

    stopManualAudioOnly() {
      if (this.manualGain && this.ctx) {
        const now = this.ctx.currentTime;
        const g = this.manualGain;
        const o = this.manualOsc;
        try {
          g.gain.cancelScheduledValues(now);
          g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), now);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 0.012);
          o.stop(now + 0.015);
        } catch (_) {}
      }
      this.manualOsc = null;
      this.manualGain = null;
    }

    stopManualTone() {
      this.setLamp(false);
      this.stopManualAudioOnly();
    }

    stopAll() {
      this.playbackRunId++;
      this.activeTimers.forEach((id) => clearTimeout(id));
      this.activeTimers = [];

      this.activeNodes.forEach(({ osc, gain }) => {
        try {
          if (this.ctx) {
            gain.gain.cancelScheduledValues(this.ctx.currentTime);
            gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
          }
          osc.stop();
        } catch (_) {}
      });
      this.activeNodes = [];
      this.setLamp(false);
    }

    /**
     * Plays a morse string (e.g. "... --- ...") with visual callbacks.
     * options: { onTokenStart(index), onBlockStart(blockIndex), onDone() }
     */
    playMorse(morseStr, options = {}) {
      this.stopAll();
      const runId = this.playbackRunId;
      const clean = String(morseStr || "")
        .replace(/[·•]/g, ".")
        .replace(/[—–−]/g, "-")
        .trim();

      if (!clean) {
        if (options.onDone) options.onDone();
        return;
      }

      const unitMs = this.getUnitMs();
      const unitSec = unitMs / 1000;
      const ctx = this.muted ? null : this.ensureContext();
      const baseAudioTime = ctx ? ctx.currentTime + 0.03 : 0;

      // Build schedule in units
      const tokens = clean.split(/\s+/);
      let cursorUnits = 0;
      let blockIdx = 0;

      const scheduleTimer = (delayMs, fn) => {
        const id = setTimeout(() => {
          if (runId !== this.playbackRunId) return;
          fn();
        }, delayMs);
        this.activeTimers.push(id);
      };

      const scheduleTone = (startUnit, durationUnits) => {
        const startMs = startUnit * unitMs;
        const durMs = durationUnits * unitMs;

        scheduleTimer(startMs, () => this.setLamp(true));
        scheduleTimer(startMs + Math.max(15, durMs - 8), () => this.setLamp(false));

        if (ctx && !this.muted) {
          const t0 = baseAudioTime + startUnit * unitSec;
          const t1 = t0 + durationUnits * unitSec;
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(this.freq, t0);

          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.linearRampToValueAtTime(0.28, t0 + 0.006);
          gain.gain.setValueAtTime(0.28, Math.max(t0 + 0.007, t1 - 0.006));
          gain.gain.linearRampToValueAtTime(0.0001, t1);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t1 + 0.01);
          this.activeNodes.push({ osc, gain });
        }
      };

      tokens.forEach((tok, tokIndex) => {
        if (tok === "/") {
          // If previous token was a letter, we already waited 3u; add 4u more for 7u total
          if (options.onBlockStart) {
            const bIdx = blockIdx++;
            scheduleTimer(cursorUnits * unitMs, () => options.onBlockStart(bIdx));
          }
          cursorUnits += 4;
          return;
        }

        const symbols = tok.split("").filter((s) => s === "." || s === "-");
        if (symbols.length === 0) return;

        scheduleTimer(cursorUnits * unitMs, () => {
          if (options.onTokenStart) options.onTokenStart(tokIndex, tok);
        });

        symbols.forEach((sym, sIdx) => {
          const dur = sym === "." ? 1 : 3;
          const bIdx = blockIdx++;
          scheduleTimer(cursorUnits * unitMs, () => {
            if (options.onBlockStart) options.onBlockStart(bIdx);
          });
          scheduleTone(cursorUnits, dur);
          cursorUnits += dur;

          if (sIdx < symbols.length - 1) {
            const gapIdx = blockIdx++;
            scheduleTimer(cursorUnits * unitMs, () => {
              if (options.onBlockStart) options.onBlockStart(gapIdx);
            });
            cursorUnits += 1;
          }
        });

        // Inter-letter pause (3u) unless end of message
        if (tokIndex < tokens.length - 1) {
          const nextTok = tokens[tokIndex + 1];
          if (nextTok !== "/") {
            const gapIdx = blockIdx++;
            scheduleTimer(cursorUnits * unitMs, () => {
              if (options.onBlockStart) options.onBlockStart(gapIdx);
            });
          }
          cursorUnits += 3;
        }
      });

      scheduleTimer(cursorUnits * unitMs + 40, () => {
        this.setLamp(false);
        if (options.onDone) options.onDone();
      });
    }

    startOscilloscope(canvas) {
      if (!canvas) return;
      const ctx2d = canvas.getContext("2d");
      if (!ctx2d) return;

      const draw = () => {
        const w = canvas.width;
        const h = canvas.height;
        ctx2d.clearRect(0, 0, w, h);

        // Grid line
        ctx2d.strokeStyle = "rgba(114, 128, 153, 0.2)";
        ctx2d.lineWidth = 1;
        ctx2d.beginPath();
        ctx2d.moveTo(0, h / 2);
        ctx2d.lineTo(w, h / 2);
        ctx2d.stroke();

        // Waveform
        ctx2d.strokeStyle = this.isLampLit ? "#f5a623" : "#38bdf8";
        ctx2d.lineWidth = this.isLampLit ? 2.4 : 1.5;
        ctx2d.beginPath();

        const amp = this.isLampLit ? h * 0.34 : 1.5;
        const cycles = (this.freq / 625) * 6;
        this.oscilloscopePhase += this.isLampLit ? 0.38 : 0.05;

        for (let x = 0; x <= w; x += 2) {
          const normX = x / w;
          const y = h / 2 + Math.sin(normX * Math.PI * 2 * cycles + this.oscilloscopePhase) * amp;
          if (x === 0) ctx2d.moveTo(x, y);
          else ctx2d.lineTo(x, y);
        }
        ctx2d.stroke();

        this.oscilloscopeRAF = requestAnimationFrame(draw);
      };

      if (this.oscilloscopeRAF) cancelAnimationFrame(this.oscilloscopeRAF);
      draw();
    }
  }

  window.MorseAudio = new MorseAudioEngine();
})();
