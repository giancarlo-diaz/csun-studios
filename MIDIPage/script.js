
// ==========================================
// HTML ELEMENTS
// ==========================================

const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");
const scrollViewport = document.querySelector(".piano-roll-scroll");
const pianoRollPanel = document.querySelector(".piano-roll-panel");

const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");


// ==========================================
// PIANO ROLL SETTINGS
// ==========================================

const STEPS_PER_BEAT = 4;
const BEATS_PER_BAR = 4;
const TOTAL_STEPS = STEPS_PER_BEAT * BEATS_PER_BAR;

// The audio sample is a recording of C4 (MIDI note 60).
const SAMPLE_MIDI_NOTE = 60;

// The piano roll currently displays A2 through C4.
const LOWEST_MIDI_NOTE = 45;
const HIGHEST_MIDI_NOTE = 60;

const PITCH_CLASSES = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
];


// ==========================================
// NOTE GENERATION
// ==========================================

const notes = [];

for (
    let midi = HIGHEST_MIDI_NOTE;
    midi >= LOWEST_MIDI_NOTE;
    midi--
) {
    notes.push({
        name: getNoteName(midi),
        semitones: midi - SAMPLE_MIDI_NOTE
    });
}


// Store every cell by its step/column.
// This makes it easier to play notes in a column together.
const cellsByStep = Array.from(
    { length: TOTAL_STEPS },
    () => []
);


// ==========================================
// BUILD THE PIANO ROLL
// ==========================================

for (const note of notes) {

    const isSharp = note.name.includes("#");

    const row = document.createElement("div");
    row.classList.add("note-row");

    if (isSharp) {
        row.classList.add("sharp-row");
    }


    // Create the piano key label.
    const keySlot = document.createElement("div");
    keySlot.classList.add("piano-key-slot");

    const key = document.createElement("span");

    key.classList.add(
        "piano-key",
        isSharp ? "sharp" : "natural"
    );

    key.textContent = note.name;

    keySlot.appendChild(key);
    row.appendChild(keySlot);


    // Create the 16 steps for this note.
    for (let step = 0; step < TOTAL_STEPS; step++) {

        const cell = document.createElement("button");

        cell.type = "button";

        cell.dataset.step = step;
        cell.dataset.semitones = note.semitones;

        cell.classList.add(
            "cell",
            getGridLineClass(step)
        );

        cell.setAttribute(
            "aria-label",
            `${note.name}, step ${step + 1}`
        );

        cell.setAttribute("aria-pressed", "false");

        // Store this cell in its corresponding column.
        cellsByStep[step].push(cell);


        // Toggle the note on or off when clicked.
        cell.addEventListener("click", function () {

            const isActive = cell.classList.toggle("active");

            cell.setAttribute(
                "aria-pressed",
                String(isActive)
            );

            if (isActive) {

                // Preview the note when it is activated.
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


// ==========================================
// HELPER FUNCTIONS
// ==========================================

// Convert a MIDI number into a note name.
function getNoteName(midi) {

    const pitchClass = PITCH_CLASSES[midi % 12];

    const octave = Math.floor(midi / 12) - 1;

    return `${pitchClass}${octave}`;
}


// Determine which grid line style a step should use.
function getGridLineClass(step) {

    if (step === 0) {
        return "bar-start";
    }

    if (step % STEPS_PER_BEAT === 0) {
        return "beat-start";
    }

    return "subdivision";
}


// ==========================================
// AUDIO ENGINE
// ==========================================

// The browser's Web Audio API.
let audioContext = null;

// The decoded piano sample.
let sampleBuffer = null;

// Keeps track of an ongoing sample download/decode.
let sampleLoadPromise = null;

// Master volume control.
let masterGain = null;

// Track every currently playing note.
// Stop can use this to silence all of them.
const activeSources = new Set();


// ==========================================
// LOAD AUDIO SAMPLE
// ==========================================

async function loadAudioSample() {

    // Create the audio context only once.
    if (!audioContext) {

        const AudioContextClass =
            window.AudioContext || window.webkitAudioContext;

        if (!AudioContextClass) {
            throw new Error("Web Audio API is not supported.");
        }

        audioContext = new AudioContextClass();

        masterGain = audioContext.createGain();
        masterGain.gain.value = 0.8;

        masterGain.connect(audioContext.destination);
    }


    // Only download and decode the sample once.
    if (!sampleBuffer) {

        // Prevent multiple simultaneous downloads.
        if (!sampleLoadPromise) {

            sampleLoadPromise = (async function () {

                const response = await fetch(
                    "Piano Note C Sound Effect.mp3"
                );

                if (!response.ok) {
                    throw new Error("Could not load the piano sample.");
                }

                const audioData = await response.arrayBuffer();

                sampleBuffer = await audioContext.decodeAudioData(
                    audioData
                );

            })().catch(function (error) {

                // Allow another attempt if loading fails.
                sampleLoadPromise = null;

                throw error;
            });
        }

        await sampleLoadPromise;
    }
}


// ==========================================
// PREPARE AUDIO
// ==========================================

async function prepareAudio() {

    await loadAudioSample();

    // Browsers require audio to be resumed after a user interaction.
    if (audioContext.state !== "running") {
        await audioContext.resume();
    }
}


// Start loading the sample as the page initializes.
// The browser will still wait for a user interaction to play audio.
loadAudioSample().catch(function (error) {
    console.error("Audio preload failed:", error);
});


// ==========================================
// PLAY A NOTE
// ==========================================

// Preview a note when the user clicks an empty cell.
async function playNote(semitones) {

    try {

        await prepareAudio();

        const startTime = audioContext.currentTime + 0.01;

        scheduleNote(semitones, startTime);

    } catch (error) {

        console.error("Could not preview note:", error);

        statusMessage.textContent =
            "Could not play note. Check the sample file and browser console.";
    }
}


// ==========================================
// SCHEDULE A NOTE
// ==========================================

// Play a note at a precise audio-clock time.
function scheduleNote(semitones, startTime) {

    const source = audioContext.createBufferSource();

    // Reuse the already-decoded sample.
    source.buffer = sampleBuffer;

    // Change pitch relative to the C4 recording.
    source.playbackRate.value = 2 ** (semitones / 12);

    // Connect the note to the master volume.
    source.connect(masterGain);

    // Track the source so Stop can silence it.
    activeSources.add(source);

    source.onended = function () {

        activeSources.delete(source);

        source.disconnect();
    };

    // Schedule the note using the audio clock.
    source.start(startTime);
}


// ==========================================
// PLAYBACK SETTINGS
// ==========================================

const BPM = 120;

// Each beat contains four sixteenth-note steps.
const STEP_DURATION = 60 / BPM / STEPS_PER_BEAT;

// How frequently JavaScript checks for upcoming notes.
const SCHEDULER_INTERVAL = 25;

// How far ahead notes are scheduled.
const SCHEDULE_AHEAD = 0.12;

let currentStep = 0;
let nextStepTime = 0;

let playbackTimer = null;
let animationFrame = null;

let playbackStartTime = 0;

let isPlaying = false;
let isLoading = false;

let loadRequestId = 0;

let lastVisualStep = -1;


// ==========================================
// NOTE SCHEDULING
// ==========================================

// Schedule all active notes in a particular column.
function scheduleStep(step, time) {

    const cells = cellsByStep[step];

    for (const cell of cells) {

        if (cell.classList.contains("active")) {

            const semitones = Number(
                cell.dataset.semitones
            );

            scheduleNote(semitones, time);
        }
    }
}


// ==========================================
// AUDIO SCHEDULER
// ==========================================

// Schedule upcoming notes before they need to play.
function scheduler() {

    const scheduleUntil =
        audioContext.currentTime + SCHEDULE_AHEAD;

    while (nextStepTime <= scheduleUntil) {

        scheduleStep(currentStep, nextStepTime);

        // Advance to the next column.
        nextStepTime += STEP_DURATION;

        currentStep++;

        // Loop back to the beginning.
        if (currentStep >= TOTAL_STEPS) {
            currentStep = 0;
        }
    }
}


// ==========================================
// VISUAL PLAYHEAD
// ==========================================

function updatePlayhead() {

    if (!isPlaying) {
        return;
    }

    // Calculate the current step using the audio clock.
    const elapsedTime =
        audioContext.currentTime - playbackStartTime;

    // Wait until the scheduled playback start time.
    if (elapsedTime < 0) {
        animationFrame = requestAnimationFrame(updatePlayhead);
        return;
    }

    const step =
        Math.floor(elapsedTime / STEP_DURATION) % TOTAL_STEPS;


    // Only update the HTML when the playhead changes columns.
    if (step !== lastVisualStep) {

        // Remove the previous playhead.
        if (lastVisualStep !== -1) {

            for (const cell of cellsByStep[lastVisualStep]) {
                cell.classList.remove("playhead");
            }
        }

        // Highlight the new column.
        for (const cell of cellsByStep[step]) {
            cell.classList.add("playhead");
        }

        lastVisualStep = step;
    }

    // Update the playhead again on the next animation frame.
    animationFrame = requestAnimationFrame(updatePlayhead);
}


// ==========================================
// START PLAYBACK
// ==========================================

async function startPlayback() {

    // Prevent duplicate playback or loading requests.
    if (isPlaying || isLoading) {
        return;
    }

    isLoading = true;

    const requestId = ++loadRequestId;

    try {

        // Make sure the audio sample is ready.
        await prepareAudio();

        // Stop may have been pressed while audio was loading.
        if (requestId !== loadRequestId) {
            return;
        }

        // Start slightly in the future to give the scheduler time.
        playbackStartTime = audioContext.currentTime + 0.05;

        currentStep = 0;
        nextStepTime = playbackStartTime;

        lastVisualStep = -1;

        isPlaying = true;
        isLoading = false;

        // Schedule notes using a short repeating timer.
        scheduler();

        playbackTimer = setInterval(
            scheduler,
            SCHEDULER_INTERVAL
        );

        // Start the visual playhead.
        animationFrame = requestAnimationFrame(updatePlayhead);

        statusMessage.textContent = "Playing.";

    } catch (error) {

        console.error("Playback error:", error);

        isPlaying = false;
        isLoading = false;

        statusMessage.textContent =
            "Could not start playback. Check the sample file and browser console.";
    }
}


// ==========================================
// STOP PLAYBACK
// ==========================================

function stopPlayback() {

    // Cancel any pending loading operation.
    loadRequestId++;

    isLoading = false;
    isPlaying = false;

    // Stop the JavaScript scheduler.
    clearInterval(playbackTimer);
    playbackTimer = null;

    // Stop visual animation.
    cancelAnimationFrame(animationFrame);
    animationFrame = null;

    // Immediately stop all currently playing notes.
    for (const source of activeSources) {

        try {
            source.stop();
        } catch (error) {
            // Ignore sources that have already stopped.
        }
    }

    activeSources.clear();

    // Remove all playhead highlights.
    if (lastVisualStep !== -1) {

        for (const cell of cellsByStep[lastVisualStep]) {
            cell.classList.remove("playhead");
        }
    }

    lastVisualStep = -1;
    currentStep = 0;

    statusMessage.textContent = "Playback stopped.";
}


// ==========================================
// CLEAR PIANO ROLL
// ==========================================

function clearPianoRoll() {

    // Turn off every active note.
    for (const stepCells of cellsByStep) {

        for (const cell of stepCells) {

            cell.classList.remove("active");

            cell.setAttribute("aria-pressed", "false");
        }
    }

    statusMessage.textContent = "Piano roll cleared.";
}


// ==========================================
// BUTTON CONNECTIONS
// ==========================================

playButton.addEventListener("click", startPlayback);

stopButton.addEventListener("click", stopPlayback);

clearButton.addEventListener("click", clearPianoRoll);


// ==========================================
// SCROLL FADES
// ==========================================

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


scrollViewport.addEventListener(
    "scroll",
    updateScrollFades
);

window.addEventListener(
    "resize",
    updateScrollFades
);

updateScrollFades();
