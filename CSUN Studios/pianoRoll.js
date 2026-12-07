// Piano roll editor: draws the grid and edits ONE track at a time.
// Call showTrack(track) to point it at a different track, and
// syncLength() after the project's length (project.totalSteps) changes.

import {
    project,
    STEPS_PER_BEAT,
    STEPS_PER_BAR,
    addNote,
    removeNote,
    getNoteDuration,
    setNoteDuration
} from "./Project.js";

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

export function initPianoRoll({
    grid,
    scrollViewport,
    panel,
    onNoteToggle,
    onDurationChange = function () {}
}) {

    // cellsByStep[step][0] is the top row (highest note).
    const cellsByStep = [];

    // One entry per piano key: { element, midi, name }.
    const rows = [];

    let currentTrack = null;
    let playheadStep = -1;
    let durationDrag = null;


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

        if (currentTrack) showTrack(currentTrack);
    }

    buildRows();
    syncLength();


    // ---------- drawing notes and duration handles ----------

    function setDurationAppearance(cell, duration) {
        const step = Number(cell.dataset.step);
        const handle = cell.querySelector(".duration-handle");

        cell.style.setProperty("--duration-steps", duration);
        cell.setAttribute(
            "aria-label",
            `${cell.dataset.note}, step ${step + 1}, duration ${duration} ` +
            `${duration === 1 ? "cell" : "cells"}`
        );

        if (handle) {
            handle.title = `Drag to change duration (${duration} ` +
                `${duration === 1 ? "cell" : "cells"})`;
        }
    }

    function renderCell(cell) {
        const step = Number(cell.dataset.step);
        const midi = Number(cell.dataset.midi);
        const duration = currentTrack
            ? getNoteDuration(currentTrack, step, midi)
            : undefined;
        const isActive = duration !== undefined;

        cell.classList.toggle("active", isActive);
        cell.setAttribute("aria-pressed", String(isActive));
        cell.replaceChildren();

        if (!isActive) {
            cell.style.removeProperty("--duration-steps");
            cell.setAttribute(
                "aria-label",
                `${cell.dataset.note}, step ${step + 1}`
            );
            return;
        }

        const bar = document.createElement("span");
        bar.className = "duration-bar";
        bar.setAttribute("aria-hidden", "true");

        const handle = document.createElement("span");
        handle.className = "duration-handle";
        handle.setAttribute("aria-hidden", "true");

        cell.append(bar, handle);
        setDurationAppearance(cell, duration);
    }

    function renderMidiRow(midi) {
        const rowIndex = HIGHEST_MIDI_NOTE - midi;

        for (const cells of cellsByStep) {
            const cell = cells[rowIndex];
            if (cell) renderCell(cell);
        }
    }


    // ---------- clicking cells ----------

    // One listener for the whole grid (event delegation).
    grid.addEventListener("click", function (event) {

        // Releasing a duration handle also produces a click. It should not
        // remove the note whose duration was just changed.
        if (event.target.closest(".duration-handle")) return;

        const cell = event.target.closest(".cell");

        if (!cell || !currentTrack) return;

        const step = Number(cell.dataset.step);
        const midi = Number(cell.dataset.midi);

        const wasActive = getNoteDuration(currentTrack, step, midi) !== undefined;
        const isActive = !wasActive;

        if (isActive) {
            addNote(currentTrack, step, midi);
        } else {
            removeNote(currentTrack, step, midi);
        }

        // Adding a note can shorten an earlier sustain at the same pitch.
        renderMidiRow(midi);

        onNoteToggle(currentTrack, {
            midi,
            note: cell.dataset.note,
            step,
            isActive
        });
    });


    // ---------- dragging duration handles ----------

    grid.addEventListener("pointerdown", function (event) {
        const handle = event.target.closest(".duration-handle");
        const cell = handle && handle.closest(".cell");

        if (!handle || !cell || !currentTrack) return;

        const step = Number(cell.dataset.step);
        const midi = Number(cell.dataset.midi);
        const duration = getNoteDuration(currentTrack, step, midi);

        if (duration === undefined) return;

        durationDrag = {
            pointerId: event.pointerId,
            handle,
            cell,
            track: currentTrack,
            step,
            midi,
            initialDuration: duration,
            duration
        };

        cell.classList.add("resizing-duration");
        handle.setPointerCapture(event.pointerId);
        event.preventDefault();
        event.stopPropagation();
    });

    grid.addEventListener("pointermove", function (event) {
        if (!durationDrag || event.pointerId !== durationDrag.pointerId) return;

        const rectangle = durationDrag.cell.getBoundingClientRect();
        const requested = Math.round(
            (event.clientX - rectangle.left) / rectangle.width
        );
        const duration = setNoteDuration(
            durationDrag.track,
            durationDrag.step,
            durationDrag.midi,
            requested
        );

        if (duration !== durationDrag.duration) {
            durationDrag.duration = duration;
            setDurationAppearance(durationDrag.cell, duration);
        }

        event.preventDefault();
    });

    function finishDurationDrag(event) {
        if (!durationDrag || event.pointerId !== durationDrag.pointerId) return;

        const finished = durationDrag;

        finished.cell.classList.remove("resizing-duration");

        if (finished.handle.hasPointerCapture(event.pointerId)) {
            finished.handle.releasePointerCapture(event.pointerId);
        }

        durationDrag = null;

        if (finished.duration !== finished.initialDuration) {
            onDurationChange(finished.track, {
                midi: finished.midi,
                note: finished.cell.dataset.note,
                step: finished.step,
                duration: finished.duration
            });
        }

        event.preventDefault();
        event.stopPropagation();
    }

    grid.addEventListener("pointerup", finishDurationDrag);
    grid.addEventListener("pointercancel", finishDurationDrag);


    // ---------- show a track's notes ----------

    function showTrack(track) {

        for (const cell of grid.querySelectorAll(".cell.active")) {
            cell.classList.remove("active");
            cell.setAttribute("aria-pressed", "false");
            cell.style.removeProperty("--duration-steps");
            cell.replaceChildren();
        }

        currentTrack = track;

        track.steps.forEach(function (notes, step) {

            for (const midi of notes.keys()) {

                const cell = cellsByStep[step][HIGHEST_MIDI_NOTE - midi];

                // Notes outside the visible range have no cell.
                if (cell) {
                    renderCell(cell);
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
