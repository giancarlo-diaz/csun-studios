// Piano roll editor: draws the grid and edits ONE track at a time.
// Call showTrack(track) to point it at a different track, and
// syncLength() after the project's length (project.totalSteps) changes.

import { project, STEPS_PER_BEAT, STEPS_PER_BAR } from "./Project.js";

// Full 88-key piano range. SoundFonts use MIDI note numbers and can support
// the complete 0-127 MIDI range, but A0-C8 is the most useful musical default.
const LOWEST_MIDI_NOTE = 21;   // A0
const HIGHEST_MIDI_NOTE = 108; // C8

const PITCH_CLASSES = [
    "C", "C#", "D", "D#", "E", "F",
    "F#", "G", "G#", "A", "A#", "B"
];

function getNoteName(midi) {
    return PITCH_CLASSES[midi % 12] + (Math.floor(midi / 12) - 1);
}

function getGridLineClass(step) {
    if (step % STEPS_PER_BAR === 0) return "bar-start";
    if (step % STEPS_PER_BEAT === 0) return "beat-start";
    return "subdivision";
}

export function initPianoRoll({ grid, scrollViewport, panel, onNoteToggle }) {

    // cellsByStep[step][0] is the top row (highest note).
    const cellsByStep = [];

    // One entry per piano key: { element, midi, name }.
    const rows = [];

    let currentTrack = null;
    let playheadStep = -1;


    // ---------- build the grid ----------

    function createCell(step, midi, name) {

        const cell = document.createElement("button");

        cell.type = "button";
        cell.className = `cell ${getGridLineClass(step)}`;
        cell.dataset.step = step;
        cell.dataset.midi = midi;
        cell.dataset.note = name;
        cell.setAttribute("aria-label", `${name}, step ${step + 1}`);
        cell.setAttribute("aria-pressed", "false");

        return cell;
    }

    // Piano keys (rows) are created once.
    function buildRows() {

        const fragment = document.createDocumentFragment();

        for (let midi = HIGHEST_MIDI_NOTE; midi >= LOWEST_MIDI_NOTE; midi--) {

            const name = getNoteName(midi);
            const isSharp = name.includes("#");

            const element = document.createElement("div");
            element.className = isSharp ? "note-row sharp-row" : "note-row";

            const keySlot = document.createElement("div");
            keySlot.className = "piano-key-slot";

            const key = document.createElement("span");
            key.className = `piano-key ${isSharp ? "sharp" : "natural"}`;
            key.textContent = name;

            keySlot.appendChild(key);
            element.appendChild(keySlot);

            rows.push({ element, midi, name });
            fragment.appendChild(element);
        }

        grid.appendChild(fragment);
    }

    // Add or remove columns so the grid matches project.totalSteps.
    function syncLength() {

        const current = cellsByStep.length;
        const target = project.totalSteps;

        if (target > current) {

            for (let step = current; step < target; step++) {
                cellsByStep.push([]);
            }

            for (const { element, midi, name } of rows) {

                const fragment = document.createDocumentFragment();

                for (let step = current; step < target; step++) {

                    const cell = createCell(step, midi, name);

                    cellsByStep[step].push(cell);
                    fragment.appendChild(cell);
                }

                element.appendChild(fragment);
            }

            // Show the new bar (not on the first build).
            if (current > 0) {
                scrollViewport.scrollLeft = scrollViewport.scrollWidth;
            }

        } else if (target < current) {

            for (let step = target; step < current; step++) {
                for (const cell of cellsByStep[step]) {
                    cell.remove();
                }
            }

            cellsByStep.length = target;

            if (playheadStep >= target) {
                playheadStep = -1;
            }
        }

        // Lets the CSS size each row: repeat(var(--steps), ...).
        grid.style.setProperty("--steps", target);

        updateScrollFades();
    }

    buildRows();
    syncLength();


    // ---------- clicking cells ----------

    // One listener for the whole grid (event delegation).
    grid.addEventListener("click", function (event) {

        const cell = event.target.closest(".cell");

        if (!cell || !currentTrack) return;

        const step = Number(cell.dataset.step);
        const midi = Number(cell.dataset.midi);

        const isActive = cell.classList.toggle("active");
        cell.setAttribute("aria-pressed", String(isActive));

        const notes = currentTrack.steps[step];

        if (isActive) {
            notes.add(midi);
        } else {
            notes.delete(midi);
        }

        onNoteToggle(currentTrack, {
            midi,
            note: cell.dataset.note,
            step,
            isActive
        });
    });


    // ---------- show a track's notes ----------

    function showTrack(track) {

        for (const cell of grid.querySelectorAll(".cell.active")) {
            cell.classList.remove("active");
            cell.setAttribute("aria-pressed", "false");
        }

        currentTrack = track;

        track.steps.forEach(function (notes, step) {

            for (const midi of notes) {

                const cell = cellsByStep[step][HIGHEST_MIDI_NOTE - midi];

                // Notes outside the visible range have no cell.
                if (cell) {
                    cell.classList.add("active");
                    cell.setAttribute("aria-pressed", "true");
                }
            }
        });
    }


    // ---------- playhead ----------

    function setPlayhead(step) {

        if (step === playheadStep || step >= cellsByStep.length) return;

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


    // ---------- scroll fades ----------

    function updateScrollFades() {

        const maxScrollTop =
            scrollViewport.scrollHeight - scrollViewport.clientHeight;

        panel.classList.toggle(
            "can-scroll-up",
            scrollViewport.scrollTop > 1
        );

        panel.classList.toggle(
            "can-scroll-down",
            scrollViewport.scrollTop < maxScrollTop - 1
        );
    }

    scrollViewport.addEventListener("scroll", updateScrollFades, { passive: true });
    window.addEventListener("resize", updateScrollFades);

    updateScrollFades();


    return { showTrack, setPlayhead, syncLength };
}
