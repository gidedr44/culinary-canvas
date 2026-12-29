// javaScript/timer.js
let timerIdCounter = 0;
const alarm = document.getElementById("alarmSound");

// Global registry of timer controls for each card (keyed by card.id)
const timerControls = new Map();

document.getElementById("addTimerBtn").addEventListener("click", createTimer);

// Create a reusable non-blocking modal
function createModal() {
  const modal = document.createElement("div");
  modal.id = "timer-done-modal";
  modal.style.position = "fixed";
  modal.style.left = "0";
  modal.style.top = "0";
  modal.style.width = "100%";
  modal.style.height = "100%";
  modal.style.display = "flex";
  modal.style.alignItems = "center";
  modal.style.justifyContent = "center";
  modal.style.backgroundColor = "rgba(0,0,0,0.4)";
  modal.style.zIndex = "9999";
  modal.style.visibility = "hidden";

  modal.innerHTML = `
    <div style="background:#fff;padding:20px;border-radius:8px;min-width:260px;text-align:center;box-shadow:0 6px 18px rgba(0,0,0,.2);">
      <p style="margin:0 0 12px;font-weight:600">Timer is done!</p>
      <div style="display:flex;gap:8px;justify-content:center;">
        <button id="modal-ok-btn" style="padding:8px 14px;border-radius:6px;border:1px solid #ccc;background:#f5f5f5;cursor:pointer">OK</button>
      </div>
    </div>
  `;

  document.body.appendChild(modal);

  return {
    el: modal,
    show() { modal.style.visibility = "visible"; },
    hide() { modal.style.visibility = "hidden"; }
  };
}
const doneModal = createModal();

function createTimer() {
  const id = timerIdCounter++;
  const container = document.getElementById("timersContainer");

  const card = document.createElement("div");
  card.className = "timer-card";
  card.id = `timer-${id}`;

  card.innerHTML = `
    <div class="wheel-container">
      <div>
        <label for="hours-${id}">Hours</label>
        <select id="hours-${id}" class="ios-wheel hours"></select>
      </div>
      <div>
        <label for="minutes-${id}">Minutes</label>
        <select id="minutes-${id}" class="ios-wheel minutes"></select>
      </div>
      <div>
        <label for="seconds-${id}">Seconds</label>
        <select id="seconds-${id}" class="ios-wheel seconds"></select>
      </div>
    </div>

    <div class="circle-container">
      <svg width="220" height="220">
        <circle cx="110" cy="110" r="100" class="bg-circle"></circle>
        <circle cx="110" cy="110" r="100" class="progress-circle"></circle>
      </svg>
      <div class="circle-text">00:00:00</div>
    </div>

    <div class="button-group">
      <button class="timer-btn start">Start</button>
      <button class="timer-btn stop">Stop</button>
      <button class="timer-btn reset">Reset</button>
      <button class="timer-btn remove-btn remove">Delete</button>
    </div>
  `;

  container.appendChild(card);

  // Populate wheels
  const hours = card.querySelector(".hours");
  const minutes = card.querySelector(".minutes");
  const seconds = card.querySelector(".seconds");

  for (let i = 0; i <= 23; i++)
    hours.innerHTML += `<option value="${i}">${i}</option>`;
  for (let i = 0; i <= 59; i++) {
    minutes.innerHTML += `<option value="${i}">${i}</option>`;
    seconds.innerHTML += `<option value="${i}">${i}</option>`;
  }

  setupTimerLogic(card);
}

function setupTimerLogic(card) {
  let timer = null;          // interval id
  let total = 0;             // remaining seconds
  let original = 0;          // original seconds (for progress)
  let paused = false;        // paused state (manual pause or after modal)
  let wasRunningBeforeModal = false; // helper for resume after modal

  const display = card.querySelector(".circle-text");
  const progressCircle = card.querySelector(".progress-circle");

  const startBtn = card.querySelector(".start");
  const stopBtn = card.querySelector(".stop");
  const resetBtn = card.querySelector(".reset");
  const deleteBtn = card.querySelector(".remove");

  const DASH = 628;

  function updateCircle() {
    // avoid division by zero
    if (!original || original <= 0) {
      progressCircle.style.strokeDashoffset = DASH;
      return;
    }
    // clamp between 0 and DASH
    const ratio = Math.max(0, Math.min(1, total / original));
    progressCircle.style.strokeDashoffset = DASH * ratio;
  }

  function stopAlarm() {
    if (!alarm) return;
    alarm.pause();
    alarm.currentTime = 0;
  }

  function start() {
    stopAlarm();

    if (timer) return; // already running

    // Starting fresh (not resuming)
    if (!paused) {
      const h = +card.querySelector(".hours").value;
      const m = +card.querySelector(".minutes").value;
      const s = +card.querySelector(".seconds").value;

      total = h * 3600 + m * 60 + s;
      original = total;

      if (total <= 0) return;

      display.textContent = format(total);
      updateCircle();
    }

    paused = false;
    stopBtn.textContent = "Stop";

    timer = setInterval(() => {
      // if paused (global modal) we shouldn't decrement; but we handle pauses with clearInterval,
      // so this callback only runs when actually active.
      total--;
      if (total < 0) total = 0;

      display.textContent = format(total);
      updateCircle();

      if (total <= 0) finish();
    }, 1000);
  }

  function pauseInternal() {
    // Pause this timer (clear interval but keep 'paused' true so resume works)
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    paused = true;
    stopBtn.textContent = "Resume";
  }

  function stopOrResume() {
    // Pause (manual)
    if (timer) {
      clearInterval(timer);
      timer = null;
      paused = true;
      stopBtn.textContent = "Resume";
      stopAlarm();
      return;
    }

    // Resume
    if (paused) {
      start();
    }
  }

  function reset() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }

    paused = false;
    stopBtn.textContent = "Stop";

    stopAlarm();

    total = original;
    display.textContent = format(original);
    updateCircle();
  }

  // When a timer finishes:
  function finish() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    paused = false;
    stopBtn.textContent = "Stop";

    // show final state
    total = 0;
    display.textContent = "00:00:00";
    progressCircle.style.strokeDashoffset = DASH;

    stopAlarm();
    alarm.play();

    // === PAUSE other running timers and record which to resume ===
    const toResume = [];
    timerControls.forEach((controls, key) => {
      if (key === card.id) return; // skip this finished timer
      // if controls.isRunning() is true, pause it and mark to resume later
      if (controls.isRunning && controls.isRunning()) {
        controls.pause();
        toResume.push(key);
      }
    });

    // Show non-blocking modal. When dismissed, resume those timers that were running.
    doneModal.show();

    const okBtn = document.getElementById("modal-ok-btn");
    // ensure we only attach one listener at a time
    const handler = () => {
      doneModal.hide();
      stopAlarm();
      // resume previously-running timers
      toResume.forEach(key => {
        const controls = timerControls.get(key);
        if (controls && controls.resume) controls.resume();
      });
      okBtn.removeEventListener("click", handler);
    };
    okBtn.addEventListener("click", handler);
  }

  // register controls for this card in the global map
  timerControls.set(card.id, {
    pause: () => {
      // pause but remember state
      wasRunningBeforeModal = !!timer;
      pauseInternal();
    },
    resume: () => {
      // resume only if it was running previously (so we don't start timers that were stopped earlier)
      if (wasRunningBeforeModal) {
        start();
      }
      wasRunningBeforeModal = false;
    },
    isRunning: () => !!timer
  });

  // Attach listeners
  startBtn.addEventListener("click", start);
  stopBtn.addEventListener("click", stopOrResume);
  resetBtn.addEventListener("click", reset);

  deleteBtn.addEventListener("click", () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    stopAlarm();
    timerControls.delete(card.id);
    card.remove();
  });
}

function format(sec) {
  const h = String(Math.floor(sec / 3600)).padStart(2, "0");
  const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
  const s = String(sec % 60).padStart(2, "0");
  return `${h}:${m}:${s}`;
}
