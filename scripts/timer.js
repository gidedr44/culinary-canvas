// timer.js - Several kitchen timers at once
//
// Each timer remembers the time it will finish instead of counting ticks, so it stays right
// when the tab is in the background or the page is closed and opened again.

const STORAGE_KEY = 'kitchenTimers';
const CIRCLE_LENGTH = 628;

const container = document.getElementById('timersContainer');
const alarm = document.getElementById('alarmSound');
const doneDialog = document.getElementById('doneDialog');
const doneText = document.getElementById('doneText');

// Each timer: { id, name, total, left, endsAt }. endsAt is null unless it is running.
let timers = [];
const finished = [];

function loadTimers() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(saved) ? saved.filter(timer => Number.isFinite(timer?.total) && Number.isFinite(timer?.left)) : [];
    } catch {
        return [];
    }
}

function saveTimers() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(timers));
}

function secondsLeft(timer) {
    return timer.endsAt ? Math.max(0, Math.ceil((timer.endsAt - Date.now()) / 1000)) : timer.left;
}

function format(seconds) {
    return [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60]
        .map(part => String(part).padStart(2, '0')).join(':');
}

const timerName = timer => timer.name || `Timer ${timers.indexOf(timer) + 1}`;

// ========== CARDS ==========
function options(max, selected) {
    return Array.from({ length: max + 1 }, (_, i) => `<option ${i === selected ? 'selected' : ''}>${i}</option>`).join('');
}

function addCard(timer) {
    const { id, total } = timer;
    const card = document.createElement('div');
    card.className = 'timer-card';
    card.id = `timer-${id}`;
    card.innerHTML = `
        <input class="form-control timer-name" type="text" maxlength="40" aria-label="Timer name"
               placeholder="What's cooking? (optional)" value="${escapeHtml(timer.name)}">

        <div class="wheel-container">
            <div>
                <label for="hours-${id}">Hours</label>
                <select id="hours-${id}" class="form-select hours">${options(23, Math.floor(total / 3600))}</select>
            </div>
            <div>
                <label for="minutes-${id}">Minutes</label>
                <select id="minutes-${id}" class="form-select minutes">${options(59, Math.floor((total % 3600) / 60))}</select>
            </div>
            <div>
                <label for="seconds-${id}">Seconds</label>
                <select id="seconds-${id}" class="form-select seconds">${options(59, total % 60)}</select>
            </div>
        </div>

        <div class="circle-container">
            <svg width="220" height="220" aria-hidden="true">
                <circle cx="110" cy="110" r="100" class="bg-circle"></circle>
                <circle cx="110" cy="110" r="100" class="progress-circle"></circle>
            </svg>
            <div class="circle-text" role="timer"></div>
        </div>

        <div class="button-group">
            <button type="button" class="timer-btn start"></button>
            <button type="button" class="timer-btn reset">Reset</button>
            <button type="button" class="timer-btn remove-btn remove">Delete</button>
        </div>
    `;
    container.appendChild(card);

    card.querySelector('.timer-name').addEventListener('input', event => {
        timer.name = event.target.value.trim();
        saveTimers();
    });

    card.querySelector('.wheel-container').addEventListener('change', () => {
        const value = part => Number(card.querySelector(`.${part}`).value);
        timer.total = value('hours') * 3600 + value('minutes') * 60 + value('seconds');
        timer.left = timer.total;
        update(timer);
    });

    card.querySelector('.start').addEventListener('click', () => {
        if (timer.endsAt) {
            timer.left = secondsLeft(timer);
            timer.endsAt = null;
        } else {
            if (timer.left <= 0) timer.left = timer.total;
            timer.endsAt = Date.now() + timer.left * 1000;
            unlockAlarm();
        }
        update(timer);
    });

    card.querySelector('.reset').addEventListener('click', () => {
        timer.endsAt = null;
        timer.left = timer.total;
        update(timer);
    });

    card.querySelector('.remove').addEventListener('click', () => {
        timers = timers.filter(other => other !== timer);
        card.remove();
        saveTimers();
    });

    draw(timer);
}

function draw(timer) {
    const card = document.getElementById(`timer-${timer.id}`);
    const left = secondsLeft(timer);
    const running = Boolean(timer.endsAt);
    const paused = !running && left > 0 && left < timer.total;

    card.querySelector('.circle-text').textContent = format(left);
    card.querySelector('.progress-circle').style.strokeDashoffset = timer.total ? CIRCLE_LENGTH * (1 - left / timer.total) : CIRCLE_LENGTH;
    const start = card.querySelector('.start');
    start.textContent = running ? 'Pause' : paused ? 'Resume' : 'Start';
    start.disabled = timer.total === 0;
    card.querySelectorAll('select').forEach(select => { select.disabled = running || paused; });
}

function update(timer) {
    draw(timer);
    saveTimers();
}

// ========== FINISHING ==========
// Browsers only allow sound after a click, so get the alarm ready when a timer starts
function unlockAlarm() {
    if (!alarm.paused) return;
    alarm.muted = true;
    alarm.play().then(() => {
        if (!finished.length) alarm.pause();
        alarm.currentTime = 0;
    }).catch(() => { }).finally(() => { alarm.muted = false; });
}

function finish(timer) {
    timer.endsAt = null;
    timer.left = 0;
    update(timer);

    // Other timers keep running while this message is open
    finished.push(timerName(timer));
    doneText.textContent = finished.length === 1 ? `${finished[0]} is done!` : `Done: ${finished.join(', ')}`;
    document.title = '⏰ Timer done!';
    if (!doneDialog.open) doneDialog.showModal();
    alarm.currentTime = 0;
    alarm.play().catch(() => { });
}

doneDialog.addEventListener('close', () => {
    finished.length = 0;
    alarm.pause();
    alarm.currentTime = 0;
    document.title = 'Timers - The Culinary Canvas';
});

function tick() {
    timers.filter(timer => timer.endsAt).forEach(timer => {
        if (secondsLeft(timer) <= 0) finish(timer);
        else draw(timer);
    });
}

// ========== START ==========
function createTimer(minutes = 0) {
    const timer = {
        id: Math.max(-1, ...timers.map(other => other.id)) + 1,
        name: '',
        total: minutes * 60,
        left: minutes * 60,
        endsAt: null
    };
    timers.push(timer);
    addCard(timer);
    saveTimers();
    return timer;
}

document.getElementById('addTimerBtn').addEventListener('click', () => {
    const timer = createTimer();
    document.getElementById(`timer-${timer.id}`).scrollIntoView({ behavior: 'smooth', block: 'center' });
});

timers = loadTimers().map((timer, i) => ({ ...timer, id: i, name: String(timer.name || '') }));
timers.forEach(addCard);
if (!timers.length) createTimer(10);
tick();
setInterval(tick, 250);
