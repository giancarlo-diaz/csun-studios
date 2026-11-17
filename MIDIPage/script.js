// ELEMENTS

const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");
const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");
const scrollViewport = document.querySelector(".piano-roll-scroll");
const pianoRollPanel = document.querySelector(".piano-roll-panel");


// SETTINGS

const STEPS_PER_BEAT = 4;
const BEATS_PER_BAR = 4;
const TOTAL_STEPS = STEPS_PER_BEAT * BEATS_PER_BAR;

const BPM = 120;
const STEP_DURATION = 60 / BPM / STEPS_PER_BEAT; // seconds per step

const SCHEDULER_INTERVAL = 25; // ms between scheduler checks
const SCHEDULE_AHEAD = 0.12;   // seconds of notes scheduled in advance

const SAMPLE_URL = "ReworkPianoSound.mp3";
const SAMPLE_MIDI_NOTE = 60;   // the sample is a recording of C4
const LOWEST_MIDI_NOTE = 40;
const HIGHEST_MIDI_NOTE = 70;

const PITCH_CLASSES = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
];


// STATE

// Which notes (as semitone offsets) are on at each step.
// Playback reads from this, so it never has to touch the DOM.
const stepNotes = Array.from({ length: TOTAL_STEPS }, () => new Set());

// Cells grouped by column. Only used to draw the playhead.
const cellsByStep = Array.from({ length: TOTAL_STEPS }, () => []);


// BUILD THE PIANO ROLL

function getNoteName(midi) {
    return PITCH_CLASSES[midi % 12] + (Math.floor(midi / 12) - 1);
}

function getGridLineClass(step) {
    if (step === 0) return "bar-start";
    if (step % STEPS_PER_BEAT === 0) return "beat-start";
    return "subdivision";
}

function buildGrid() {

    // Work out the per-column class once instead of once per cell.
    const gridLineClasses = Array.from(
        { length: TOTAL_STEPS },
        (_, step) => `cell ${getGridLineClass(step)}`
    );

    // Build everything off-screen, then insert it in one go.
    const fragment = document.createDocumentFragment();

    for (let midi = HIGHEST_MIDI_NOTE; midi >= LOWEST_MIDI_NOTE; midi--) {

        const name = getNoteName(midi);
        const semitones = midi - SAMPLE_MIDI_NOTE;
        const isSharp = name.includes("#");

        const row = document.createElement("div");
        row.className = isSharp ? "note-row sharp-row" : "note-row";

        const keySlot = document.createElement("div");
        keySlot.className = "piano-key-slot";

        const key = document.createElement("span");
        key.className = `piano-key ${isSharp ? "sharp" : "natural"}`;
        key.textContent = name;

        keySlot.appendChild(key);
        row.appendChild(keySlot);

        for (let step = 0; step < TOTAL_STEPS; step++) {

            const cell = document.createElement("button");

            cell.type = "button";
            cell.className = gridLineClasses[step];
            cell.dataset.step = step;
            cell.dataset.semitones = semitones;
            cell.dataset.note = name;
            cell.setAttribute("aria-label", `${name}, step ${step + 1}`);
            cell.setAttribute("aria-pressed", "false");

            cellsByStep[step].push(cell);
            row.appendChild(cell);
        }

        fragment.appendChild(row);
    }

    grid.appendChild(fragment);
}

buildGrid();


// One click listener for the whole grid (event delegation)
// instead of one listener per cell.
grid.addEventListener("click", function (event) {

    const cell = event.target.closest(".cell");

    if (!cell) return;

    const step = Number(cell.dataset.step);
    const semitones = Number(cell.dataset.semitones);

    const isActive = cell.classList.toggle("active");
    cell.setAttribute("aria-pressed", String(isActive));

    if (isActive) {
        stepNotes[step].add(semitones);
        playNote(semitones); // preview
    } else {
        stepNotes[step].delete(semitones);
    }

    statusMessage.textContent =
        `${cell.dataset.note} ${isActive ? "selected" : "deselected"} at step ${step + 1}.`;
});


// AUDIO ENGINE

let audioContext = null;
let masterGain = null;
let sampleBuffer = null;
let sampleLoadPromise = null;

// Every note currently playing or scheduled, so Stop can silence them.
const activeSources = new Set();

// Create the audio context once, then download and decode the sample once.
function loadAudio() {

    if (!audioContext) {

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
            return Promise.reject(
                new Error("Web Audio API is not supported.")
            );
        }

        audioContext = new AudioContextClass();

        masterGain = audioContext.createGain();
        masterGain.gain.value = 0.8;
        masterGain.connect(audioContext.destination);
    }

    if (!sampleLoadPromise) {

        sampleLoadPromise = fetch(SAMPLE_URL)
            .then(function (response) {

                if (!response.ok) {
                    throw new Error("Could not load the piano sample.");
                }

                return response.arrayBuffer();
            })
            .then(function (data) {
                return audioContext.decodeAudioData(data);
            })
            .then(function (buffer) {
                sampleBuffer = buffer;
            })
            .catch(function (error) {

                // Allow another attempt if loading fails.
                sampleLoadPromise = null;

                throw error;
            });
    }

    return sampleLoadPromise;
}

// Browsers only allow audio after a user interaction, so resume if needed.
async function prepareAudio() {

    await loadAudio();

    if (audioContext.state !== "running") {
        await audioContext.resume();
    }
}

// Start downloading the sample right away.
loadAudio().catch(function (error) {
    console.error("Audio preload failed:", error);
});

// Play one note at an exact time on the audio clock.
function scheduleNote(semitones, startTime) {

    const source = audioContext.createBufferSource();

    source.buffer = sampleBuffer;

    // Each semitone changes playback speed by 2^(1/12).
    source.playbackRate.value = 2 ** (semitones / 12);

    source.connect(masterGain);

    activeSources.add(source);

    source.onended = function () {
        activeSources.delete(source);
        source.disconnect();
    };

    source.start(startTime);
}

// Preview a note when the user turns a cell on.
async function playNote(semitones) {

    try {
        await prepareAudio();
        scheduleNote(semitones, audioContext.currentTime + 0.01);

    } catch (error) {
        console.error("Could not preview note:", error);

        statusMessage.textContent =
            "Could not play note. Check the sample file and browser console.";
    }
}


// PLAYBACK

let isPlaying = false;
let currentStep = 0;
let nextStepTime = 0;
let playbackStartTime = 0;
let playbackTimer = null;
let animationFrame = null;
let playheadStep = -1;

// Schedule every note that falls inside the look-ahead window.
function scheduler() {

    const scheduleUntil = audioContext.currentTime + SCHEDULE_AHEAD;

    while (nextStepTime <= scheduleUntil) {

        for (const semitones of stepNotes[currentStep]) {
            scheduleNote(semitones, nextStepTime);
        }

        nextStepTime += STEP_DURATION;
        currentStep = (currentStep + 1) % TOTAL_STEPS;
    }
}

function setPlayhead(step) {

    if (playheadStep !== -1) {
        for (const cell of cellsByStep[playheadStep]) {
            cell.classList.remove("playhead");
        }
    }

    if (step !== -1) {
        for (const cell of cellsByStep[step]) {
            cell.classList.add("playhead");
        }
    }

    playheadStep = step;
}

// Runs every frame, but only touches the DOM when the column changes.
function updatePlayhead() {

    const elapsed = audioContext.currentTime - playbackStartTime;

    if (elapsed >= 0) {

        const step = Math.floor(elapsed / STEP_DURATION) % TOTAL_STEPS;

        if (step !== playheadStep) {
            setPlayhead(step);
        }
    }

    animationFrame = requestAnimationFrame(updatePlayhead);
}

async function startPlayback() {

    if (isPlaying) return;

    isPlaying = true;

    try {
        await prepareAudio();

        // Stop was pressed while loading, or another Play already started.
        if (!isPlaying || playbackTimer) return;

        playbackStartTime = audioContext.currentTime + 0.05;
        currentStep = 0;
        nextStepTime = playbackStartTime;

        scheduler();
        playbackTimer = setInterval(scheduler, SCHEDULER_INTERVAL);
        animationFrame = requestAnimationFrame(updatePlayhead);

        statusMessage.textContent = "Playing.";

    } catch (error) {
        console.error("Playback error:", error);

        isPlaying = false;

        statusMessage.textContent =
            "Could not start playback. Check the sample file and browser console.";
    }
}

function stopPlayback() {

    isPlaying = false;

    clearInterval(playbackTimer);
    playbackTimer = null;

    cancelAnimationFrame(animationFrame);
    animationFrame = null;

    for (const source of activeSources) {
        try {
            source.stop();
        } catch (error) {
            // Already stopped.
        }
    }

    activeSources.clear();

    setPlayhead(-1);
    currentStep = 0;

    statusMessage.textContent = "Playback stopped.";
}

function clearPianoRoll() {

    // Only visit cells that are actually on.
    for (const cell of grid.querySelectorAll(".cell.active")) {
        cell.classList.remove("active");
        cell.setAttribute("aria-pressed", "false");
    }

    for (const notes of stepNotes) {
        notes.clear();
    }

    statusMessage.textContent = "Piano roll cleared.";
}

playButton.addEventListener("click", startPlayback);
stopButton.addEventListener("click", stopPlayback);
clearButton.addEventListener("click", clearPianoRoll);


// SCROLL FADES

function updateScrollFades() {

    const maxScrollTop =
        scrollViewport.scrollHeight - scrollViewport.clientHeight;

    pianoRollPanel.classList.toggle(
        "can-scroll-up",
        scrollViewport.scrollTop > 1
    );

    pianoRollPanel.classList.toggle(
        "can-scroll-down",
        scrollViewport.scrollTop < maxScrollTop - 1
    );
}

scrollViewport.addEventListener("scroll", updateScrollFades, { passive: true });
window.addEventListener("resize", updateScrollFades);

updateScrollFades();