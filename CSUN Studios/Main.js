// Page wiring: connects the buttons and menus to the project, editor,
// transport and audio engine.

import {
    project,
    addTrack,
    getTrack,
    clearTrack,
    getBars,
    setBars,
    lastBarHasNotes,
    MIN_BARS,
    MAX_BARS
} from "./Project.js";
import { INSTRUMENTS } from "./Instruments.js";
import {
    prepareAudio,
    loadInstrument,
    playNote,
    updateTrackGain,
    getTime
} from "./audio.js";
import { startPlayback, stopPlayback, setPlayheadListener } from "./Transport.js";
import { initPianoRoll } from "./pianoRoll.js";

const PREVIEW_DURATION = 0.25;


// ---------- elements ----------

const statusMessage = document.getElementById("statusMessage");
const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");
const clearButton = document.getElementById("clearButton");

const trackSelect = document.getElementById("trackSelect");
const addTrackButton = document.getElementById("addTrackButton");
const instrumentSelect = document.getElementById("instrumentSelect");
const muteCheckbox = document.getElementById("muteCheckbox");
const volumeSlider = document.getElementById("volumeSlider");

const addBarButton = document.getElementById("addBarButton");
const removeBarButton = document.getElementById("removeBarButton");
const barCount = document.getElementById("barCount");

function setStatus(text) {
    statusMessage.textContent = text;
}


// ---------- editor ----------

// Preview a note when the user turns a cell on.
async function previewNote(track, midi) {

    try {
        await prepareAudio([track.instrument]);
        playNote(track, midi, getTime() + 0.01, PREVIEW_DURATION);

    } catch (error) {
        console.error("Could not preview note:", error);

        setStatus("Could not play note. Check the sample file and browser console.");
    }
}

const editor = initPianoRoll({
    grid: document.getElementById("pianoRoll"),
    scrollViewport: document.querySelector(".piano-roll-scroll"),
    panel: document.querySelector(".piano-roll-panel"),

    onNoteToggle(track, { midi, note, step, isActive }) {

        if (isActive) {
            previewNote(track, midi);
        }

        setStatus(`${note} ${isActive ? "selected" : "deselected"} at step ${step + 1}.`);
    }
});

setPlayheadListener(editor.setPlayhead);


// ---------- track controls ----------

let selectedTrack = null;

for (const [id, instrument] of Object.entries(INSTRUMENTS)) {
    instrumentSelect.add(new Option(instrument.name, id));
}

function renderTrackOptions() {
    trackSelect.replaceChildren(
        ...project.tracks.map(function (track) {
            return new Option(track.name, track.id);
        })
    );
}

function selectTrack(track) {

    selectedTrack = track;

    trackSelect.value = track.id;
    instrumentSelect.value = track.instrument;
    muteCheckbox.checked = track.muted;
    volumeSlider.value = track.volume;

    editor.showTrack(track);
}

trackSelect.addEventListener("change", function () {
    selectTrack(getTrack(Number(trackSelect.value)));
});

addTrackButton.addEventListener("click", function () {

    const track = addTrack();

    renderTrackOptions();
    selectTrack(track);

    setStatus(`${track.name} added.`);
});

instrumentSelect.addEventListener("change", function () {

    selectedTrack.instrument = instrumentSelect.value;

    loadInstrument(selectedTrack.instrument).catch(function (error) {
        console.error("Could not load instrument:", error);

        setStatus("Could not load that instrument.");
    });
});

muteCheckbox.addEventListener("change", function () {
    selectedTrack.muted = muteCheckbox.checked;
    updateTrackGain(selectedTrack);
});

volumeSlider.addEventListener("input", function () {
    selectedTrack.volume = Number(volumeSlider.value);
    updateTrackGain(selectedTrack);
});


// ---------- loop length ----------

function updateBarControls() {

    const bars = getBars();

    barCount.textContent = `${bars} bar${bars === 1 ? "" : "s"}`;

    addBarButton.disabled = bars >= MAX_BARS;
    removeBarButton.disabled = bars <= MIN_BARS;
}

function changeBars(change) {

    const bars = getBars() + change;

    if (bars < MIN_BARS || bars > MAX_BARS) return;

    if (change < 0 && lastBarHasNotes() &&
        !window.confirm("Remove the last bar? Its notes will be deleted.")) {
        return;
    }

    setBars(bars);
    editor.syncLength();
    updateBarControls();

    setStatus(`${bars} bar${bars === 1 ? "" : "s"}.`);
}

addBarButton.addEventListener("click", function () {
    changeBars(1);
});

removeBarButton.addEventListener("click", function () {
    changeBars(-1);
});


// ---------- transport buttons ----------

playButton.addEventListener("click", async function () {

    try {
        if (await startPlayback()) {
            setStatus("Playing.");
        }

    } catch (error) {
        console.error("Playback error:", error);

        setStatus("Could not start playback. Check the sample file and browser console.");
    }
});

stopButton.addEventListener("click", function () {
    stopPlayback();
    setStatus("Playback stopped.");
});

// Clears the selected track only.
clearButton.addEventListener("click", function () {
    clearTrack(selectedTrack);
    editor.showTrack(selectedTrack);
    setStatus(`${selectedTrack.name} cleared.`);
});


// ---------- start ----------

const firstTrack = addTrack("piano");

renderTrackOptions();
selectTrack(firstTrack);
updateBarControls();

// Start downloading the piano sample right away.
loadInstrument("piano").catch(function (error) {
    console.error("Audio preload failed:", error);
});
