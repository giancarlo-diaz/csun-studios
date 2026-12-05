// Page wiring: connects the buttons and menus to the project, editor,
// transport and audio engine.

import {
    project,
    addTrack,
    getTrack,
    clearTrack,
    getBars,
    setBars,
    setBpm,
    lastBarHasNotes,
    MIN_BARS,
    MAX_BARS,
    MIN_BPM,
    MAX_BPM
} from "./Project.js";
import { DEFAULT_INSTRUMENT_ID, INSTRUMENTS } from "./Instruments.js";
import {
    prepareAudio,
    playNote,
    updateTrackGain,
    getTime
} from "./Audio.js";
import { startPlayback, stopPlayback, setPlayheadListener } from "./Transport.js";
import { initPianoRoll } from "./pianoRoll.js";
import { exportProject, cancelExport, isExporting } from "./Export.js";

const PREVIEW_DURATION = 0.25;


// ---------- elements ----------

const statusMessage = document.getElementById("statusMessage");
const playButton = document.getElementById("playButton");
const stopButton = document.getElementById("stopButton");
const clearButton = document.getElementById("clearButton");
const exportButton = document.getElementById("exportButton");

const bpmSlider = document.getElementById("bpmSlider");
const bpmInput = document.getElementById("bpmInput");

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

        setStatus(`Could not play note: ${error.message}`);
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

    const track = addTrack(DEFAULT_INSTRUMENT_ID);

    renderTrackOptions();
    selectTrack(track);

    setStatus(`${track.name} added.`);
});

instrumentSelect.addEventListener("change", function () {

    selectedTrack.instrument = instrumentSelect.value;

    prepareAudio([selectedTrack.instrument]).catch(function (error) {
        console.error("Could not load instrument:", error);

        setStatus(`Could not load instrument: ${error.message}`);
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

        setStatus(`Could not start playback: ${error.message}`);
    }
});

stopButton.addEventListener("click", function () {
    cancelExport();
    stopPlayback();
    setStatus("Playback stopped.");
});

// Clears the selected track only.
clearButton.addEventListener("click", function () {
    clearTrack(selectedTrack);
    editor.showTrack(selectedTrack);
    setStatus(`${selectedTrack.name} cleared.`);
});


// ---------- tempo ----------

bpmSlider.min = bpmInput.min = MIN_BPM;
bpmSlider.max = bpmInput.max = MAX_BPM;

function showBpm() {
    bpmSlider.value = project.bpm;
    bpmInput.value = project.bpm;
}

// The slider updates live, even during playback.
bpmSlider.addEventListener("input", function () {
    setBpm(bpmSlider.value);
    bpmInput.value = project.bpm;
});

// Typing a number: apply when the box loses focus or Enter is pressed, so
// half-typed values like "1" do not change the tempo.
bpmInput.addEventListener("change", function () {
    setBpm(bpmInput.value);
    showBpm();
    setStatus(`Tempo set to ${project.bpm} BPM.`);
});

bpmSlider.addEventListener("change", function () {
    setStatus(`Tempo set to ${project.bpm} BPM.`);
});


// ---------- export ----------

const editorAreas = [
    document.querySelector(".track-controls"),
    document.querySelector(".piano-roll-panel")
];

// Locks the editor so the project cannot change while it is recorded.
function setExportLocked(locked) {

    for (const area of editorAreas) {
        area.inert = locked;
    }

    for (const control of [
        playButton, clearButton, bpmSlider, bpmInput
    ]) {
        control.disabled = locked;
    }

    exportButton.disabled = locked;
}

exportButton.addEventListener("click", async function () {

    if (isExporting()) return;

    const label = exportButton.textContent;

    stopPlayback();
    setExportLocked(true);
    setStatus("Exporting: the project plays once while it is recorded...");

    try {
        const result = await exportProject({
            onProgress(fraction) {
                exportButton.textContent =
                    `Exporting ${Math.round(fraction * 100)}%`;
            }
        });

        if (!result) {
            setStatus("Export cancelled.");

        } else if (result.format === "mp3") {
            setStatus("Exported as MP3.");

        } else {
            setStatus(
                "MP3 encoder not installed, so the project was saved " +
                "as WAV instead."
            );
        }

    } catch (error) {
        console.error("Export error:", error);

        setStatus(`Could not export: ${error.message}`);

    } finally {
        exportButton.textContent = label;
        setExportLocked(false);
    }
});


// ---------- start ----------

const firstTrack = addTrack(DEFAULT_INSTRUMENT_ID);

renderTrackOptions();
selectTrack(firstTrack);
updateBarControls();
showBpm();
