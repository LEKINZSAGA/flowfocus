(function () {
  "use strict";

  /* ===== Constants ===== */
  var MODES = {
    focus: { duration: 25 * 60, label: "Focus", finishMsg: "Focus session complete! Take a break." },
    "short-break": { duration: 5 * 60, label: "Short Break", finishMsg: "Break is over! Ready to focus again?" },
  };

  var RING_CIRCUMFERENCE = 2 * Math.PI * 120; // r=120

  /* ===== State ===== */
  var state = {
    mode: "focus",
    totalSeconds: MODES.focus.duration,
    remainingSeconds: MODES.focus.duration,
    running: false,
    intervalId: null,
    sessions: 0,
  };

  /* ===== DOM refs ===== */
  var elApp = document.querySelector(".app");
  var elMinutes = document.getElementById("timer-minutes");
  var elSeconds = document.getElementById("timer-seconds");
  var elColon = document.querySelector(".timer-colon");
  var elLabel = document.getElementById("timer-label");
  var elBtnStart = document.getElementById("btn-start");
  var elBtnStartText = document.getElementById("btn-start-text");
  var elBtnReset = document.getElementById("btn-reset");
  var elIconPlay = elBtnStart.querySelector(".icon-play");
  var elIconPause = elBtnStart.querySelector(".icon-pause");
  var elProgress = document.querySelector(".timer-ring__progress");
  var elRingWrapper = document.querySelector(".timer-ring-wrapper");
  var elNotification = document.getElementById("notification");
  var elNotificationText = document.getElementById("notification-text");
  var elNotificationClose = document.getElementById("notification-close");
  var elSessionCount = document.getElementById("session-count");
  var elModeTabs = document.querySelectorAll(".mode-tab");

  /* ===== Init ===== */
  elProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
  elProgress.style.strokeDashoffset = "0";
  renderDisplay();
  updateTitle();

  /* ===== Event Listeners ===== */
  elBtnStart.addEventListener("click", handleStartPause);
  elBtnReset.addEventListener("click", handleReset);
  elNotificationClose.addEventListener("click", hideNotification);

  elModeTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var mode = tab.getAttribute("data-mode");
      if (mode !== state.mode) {
        switchMode(mode);
      }
    });
  });

  /* Keyboard shortcuts */
  document.addEventListener("keydown", function (e) {
    if (e.code === "Space" && e.target === document.body) {
      e.preventDefault();
      handleStartPause();
    }
    if (e.code === "KeyR" && e.target === document.body) {
      handleReset();
    }
  });

  /* ===== Core Logic ===== */
  function handleStartPause() {
    if (state.running) {
      pause();
    } else {
      start();
    }
  }

  function start() {
    if (state.remainingSeconds <= 0) return;

    state.running = true;
    elRingWrapper.classList.remove("finished");
    hideNotification();
    updateControls();
    updateLabel("running");

    var lastTick = Date.now();

    state.intervalId = setInterval(function () {
      var now = Date.now();
      var elapsed = Math.floor((now - lastTick) / 1000);

      if (elapsed >= 1) {
        state.remainingSeconds = Math.max(0, state.remainingSeconds - elapsed);
        lastTick = now;
        renderDisplay();
        updateProgress();
        updateTitle();

        if (state.remainingSeconds <= 0) {
          complete();
        }
      }
    }, 250);
  }

  function pause() {
    state.running = false;
    clearInterval(state.intervalId);
    state.intervalId = null;
    updateControls();
    updateLabel("paused");
    updateTitle();
  }

  function handleReset() {
    state.running = false;
    clearInterval(state.intervalId);
    state.intervalId = null;
    state.remainingSeconds = state.totalSeconds;
    elRingWrapper.classList.remove("finished");
    hideNotification();
    renderDisplay();
    updateProgress();
    updateControls();
    updateLabel("ready");
    updateTitle();
  }

  function complete() {
    state.running = false;
    clearInterval(state.intervalId);
    state.intervalId = null;

    if (state.mode === "focus") {
      state.sessions++;
      elSessionCount.textContent = state.sessions;
    }

    elRingWrapper.classList.add("finished");
    updateControls();
    updateLabel("complete");
    showNotification(MODES[state.mode].finishMsg);
    playAlertSound();
    requestBrowserNotification(MODES[state.mode].finishMsg);
    updateTitle();
  }

  function switchMode(mode) {
    state.running = false;
    clearInterval(state.intervalId);
    state.intervalId = null;
    state.mode = mode;
    state.totalSeconds = MODES[mode].duration;
    state.remainingSeconds = MODES[mode].duration;

    elApp.setAttribute("data-mode", mode);
    elRingWrapper.classList.remove("finished");
    hideNotification();

    elModeTabs.forEach(function (tab) {
      var isActive = tab.getAttribute("data-mode") === mode;
      tab.classList.toggle("active", isActive);
      tab.setAttribute("aria-selected", isActive ? "true" : "false");
    });

    renderDisplay();
    updateProgress();
    updateControls();
    updateLabel("ready");
    updateTitle();
  }

  /* ===== Rendering Helpers ===== */
  function renderDisplay() {
    var m = Math.floor(state.remainingSeconds / 60);
    var s = state.remainingSeconds % 60;
    elMinutes.textContent = pad(m);
    elSeconds.textContent = pad(s);
  }

  function updateProgress() {
    var fraction = 1 - state.remainingSeconds / state.totalSeconds;
    var offset = fraction * RING_CIRCUMFERENCE;
    elProgress.style.strokeDashoffset = offset;
  }

  function updateControls() {
    var isRunning = state.running;
    var isFinished = state.remainingSeconds <= 0;

    elIconPlay.classList.toggle("hidden", isRunning);
    elIconPause.classList.toggle("hidden", !isRunning);
    elBtnStartText.textContent = isRunning ? "Pause" : "Start";
    elBtnStart.setAttribute("aria-label", isRunning ? "Pause timer" : "Start timer");

    elBtnStart.disabled = isFinished && !isRunning;
    elBtnReset.disabled = state.remainingSeconds === state.totalSeconds && !isRunning;

    elColon.classList.toggle("blink", isRunning);
  }

  function updateLabel(status) {
    var modeLabel = MODES[state.mode].label;
    switch (status) {
      case "running":
        elLabel.textContent = modeLabel + " in progress\u2026";
        break;
      case "paused":
        elLabel.textContent = modeLabel + " paused";
        break;
      case "complete":
        elLabel.textContent = modeLabel + " complete!";
        break;
      default:
        elLabel.textContent = "Ready to " + (state.mode === "focus" ? "focus" : "take a break");
    }
  }

  function updateTitle() {
    var m = Math.floor(state.remainingSeconds / 60);
    var s = state.remainingSeconds % 60;
    var prefix = state.running ? "\u25B6 " : "";
    document.title = prefix + pad(m) + ":" + pad(s) + " \u2014 Pomodoro";
  }

  /* ===== Notification ===== */
  function showNotification(message) {
    elNotificationText.textContent = message;
    elNotification.classList.remove("hidden", "hiding");
    clearTimeout(showNotification._hideTimer);
    showNotification._hideTimer = setTimeout(hideNotification, 8000);
  }

  function hideNotification() {
    if (elNotification.classList.contains("hidden")) return;
    elNotification.classList.add("hiding");
    clearTimeout(hideNotification._animTimer);
    hideNotification._animTimer = setTimeout(function () {
      elNotification.classList.add("hidden");
      elNotification.classList.remove("hiding");
    }, 300);
  }

  function requestBrowserNotification(message) {
    if (!("Notification" in window)) return;
    if (Notification.permission === "granted") {
      new Notification("Pomodoro Timer", { body: message, icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='0.9em' font-size='80'>🍅</text></svg>" });
    } else if (Notification.permission !== "denied") {
      Notification.requestPermission().then(function (perm) {
        if (perm === "granted") {
          new Notification("Pomodoro Timer", { body: message });
        }
      });
    }
  }

  /* ===== Audio Alert ===== */
  function playAlertSound() {
    try {
      var ctx = new (window.AudioContext || window.webkitAudioContext)();

      function playTone(freq, startTime, duration) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.15, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + duration);
      }

      var now = ctx.currentTime;
      playTone(523.25, now, 0.2);
      playTone(659.25, now + 0.2, 0.2);
      playTone(783.99, now + 0.4, 0.35);
    } catch (e) {
      /* Web Audio API not available — fail silently */
    }
  }

  /* ===== Utilities ===== */
  function pad(n) {
    return n < 10 ? "0" + n : String(n);
  }
})();