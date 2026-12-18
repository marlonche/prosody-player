/* ==========================================================================
   Prosody Practice Engine — Real-Time YIN F0 Tracker & Phonetic Prosody Scorer
   ========================================================================== */

(function (global) {
  "use strict";

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function medianOf(arr) {
    if (!arr.length) return 0;
    const sorted = arr.slice().sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    return sorted.length % 2 ? sorted[mid] : 0.5 * (sorted[mid - 1] + sorted[mid]);
  }

  /**
   * Classic YIN fundamental frequency (F0) estimator (de Cheveigné & Kawahara, 2002)
   * with 2x decimation for >= 40kHz streams and parabolic lag refinement.
   * Runs in < 0.2 ms per frame on a 2048-sample Web Audio buffer.
   */
  function detectPitchYIN(timeBuf, sampleRate) {
    const N = timeBuf.length;
    let sumSq = 0;
    for (let i = 0; i < N; i++) {
      const v = timeBuf[i];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / N);
    if (rms < 0.006) {
      return { f0: 0, confidence: 0, rms };
    }

    // 2x decimation for 44.1 / 48 kHz keeps 65..460 Hz pitch accuracy while running 4x faster
    let buf = timeBuf;
    let sr = sampleRate;
    let len = N;
    if (sampleRate >= 40000 && N >= 1024) {
      len = N >> 1;
      buf = new Float32Array(len);
      for (let i = 0; i < len; i++) {
        buf[i] = 0.5 * (timeBuf[i << 1] + timeBuf[(i << 1) + 1]);
      }
      sr = sampleRate * 0.5;
    }

    const minF0 = 65;
    const maxF0 = 460;
    const tauMin = Math.max(4, Math.floor(sr / maxF0));
    const tauMax = Math.min((len >> 1) - 2, Math.ceil(sr / minF0));
    if (tauMax <= tauMin + 2) {
      return { f0: 0, confidence: 0, rms };
    }

    const halfLen = len - tauMax;
    const cmndf = new Float32Array(tauMax + 1);
    cmndf[0] = 1.0;

    let runningSum = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      let diff = 0;
      for (let j = 0; j < halfLen; j++) {
        const d = buf[j] - buf[j + tau];
        diff += d * d;
      }
      runningSum += diff;
      cmndf[tau] = runningSum > 1e-12 ? (diff * tau) / runningSum : 1.0;
    }

    // Step 1: find first local minimum below strict threshold 0.17
    const threshold = 0.17;
    let bestTau = -1;
    for (let tau = tauMin; tau < tauMax; tau++) {
      if (cmndf[tau] < threshold) {
        while (tau + 1 < tauMax && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        bestTau = tau;
        break;
      }
    }

    // Fallback: global minimum if still reasonably periodic (< 0.25)
    if (bestTau === -1) {
      let minVal = 0.25;
      for (let tau = tauMin; tau < tauMax; tau++) {
        if (cmndf[tau] < minVal) {
          minVal = cmndf[tau];
          bestTau = tau;
        }
      }
    }

    if (bestTau === -1) {
      return { f0: 0, confidence: 0, rms };
    }

    // Parabolic interpolation around bestTau for sub-sample precision
    const x0 = bestTau > 1 ? bestTau - 1 : bestTau;
    const x2 = bestTau + 1 <= tauMax ? bestTau + 1 : bestTau;
    let betterTau = bestTau;
    if (x0 !== bestTau && x2 !== bestTau) {
      const s0 = cmndf[x0];
      const s1 = cmndf[bestTau];
      const s2 = cmndf[x2];
      const denom = 2 * s1 - s2 - s0;
      if (Math.abs(denom) > 1e-9) {
        betterTau = bestTau + (s2 - s0) / (2 * denom);
      }
    }

    const f0 = betterTau > 0 ? sr / betterTau : 0;
    const confidence = clamp(1 - cmndf[bestTau], 0, 1);
    if (f0 < minF0 || f0 > maxF0) {
      return { f0: 0, confidence: 0, rms };
    }
    return { f0, confidence, rms };
  }

  /**
   * Real-time adaptive pitch tracker that normalizes the learner's F0
   * into speaker-relative semitones (st) around their own median voice pitch.
   */
  class PitchTracker {
    constructor() {
      this.reset();
    }

    reset() {
      this.noiseFloor = 0.008;
      this.recentRawF0 = [];
      this.voicedHistory = [];
      this.refF0 = 0;
      this.smoothedSt = 0;
      this.hasVoice = false;
      this.lastVoicedTs = 0;
    }

    process(timeBuf, sampleRate, nowMs) {
      const { f0, confidence, rms } = detectPitchYIN(timeBuf, sampleRate);

      // Gently adapt background noise floor during quiet periods
      if (rms < this.noiseFloor * 1.8 || rms < 0.014) {
        this.noiseFloor = this.noiseFloor * 0.96 + Math.min(rms, 0.025) * 0.04;
      }

      const speechThresh = Math.max(0.011, this.noiseFloor * 2.15);
      const isSpeech = rms > speechThresh;
      const level = clamp((rms - this.noiseFloor * 0.8) / 0.14, 0, 1);

      let voiced = false;
      let cleanF0 = 0;
      let st = this.smoothedSt;

      if (isSpeech && f0 > 0 && confidence >= 0.72) {
        // Octave-jump rejection against learner's established baseline
        let candF0 = f0;
        if (this.refF0 > 0) {
          const rawSt = 12 * Math.log2(candF0 / this.refF0);
          if (rawSt > 9.5 && candF0 * 0.5 >= 65) {
            candF0 *= 0.5;
          } else if (rawSt < -9.5 && candF0 * 2.0 <= 460) {
            candF0 *= 2.0;
          }
        }

        this.recentRawF0.push(candF0);
        if (this.recentRawF0.length > 3) this.recentRawF0.shift();
        cleanF0 = medianOf(this.recentRawF0);

        this.voicedHistory.push(cleanF0);
        if (this.voicedHistory.length > 500) {
          this.voicedHistory.shift();
        }
        // Recompute learner median F0 baseline cleanly
        if (this.voicedHistory.length <= 24 || this.voicedHistory.length % 6 === 0) {
          this.refF0 = medianOf(this.voicedHistory);
        }

        const curSt = this.refF0 > 0
          ? clamp(12 * Math.log2(cleanF0 / this.refF0), -7.5, 9.5)
          : 0;

        if (!this.hasVoice || nowMs - this.lastVoicedTs > 220) {
          this.smoothedSt = curSt;
        } else {
          this.smoothedSt = this.smoothedSt * 0.58 + curSt * 0.42;
        }
        st = this.smoothedSt;
        voiced = true;
        this.hasVoice = true;
        this.lastVoicedTs = nowMs;
      } else {
        if (nowMs - this.lastVoicedTs > 240) {
          this.recentRawF0 = [];
        }
      }

      return {
        isSpeech,
        voiced,
        f0: cleanF0,
        refF0: this.refF0,
        st,
        confidence,
        rms,
        level,
      };
    }
  }

  /**
   * Phonetics-grounded running Prosody Match Scorer.
   * Evaluates cumulative session similarity across:
   *  1. Speaker-normalized F0 intonation contour correlation (Pearson r) & expressive shape (48%)
   *  2. Relative syllable/word duration & rhythm proportion similarity (32%)
   *  3. Speech participation / timing synchronization (20%)
   */
  class ProsodyScorer {
    constructor() {
      this.reset();
    }

    reset() {
      this.pitchPairs = [];     // [{ refSt, userSt }]
      this.wordMap = new Map(); // wordId -> stats
      this.charData = new Map(); // `${wordId}:${charIdx}` -> accumulated user measurements
      this.lastScore = null;
    }

    recordSample({ word, charIdx, chObj, dtMs, isSpeech, voiced, userSt }) {
      if (!word || dtMs <= 0) return;
      const wId = word.id;
      let ws = this.wordMap.get(wId);
      if (!ws) {
        ws = {
          wordId: wId,
          refDurMs: Math.max(40, (word.end - word.start) * 1000),
          activeMs: 0,
          totalMs: 0,
          voicedFrames: 0,
          totalFrames: 0,
          userStSum: 0,
          userStCount: 0,
        };
        this.wordMap.set(wId, ws);
      }

      ws.totalMs += dtMs;
      ws.totalFrames += 1;
      if (isSpeech || voiced) {
        ws.activeMs += dtMs;
      }
      if (voiced) {
        ws.voicedFrames += 1;
        ws.userStSum += userSt;
        ws.userStCount += 1;
      }

      if (chObj && charIdx >= 0) {
        const key = `${wId}:${charIdx}`;
        let cs = this.charData.get(key);
        if (!cs) {
          cs = {
            activeMs: 0,
            totalMs: 0,
            voicedCount: 0,
            stSum: 0,
            lastSt: 0,
            seen: true,
          };
          this.charData.set(key, cs);
        }
        cs.totalMs += dtMs;
        if (isSpeech || voiced) cs.activeMs += dtMs;
        if (voiced) {
          cs.voicedCount += 1;
          cs.stSum += userSt;
          cs.lastSt = userSt;
          if (Number.isFinite(chObj.st) && /[A-Za-z0-9]/.test(chObj.c)) {
            this.pitchPairs.push({ refSt: chObj.st, userSt });
            if (this.pitchPairs.length > 2400) {
              this.pitchPairs.shift();
            }
          }
        }
      }
    }

    getWordSpeechRatio(wordId) {
      const ws = this.wordMap.get(wordId);
      if (!ws || ws.totalMs <= 0) return 0;
      return clamp(ws.activeMs / Math.max(40, Math.min(ws.refDurMs, ws.totalMs)), 0, 1.35);
    }

    getCharEstimate(wordId, charIdx, fallbackWordRatio) {
      const cs = this.charData.get(`${wordId}:${charIdx}`);
      if (!cs) return null;
      const voiced = cs.voicedCount > 0;
      const activeRatio = cs.totalMs > 0 ? clamp(cs.activeMs / cs.totalMs, 0, 1.2) : 0;
      const ws = this.wordMap.get(wordId);
      const wordAvgSt = ws && ws.userStCount > 0 ? ws.userStSum / ws.userStCount : 0;
      const st = voiced ? cs.stSum / cs.voicedCount : wordAvgSt;
      const hasSpeech = voiced || activeRatio >= 0.25 || (ws && ws.activeMs >= 35);
      return {
        seen: true,
        voiced: voiced || (ws && ws.voicedFrames > 0 && hasSpeech),
        hasSpeech,
        st,
        activeRatio: Math.max(activeRatio, fallbackWordRatio * 0.75),
      };
    }

    computeScore() {
      const words = Array.from(this.wordMap.values()).filter((w) => w.totalMs >= 35);
      if (!words.length) {
        this.lastScore = null;
        return null;
      }

      // 1. Speech participation / timing sync
      let voicedWords = 0;
      let fillAcc = 0;
      const refDurs = [];
      const userDurs = [];

      for (let i = 0; i < words.length; i++) {
        const w = words[i];
        const ratio = w.activeMs / Math.max(35, w.totalMs);
        if (ratio >= 0.2 || w.voicedFrames >= 1) {
          voicedWords++;
          // Ideal voiced coverage of a word is ~0.65..1.05
          const holdQual = 1.0 - clamp(Math.abs(Math.min(1.15, ratio) - 0.82) / 0.82, 0, 1);
          fillAcc += holdQual;
        }
        refDurs.push(w.refDurMs);
        userDurs.push(w.activeMs);
      }

      const syncRatio = voicedWords / words.length;
      const syncScore = clamp(syncRatio * 100, 0, 100);

      // 2. Rhythm & relative duration similarity (scale-invariant cosine similarity + hold fidelity)
      let rhythmScore = 0;
      if (voicedWords > 0) {
        const holdScore = (fillAcc / voicedWords) * 100;
        let dot = 0;
        let nRef = 0;
        let nUsr = 0;
        for (let i = 0; i < refDurs.length; i++) {
          dot += refDurs[i] * userDurs[i];
          nRef += refDurs[i] * refDurs[i];
          nUsr += userDurs[i] * userDurs[i];
        }
        const cosSim = nRef > 0 && nUsr > 0 ? dot / Math.sqrt(nRef * nUsr) : 0;
        // Cosine similarity between positive duration vectors is ~0.6..1.0; stretch informative range
        const propScore = clamp(((cosSim - 0.5) / 0.48) * 100, 0, 100);
        rhythmScore = words.length >= 3
          ? 0.55 * propScore + 0.45 * holdScore
          : holdScore;
      }

      // 3. Intonation contour similarity (speaker-normalized Pearson r + proportional shape)
      let pitchScore = 0;
      const pairs = this.pitchPairs;
      if (pairs.length >= 6) {
        let sumR = 0;
        let sumU = 0;
        for (let i = 0; i < pairs.length; i++) {
          sumR += pairs[i].refSt;
          sumU += pairs[i].userSt;
        }
        const meanR = sumR / pairs.length;
        const meanU = sumU / pairs.length;

        let cov = 0;
        let varR = 0;
        let varU = 0;
        let absErr = 0;
        for (let i = 0; i < pairs.length; i++) {
          const dr = pairs[i].refSt - meanR;
          const du = pairs[i].userSt - meanU;
          cov += dr * du;
          varR += dr * dr;
          varU += du * du;
          absErr += Math.abs(dr - du);
        }

        const stdR = Math.sqrt(varR / pairs.length);
        const stdU = Math.sqrt(varU / pairs.length);
        const mae = absErr / pairs.length;

        // Pearson correlation r (-1..+1): invariant to speaker pitch height & linear stretch
        let corrScore = 50;
        if (stdR > 0.35 && stdU > 0.25) {
          const r = cov / Math.sqrt(varR * varU);
          corrScore = clamp(((r + 0.15) / 1.0) * 100, 0, 100);
        } else if (stdR <= 0.35 && stdU <= 0.8) {
          // Flat target matched with flat delivery
          corrScore = 85;
        }

        // Direct relative semitone shape closeness
        const maeScore = clamp(100 * Math.exp(-mae / 4.2), 0, 100);

        // Monotone guard: gently dampen if native pitch is expressive (> 2.2 st) but learner is flat (< 0.8 st)
        let rangeFactor = 1.0;
        if (stdR > 2.2 && stdU < 0.9) {
          rangeFactor = clamp(0.65 + (stdU / 0.9) * 0.35, 0.65, 1.0);
        }

        pitchScore = (0.62 * corrScore + 0.38 * maeScore) * rangeFactor;
      } else if (pairs.length > 0) {
        let errSum = 0;
        for (let i = 0; i < pairs.length; i++) {
          errSum += Math.abs(pairs[i].refSt - pairs[i].userSt);
        }
        pitchScore = clamp(100 * Math.exp(-(errSum / pairs.length) / 4.5), 0, 100);
      }

      // Silence / participation gate so staying silent never gets an inflated score
      const gate = clamp(syncRatio / 0.45, 0, 1);
      const rawTotal = 0.48 * pitchScore + 0.32 * rhythmScore + 0.20 * syncScore;
      const total = Math.round(clamp(rawTotal * gate, 0, 100));

      this.lastScore = {
        total,
        pitch: Math.round(clamp(pitchScore, 0, 100)),
        rhythm: Math.round(clamp(rhythmScore, 0, 100)),
        sync: Math.round(clamp(syncScore, 0, 100)),
        voicedWords,
        passedWords: words.length,
      };
      return this.lastScore;
    }
  }

  global.ProsodyPractice = {
    detectPitchYIN,
    PitchTracker,
    ProsodyScorer,
  };
})(window);
