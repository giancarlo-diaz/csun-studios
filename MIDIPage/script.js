const grid = document.getElementById("pianoRoll");
const statusMessage = document.getElementById("statusMessage");
const clearButton = document.getElementById("clearButton");

const STEPS_PER_BEAT = 4;
const BEATS_PER_BAR = 4;
const TOTAL_STEPS = STEPS_PER_BEAT * BEATS_PER_BAR;

class AudioTrackNode {

    constructor(note, audio_file){
        this.note = note; // e.g. "C4"
        this.audio_file = audio_file; // The specific audio file for note
    }

    /*doesFileExist(){
        return fs.existsSync(this.audio_file);
    }

    getAudioBuffer(){
        if(!this.doesFileExist()){
            throw new Error(`Audio file not found at: ${this.audio_file}`);
        }
        return fs.readFileSync(this.audio_file);
    }*/

    play(){
        const sound = new Audio(this.audio_file);

        sound.addEventListener("error", function (event) {
            console.error(`Error loading audio file: ${sound.src}`, event);
            statusMessage.textContent = `Error loading audio file: ${sound.src}`;
        });

        sound.play().catch(err => console.warn("Playback failed:", err));
    }

}

// List of raw notes
const notes = [
    "D#6", "D6", "C#6", "C6", "B5", "A#5", "A5", "G#5", "G5", "F#5", "F5", "E5", "D#5", "D5", "C#5", 
    "C5", "B4", "A#4", "A4", "G#4", "G4", "F#4", "F4", "E4", "D#4", "D4", "C#4", "C4", 
    "B3", "A#3", "A3", "G#3", "G3", "F#3", "F3", "E3", "D#3", "D3", "C#3", "C3"
];

// Current soundpack to use
const currSound = 'clarinet';

// Maps sounds to notes?
const noteAssign = notes.map(note => {
    const baseNoteName = note.replace('#', 's');
    const fileName = `./Instrument_Samples/${currSound}/${currSound}_${baseNoteName}_1_piano_normal.mp3`;
    return new AudioTrackNode(note, fileName);
});


// Genarate the piano roll grid dynamically based on the noteAssign array
const gridPiano = document.getElementById("pianoRoll") || document.querySelector(".piano-roll");

if(!gridPiano){
    console.error("Piano roll grid not found");
}
else{

    for(const trackNote of noteAssign){

        // Check if note is sharp
        const isSharp = trackNote.note.includes("#");

        // Create the note row for the piano roll
        const row = document.createElement("div");
        row.classList.add("note-row");

        if(isSharp){
            row.classList.add("sharp-row");
        }

        // Create the piano key slot and key
        const keySlot = document.createElement("div");
        keySlot.classList.add("piano-key-slot");

        // Create piano key label
        const key = document.createElement("span");
        key.classList.add("piano-key", isSharp ? "sharp" : "natural");

        key.textContent = trackNote.note;

        //Add key to slot
        keySlot.appendChild(key);

        // Add slot to row
        row.appendChild(keySlot);

        // Create the step cells for the piano roll
        for(let step = 0; step < TOTAL_STEPS; step++){

            const stepCell = document.createElement("button");

            stepCell.type = "button";

            stepCell.classList.add(
                "step-cell", getGridLineClass(step)
            );

            stepCell.setAttribute(
                "aria-label", `${trackNote.note}, step ${step + 1}`
            );

            stepCell.setAttribute(
                "aria-pressed", "false"
            );

            //Add cell to row
            row.appendChild(stepCell);

            stepCell.addEventListener("click", function () {

                // toggle active class on the step cell
                stepCell.classList.toggle("active");

                // check if cell is active
                const isActive = stepCell.classList.contains("active");

                // update aria-pressed attribute for accessibility
                stepCell.setAttribute("aria-pressed", String(isActive));

                // update status message  
                statusMessage.textContent = `${trackNote.note} ${isActive ? "selected" : "deselected"} at step ${step + 1}.`;

                if(isActive){
                    playSelectedNote(trackNote.note);
                }

            });
        }

        //Add completed row to piano roll grid
        gridPiano.appendChild(row);
    }
}

function getGridLineClass(step){
    return step % 4 === 0 ? "beat-start" : "subdivision";
}

function playSelectedNote(note){
    const selectedNote = noteAssign.find(n => n.note === note);
    if (selectedNote) {
        selectedNote.play();
    }
    else{
        console.log("Note not found");
    }
}

clearButton.addEventListener("click", function () {
    const activeCells = grid.querySelectorAll(".step-cell.active");

    for (const cell of activeCells) {
        cell.classList.remove("active");
        cell.setAttribute("aria-pressed", "false");
    }

    statusMessage.textContent = "All notes cleared.";
});


// The sample is C4, so the row labels run from C5 down to C4.
/*const notes = [
    { name: "D6", semitones: 0 },
    { name: "D#6", semitones: 0 },
    { name: "C6", semitones: 0 },
    { name: "B5", semitones: 0 },
    { name: "A#5", semitones: 0 },
    { name: "A5", semitones: 0 },
    { name: "G#5", semitones: 0 },
    { name: "G5", semitones: 0 },
    { name: "F#5", semitones: 0 },  
    { name: "F5", semitones: 0 },
    { name: "E5", semitones: 0 },
    { name: "D#5", semitones: 0 },
    { name: "D5", semitones: 0 },
    { name: "C#5", semitones: 0 }, 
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
    { name: "C4", semitones: 0 },
    { name: "B3", semitones: 0 },
    { name: "A#3", semitones: 0 },
    { name: "A3", semitones: 0 },
    { name: "G#3", semitones: 0 },
    { name: "G3", semitones: 0 },
    { name: "F#3", semitones: 0 },  
    { name: "F3", semitones: 0 },
    { name: "E3", semitones: 0 },
    { name: "D#3", semitones: 0 },
    { name: "D3", semitones: 0 },
    { name: "C#3", semitones: 0 }, 
    { name: "C3", semitones: 0 },    
];*/




/*for (const trackNote of noteAssign) {
    const isSharp = trackNote.note.includes("#");
    const row = document.createElement("div");
    row.classList.add("note-row");

    if (isSharp) {
        row.classList.add("sharp-row");
    }

    const keySlot = document.createElement("div");
    keySlot.classList.add("piano-key-slot");

    const key = document.createElement("span");
    key.classList.add("piano-key", isSharp ? "sharp" : "natural");
    key.textContent = trackNote.note;
    keySlot.appendChild(key);
    row.appendChild(keySlot);

    for (let step = 0; step < TOTAL_STEPS; step++) {
        const cell = document.createElement("button");
        cell.type = "button";
        cell.classList.add("cell", getGridLineClass(step));
        cell.setAttribute("aria-label", `${trackNote.note}, step ${step + 1}`);
        cell.setAttribute("aria-pressed", "false");

        cell.addEventListener("click", function () {
            const isActive = cell.classList.toggle("active");
            cell.setAttribute("aria-pressed", String(isActive));

            if (isActive) {
                playNote(trackNote.semitones);
                statusMessage.textContent =
                    `${trackNote.note} selected at step ${step + 1}.`;
            } else {
                statusMessage.textContent =
                    `${trackNote.note} deselected at step ${step + 1}.`;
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
}); */
