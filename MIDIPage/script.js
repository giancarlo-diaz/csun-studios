const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");

const STEPS_PER_BEAT = 4;
const BEATS_PER_BAR = 4;
const TOTAL_STEPS = STEPS_PER_BEAT * BEATS_PER_BAR;

// The sample is C4, so the row labels run from C5 down to C4.
const notes = [
    { name: "C5", semitones: 12 },
    { name: "B4", semitones: 11 },
    { name: "A#4", semitones: 10 },
    { name: "A4", semitones: 9 },
    { name: "G#4", semitones: 8 },
    { name: "G4", semitones: 7 },
    { name: "F#4", semitones: 6 },
    { name: "F4", semitones: 5 },
    { name: "E4", semitones: 4 },
    { name: "D#4", semitones: 3 },
    { name: "D4", semitones: 2 },
    { name: "C#4", semitones: 1 },
    { name: "C4", semitones: 0 }
];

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

clearButton.addEventListener("click", function () {
    const activeCells = grid.querySelectorAll(".cell.active");

    for (const cell of activeCells) {
        cell.classList.remove("active");
        cell.setAttribute("aria-pressed", "false");
    }

    statusMessage.textContent = "All notes cleared.";
});
