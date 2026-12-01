const wordBank = [
    "bugun", "maqsad", "tezlik", "mashq", "diqqat", "natija", "fikr", "harakat",
    "bilim", "yangi", "imkon", "yutuq", "ishonch", "sabr", "qulay", "odat",
    "kelajak", "mehnat", "muvaffaqiyat", "aniqlik", "faol", "sinov", "kuch", "qadam",
    "vaqt", "reja", "o‘sish", "kun", "matn", "kalit", "barmoq", "ko‘nikma",
    "o‘rganish", "tezkor", "mantiq", "mahorat", "natijalar", "muntazam", "diqqatli", "ishga",
    "kirish", "oddiy", "quvvat", "muhim", "boshlash", "davom", "mukammal", "samarali",
    "o‘zgarish", "tajriba", "maqsadga", "intilish", "barqaror", "tinch", "ravon", "foydali",
    "qiziqarli", "topshiriq", "sinchkov", "e’tibor", "yordam", "tartib", "ish", "izchil",
    "dadil", "tugma", "ekran", "klaviatura", "raqam", "harf", "so‘z", "gap"
];

const recordKey = "keyflowBests";
const ui = {
    modeButtons: [...document.querySelectorAll("[data-mode]")],
    timeOptions: document.getElementById("time-options"),
    wordOptions: document.getElementById("word-options"),
    settings: document.getElementById("typing-settings"),
    typingPanel: document.getElementById("typing-panel"),
    typingText: document.getElementById("typing-text"),
    typingInput: document.getElementById("typing-input"),
    textStage: document.getElementById("text-stage"),
    prompt: document.getElementById("stage-prompt"),
    timer: document.getElementById("timer-value"),
    wpm: document.getElementById("wpm-value"),
    accuracy: document.getElementById("accuracy-value"),
    errors: document.getElementById("errors-value"),
    best: document.getElementById("best-value"),
    progress: document.getElementById("progress-value"),
    result: document.getElementById("result-bar"),
    reactionPanel: document.getElementById("reaction-panel"),
    reactionPad: document.getElementById("reaction-pad"),
    reactionMessage: document.getElementById("reaction-message"),
    reactionHint: document.getElementById("reaction-hint"),
    reactionSymbol: document.getElementById("reaction-symbol"),
    reactionLast: document.getElementById("reaction-last"),
    reactionBest: document.getElementById("reaction-best"),
    reactionCount: document.getElementById("reaction-count")
};

let mode = "time";
let selectedSeconds = 30;
let selectedWords = 25;
let textToType = "";
let startedAt = 0;
let timeLeft = selectedSeconds;
let timerId = null;
let finished = false;
let strictMistakes = 0;
let lastValidInput = "";
let reactionState = "idle";
let reactionTimeout = null;
let reactionStartedAt = 0;
let reactionTries = 0;
let storageWarning = "";

function readRecords() {
    try {
        const saved = JSON.parse(localStorage.getItem(recordKey) || "{}");
        return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch (error) {
        storageWarning = `Rekordlarni o‘qib bo‘lmadi: ${error.message}`;
        return {};
    }
}

const records = readRecords();
let reactionBest = Number(records.reaction) || null;

function saveRecords() {
    try {
        localStorage.setItem(recordKey, JSON.stringify(records));
        return true;
    } catch (error) {
        return false;
    }
}

function makeText(count) {
    const words = [];
    for (let index = 0; index < count; index += 1) {
        words.push(wordBank[Math.floor(Math.random() * wordBank.length)]);
    }
    return words.join(" ");
}

function wordCountForTest() {
    return mode === "time" ? 160 : selectedWords;
}

function bestKey() {
    return `${mode}-${mode === "time" ? selectedSeconds : selectedWords}`;
}

function updateBest() {
    const best = records[bestKey()];
    ui.best.textContent = Number.isFinite(best) ? String(best) : "—";
}

function renderText() {
    const typed = ui.typingInput.value;
    let position = 0;
    const words = textToType.split(" ");

    ui.typingText.innerHTML = words.map((word, wordIndex) => {
        const letters = [...word].map(character => {
            const charIndex = position++;
            let classes = "typing-char";
            if (charIndex < typed.length) {
                classes += typed[charIndex] === textToType[charIndex] ? " correct" : " incorrect";
            }
            if (charIndex === typed.length && !finished) classes += " cursor";
            return `<span class="${classes}">${character}</span>`;
        }).join("");

        if (wordIndex === words.length - 1) return `<span class="typing-word">${letters}</span>`;

        const spaceIndex = position++;
        let spaceClass = "typing-char";
        if (spaceIndex < typed.length) {
            spaceClass += typed[spaceIndex] === " " ? " correct" : " incorrect";
        }
        if (spaceIndex === typed.length && !finished) spaceClass += " cursor cursor-space";
        return `<span class="typing-word">${letters}<span class="${spaceClass}">&nbsp;</span></span>`;
    }).join("");
}

function updateStats() {
    const typed = ui.typingInput.value;
    let correct = 0;
    let mistakes = 0;
    for (let index = 0; index < typed.length; index += 1) {
        if (typed[index] === textToType[index]) correct += 1;
        else mistakes += 1;
    }

    const elapsed = startedAt ? Math.max((Date.now() - startedAt) / 1000, 0.1) : 0;
    const wpm = elapsed ? Math.round((correct / 5) / (elapsed / 60)) : 0;
    const accuracy = typed.length ? Math.round(correct / typed.length * 100) : 100;
    ui.wpm.textContent = String(wpm);
    ui.accuracy.textContent = `${accuracy}%`;
    ui.errors.textContent = `${mode === "precision" ? strictMistakes : mistakes} xato`;

    const progress = mode === "time"
        ? (selectedSeconds - timeLeft) / selectedSeconds
        : typed.length / Math.max(textToType.length, 1);
    ui.progress.style.width = `${Math.max(0, Math.min(100, progress * 100))}%`;
    return { wpm, accuracy, mistakes };
}

function clearTypingTimer() {
    window.clearInterval(timerId);
    timerId = null;
}

function resetTest(focusInput) {
    clearTypingTimer();
    startedAt = 0;
    finished = false;
    strictMistakes = 0;
    lastValidInput = "";
    timeLeft = selectedSeconds;
    textToType = makeText(wordCountForTest());

    ui.typingInput.disabled = false;
    ui.typingInput.value = "";
    ui.typingInput.maxLength = textToType.length;
    ui.timer.textContent = String(selectedSeconds);
    ui.wpm.textContent = "0";
    ui.accuracy.textContent = "100%";
    ui.errors.textContent = "0 xato";
    ui.progress.style.width = "0%";
    ui.result.textContent = storageWarning;
    ui.result.hidden = !storageWarning;
    ui.prompt.hidden = false;
    ui.prompt.textContent = "Boshlash uchun shu yerga bosing va yozishni boshlang";

    updateBest();
    renderText();
    if (focusInput) ui.typingInput.focus();
}

function finishTest() {
    if (finished) return;
    finished = true;
    clearTypingTimer();
    ui.typingInput.disabled = true;

    const stats = updateStats();
    const previousBest = Number(records[bestKey()]) || 0;
    const isRecord = stats.wpm > previousBest && stats.wpm > 0;
    let saved = true;
    if (isRecord) {
        records[bestKey()] = stats.wpm;
        saved = saveRecords();
        updateBest();
    }

    ui.prompt.textContent = "Test yakunlandi — qayta boshlash uchun Tab bosing";
    ui.result.textContent = `${stats.wpm} so‘z/daq  ·  ${stats.accuracy}% aniqlik  ·  ${mode === "precision" ? strictMistakes : stats.mistakes} ta xato${isRecord ? "  ·  Yangi rekord!" : ""}${saved ? "" : "  ·  Natija saqlanmadi"}`;
    ui.result.hidden = false;
    renderText();
}

function startTimer() {
    if (startedAt) return;
    startedAt = Date.now();
    ui.prompt.hidden = true;
    timerId = window.setInterval(() => {
        const elapsed = (Date.now() - startedAt) / 1000;
        if (mode === "time") {
            timeLeft = Math.max(0, selectedSeconds - elapsed);
            ui.timer.textContent = String(Math.ceil(timeLeft));
            if (timeLeft <= 0) {
                finishTest();
                return;
            }
        } else {
            ui.timer.textContent = `${Math.floor(elapsed)}s`;
        }
        updateStats();
    }, 100);
}

function setMode(nextMode) {
    if (mode === nextMode) return;
    clearTypingTimer();
    window.clearTimeout(reactionTimeout);
    reactionTimeout = null;
    mode = nextMode;

    ui.modeButtons.forEach(button => {
        const active = button.dataset.mode === mode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
    });

    const isReaction = mode === "reaction";
    ui.settings.hidden = isReaction;
    ui.typingPanel.hidden = isReaction;
    ui.reactionPanel.hidden = !isReaction;
    document.getElementById("typing-footer").hidden = isReaction;
    document.getElementById("reaction-footer").hidden = !isReaction;
    ui.timeOptions.hidden = mode !== "time";
    ui.wordOptions.hidden = mode !== "words";

    if (isReaction) {
        ui.reactionBest.textContent = reactionBest === null ? "—" : String(reactionBest);
        setReactionState("idle", "Tayyor bo‘lsang, boshlashni bos", "Yashil rang chiqqanda tezda bos. Shoshilma!", "◎");
    } else {
        resetTest(false);
    }
}

function setReactionState(state, message, hint, symbol) {
    reactionState = state;
    ui.reactionPad.dataset.state = state;
    ui.reactionMessage.textContent = message;
    ui.reactionHint.textContent = hint;
    ui.reactionSymbol.textContent = symbol;
}

function startReaction() {
    window.clearTimeout(reactionTimeout);
    setReactionState("waiting", "Yashil signalni kut...", "Hozircha bosma — signal tasodifiy vaqtda chiqadi", "…");
    const delay = 1500 + Math.floor(Math.random() * 3001);
    reactionTimeout = window.setTimeout(() => {
        reactionStartedAt = performance.now();
        setReactionState("ready", "HOZIR BOS!", "Signalni ko‘rding — darhol bos", "!");
    }, delay);
}

function react() {
    if (reactionState === "idle" || reactionState === "miss" || reactionState === "result") {
        startReaction();
        return;
    }

    if (reactionState === "waiting") {
        window.clearTimeout(reactionTimeout);
        reactionTimeout = null;
        reactionTries += 1;
        ui.reactionCount.textContent = String(reactionTries);
        setReactionState("miss", "Juda erta!", "Yashil signal chiqqandan keyin bos. Qayta urinib ko‘r.", "×");
        return;
    }

    const reactionMs = Math.round(performance.now() - reactionStartedAt);
    reactionTries += 1;
    const isRecord = reactionBest === null || reactionMs < reactionBest;
    if (isRecord) {
        reactionBest = reactionMs;
        records.reaction = reactionMs;
    }

    ui.reactionLast.textContent = String(reactionMs);
    ui.reactionBest.textContent = String(reactionBest);
    ui.reactionCount.textContent = String(reactionTries);
    const saved = !isRecord || saveRecords();
    setReactionState("result", `${reactionMs} ms`, saved ? "Boshlash uchun yana bosing" : "Rekord saqlanmadi", "✓");
}

ui.modeButtons.forEach(button => button.addEventListener("click", () => setMode(button.dataset.mode)));
ui.timeOptions.addEventListener("click", event => {
    const button = event.target.closest("[data-seconds]");
    if (!button) return;
    selectedSeconds = Number(button.dataset.seconds);
    ui.timeOptions.querySelectorAll("[data-seconds]").forEach(option => {
        option.classList.toggle("active", option === button);
    });
    resetTest(false);
});
ui.wordOptions.addEventListener("click", event => {
    const button = event.target.closest("[data-words]");
    if (!button) return;
    selectedWords = Number(button.dataset.words);
    ui.wordOptions.querySelectorAll("[data-words]").forEach(option => {
        option.classList.toggle("active", option === button);
    });
    resetTest(false);
});

document.getElementById("restart-button").addEventListener("click", () => resetTest(true));
ui.textStage.addEventListener("click", () => {
    if (!finished) ui.typingInput.focus();
});
ui.typingInput.addEventListener("paste", event => event.preventDefault());
ui.typingInput.addEventListener("input", () => {
    if (finished) return;
    const typed = ui.typingInput.value;

    if (mode === "precision") {
        let mistakes = 0;
        for (let index = 0; index < typed.length; index += 1) {
            if (typed[index] !== textToType[index]) mistakes += 1;
        }
        if (mistakes > 0) {
            ui.typingInput.value = lastValidInput;
            strictMistakes += mistakes;
            renderText();
            updateStats();
            return;
        }
        lastValidInput = typed;
    }

    if (typed.length > 0) startTimer();
    renderText();
    updateStats();
    if (mode !== "time" && typed.length >= textToType.length) finishTest();
});
ui.reactionPad.addEventListener("click", react);

document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        if (mode === "reaction" && reactionState === "waiting") {
            window.clearTimeout(reactionTimeout);
            reactionTimeout = null;
            setReactionState("idle", "Sinov bekor qilindi", "Boshlash uchun bosing", "◎");
        } else if (document.activeElement === ui.typingInput) {
            ui.typingInput.blur();
        }
        return;
    }

    if (mode === "reaction" && event.code === "Space") {
        event.preventDefault();
        react();
    } else if (mode !== "reaction" && event.key === "Tab" && !event.shiftKey && document.activeElement === ui.typingInput) {
        event.preventDefault();
        resetTest(true);
    }
});

resetTest(false);