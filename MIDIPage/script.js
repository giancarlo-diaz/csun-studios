
const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");
const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");

// The rows are ordered from highest pitch to lowest pitch.
const notes = [
    
    /*
    { name: "C5", semitones: 24},
    { name: "B4", semitones: 23 },
    { name: "A#4", semitones: 22 },
    { name: "A4", semitones: 21 },
    { name: "G#4", semitones: 20 },
    { name: "G4", semitones: 19 },
    { name: "F#4", semitones: 18 },
    { name: "F4", semitones: 17 },
    { name: "E4", semitones: 16 },
    { name: "D#4", semitones: 15 },
    { name: "D4", semitones: 14 },
    { name: "C#4", semitones: 13 },
    */

    { name: "C4", semitones: 12 },
    { name: "B3", semitones: 11 },
    { name: "A#3", semitones: 10 },
    { name: "A3", semitones: 9 },
    { name: "G#3", semitones: 8 },
    { name: "G3", semitones: 7 },
    { name: "F#3", semitones: 6 },
    { name: "F3", semitones: 5 },
    { name: "E3", semitones: 4 },
    { name: "D#3", semitones: 3 },
    { name: "D3", semitones: 2 },
    { name: "C#3", semitones: 1 },
    { name: "C3", semitones: 0 }
];

let currentStep = 0;
let playbackTimer = null;

const STEP_DURATION = 125;

// Generate each row and its 16 cells.
for (const note of notes) {
    const row = document.createElement("div");
    row.classList.add("note-row");

    const label = document.createElement("span");
    label.classList.add("note-label");
    label.textContent = note.name;
    row.appendChild(label);

    for (let beat = 0; beat < 16; beat++) {
        const cell = document.createElement("button");
        cell.classList.add("cell");

        cell.dataset.semitones = note.semitones;
        cell.dataset.step = beat;

        cell.setAttribute("aria-label", `${note.name}, step ${beat + 1}`);
        cell.setAttribute("aria-pressed", "false");

        cell.addEventListener("click", function () {
    const isActive = cell.classList.toggle("active");
    cell.setAttribute("aria-pressed", String(isActive));

    if (isActive) {
        playNote(note.semitones);
        statusMessage.textContent =
            `${note.name} selected at step ${beat + 1}.`;
    } else {
        statusMessage.textContent =
            `${note.name} deselected at step ${beat + 1}.`;
    }
});

        row.appendChild(cell);
    }

    grid.appendChild(row);
}

// Preview a note using a C3 recording.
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


// Move the playhead to the next column and play its active notes.
function playStep() {

    // Remove the playhead from the previous column.
    grid.querySelectorAll(".playhead").forEach(cell => {
        cell.classList.remove("playhead");
    });

    // Find every cell belonging to the current column.
    const currentCells = grid.querySelectorAll(
        `[data-step="${currentStep}"]`
    );

    // Go through every note in this column.
    for (const cell of currentCells) {

        // Highlight this cell to show the playhead's position.
        cell.classList.add("playhead");

        // If the cell is selected, play its note.
        if (cell.classList.contains("active")) {
            const semitones = Number(cell.dataset.semitones);
            playNote(semitones);
        }
    }

    // Move to the next column.
    currentStep++;

    // Start over after the sixteenth column.
    if (currentStep >= 16) {
        currentStep = 0;
    }
}


// Start playing the piano roll.
function startPlayback() {

    // Prevent multiple playback timers from running at once.
    if (playbackTimer !== null) {
        return;
    }

    currentStep = 0;

    // Play the first column immediately.
    playStep();

    // Continue moving through the columns.
    playbackTimer = setInterval(playStep, STEP_DURATION);
}


// Stop playing the piano roll.
function stopPlayback() {

    clearInterval(playbackTimer);
    playbackTimer = null;

    // Remove the playhead from every cell.
    grid.querySelectorAll(".playhead").forEach(cell => {
        cell.classList.remove("playhead");
    });

    currentStep = 0;
}


// Connect the buttons to the playback functions.
playButton.addEventListener("click", startPlayback);
stopButton.addEventListener("click", stopPlayback);


// Clear all selected cells.
clearButton.addEventListener("click", function () {
    const activeCells = grid.querySelectorAll(".cell.active");

    for (const cell of activeCells) {
        cell.classList.remove("active");
        cell.setAttribute("aria-pressed", "false");
    }

    statusMessage.textContent = "All notes cleared.";
});

