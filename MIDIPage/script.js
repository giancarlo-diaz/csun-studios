const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");
const scrollViewport = document.querySelector(".piano-roll-scroll");
const pianoRollPanel = document.querySelector(".piano-roll-panel");


const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");

const STEPS_PER_BEAT = 4;
const BEATS_PER_BAR = 4;
const TOTAL_STEPS = STEPS_PER_BEAT * BEATS_PER_BAR;
const SAMPLE_MIDI_NOTE = 60;
const LOWEST_MIDI_NOTE = 45;
const HIGHEST_MIDI_NOTE = 60;
const PITCH_CLASSES = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
];

// Generate every chromatic pitch from C7 down to C2.
const notes = [];

for (let midi = HIGHEST_MIDI_NOTE; midi >= LOWEST_MIDI_NOTE; midi--) {
    notes.push({
        name: getNoteName(midi),
        semitones: midi - SAMPLE_MIDI_NOTE
    });
}

for (const note of notes) {
    const isSharp = note.name.includes("#");
    const row = document.createElement("div");
    row.classList.add("note-row");

    if (isSharp) {
        row.classList.add("sharp-row");
    }

    const keySlot = document.createElement("div");
    keySlot.classList.add("piano-key-slot");

    const key = document.createElement("span");
    key.classList.add("piano-key", isSharp ? "sharp" : "natural");
    key.textContent = note.name;
    keySlot.appendChild(key);
    row.appendChild(keySlot);

    for (let step = 0; step < TOTAL_STEPS; step++) {
        const cell = document.createElement("button");

        cell.dataset.step = step;
        cell.dataset.semitones = note.semitones;

        cell.type = "button";
        cell.classList.add("cell", getGridLineClass(step));
        cell.setAttribute("aria-label", `${note.name}, step ${step + 1}`);
        cell.setAttribute("aria-pressed", "false");

        cell.addEventListener("click", function () {
            const isActive = cell.classList.toggle("active");
            cell.setAttribute("aria-pressed", String(isActive));

            if (isActive) {
                playNote(note.semitones);
                statusMessage.textContent =
                    `${note.name} selected at step ${step + 1}.`;
            } else {
                statusMessage.textContent =
                    `${note.name} deselected at step ${step + 1}.`;
            }
        });

        row.appendChild(cell);
    }

    grid.appendChild(row);
}

function getNoteName(midi) {
    const pitchClass = PITCH_CLASSES[midi % 12];
    const octave = Math.floor(midi / 12) - 1;
    return `${pitchClass}${octave}`;
}

function getGridLineClass(step) {
    if (step === 0) {
        return "bar-start";
    }

    if (step % STEPS_PER_BEAT === 0) {
        return "beat-start";
    }

    return "subdivision";
}

// Preview a note by pitch-shifting the C4 recording.
function playNote(semitones) {
    const audio = new Audio("Piano Note C Sound Effect.mp3");

    // Every 12 semitones doubles the frequency.
    audio.playbackRate = 2 ** (semitones / 12);
    audio.preservesPitch = false;

    audio.play().catch(function (error) {
        console.error("Could not play audio:", error);
        statusMessage.textContent =
            "Audio couldn't play. Check the sound file and browser console.";
    });
}


// Playback settings
const BPM = 120;
const STEP_DURATION = 60000 / BPM / STEPS_PER_BEAT;

let currentStep = 0;
let playbackTimer = null;

// Play all active notes in the current column.
function playStep() {

    // Remove the playhead from the previous column.
    grid.querySelectorAll(".playhead").forEach(cell => {
        cell.classList.remove("playhead");
    });

    // Find every cell belonging to the current column.
    const currentCells = grid.querySelectorAll(
        `[data-step="${currentStep}"]`
    );

    // Check each cell in this column.
    for (const cell of currentCells) {

        // Move the visual playhead to this cell.
        cell.classList.add("playhead");

        // If the cell contains a note, play it.
        if (cell.classList.contains("active")) {
            const semitones = Number(cell.dataset.semitones);
            playNote(semitones);
        }
    }

    // Move to the next column.
    currentStep++;

    // Loop back to the beginning after the final column.
    if (currentStep >= TOTAL_STEPS) {
        currentStep = 0;
    }
}

// Start playback.
function startPlayback() {

    // Prevent multiple playback timers from running.
    if (playbackTimer !== null) {
        return;
    }

    // Always start at the beginning.
    currentStep = 0;

    // Play the first column immediately.
    playStep();

    // Continue advancing through the timeline.
    playbackTimer = setInterval(playStep, STEP_DURATION);
}

// Stop playback.
function stopPlayback() {

    // Stop the repeating timer.
    clearInterval(playbackTimer);
    playbackTimer = null;

    // Remove all playhead highlights.
    grid.querySelectorAll(".playhead").forEach(cell => {
        cell.classList.remove("playhead");
    });

    // Reset playback to the beginning.
    currentStep = 0;
}

// Connect the buttons to their functions.
playButton.addEventListener("click", startPlayback);
stopButton.addEventListener("click", stopPlayback);


clearButton.addEventListener("click", function () {
    const activeCells = grid.querySelectorAll(".cell.active");

    for (const cell of activeCells) {
        cell.classList.remove("active");
        cell.setAttribute("aria-pressed", "false");
    }

    statusMessage.textContent = "All notes cleared.";
});

function updateScrollFades() {
    const maximumScrollTop =
        scrollViewport.scrollHeight - scrollViewport.clientHeight;

    pianoRollPanel.classList.toggle(
        "can-scroll-up",
        scrollViewport.scrollTop > 1
    );
    pianoRollPanel.classList.toggle(
        "can-scroll-down",
        scrollViewport.scrollTop < maximumScrollTop - 1
    );
}

scrollViewport.addEventListener("scroll", updateScrollFades);
window.addEventListener("resize", updateScrollFades);
updateScrollFades();
