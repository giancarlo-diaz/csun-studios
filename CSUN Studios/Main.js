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
    setTrackPan,
    lastBarHasNotes,
    getSaveData,
    loadSaveData,
    MIN_BARS,
    MAX_BARS,
    MIN_BPM,
    MAX_BPM
} from "./Project.js";
import {
    DEFAULT_INSTRUMENT_ID,
    INSTRUMENT_ORDER,
    INSTRUMENTS
} from "./Instruments.js";
import { formatTrackPan } from "./Mixer.js";
import {
    prepareAudio,
    playNote,
    updateTrackMix,
    getTime
} from "./Audio.js";
import { startPlayback, stopPlayback, setPlayheadListener } from "./Transport.js";
import { initPianoRoll } from "./pianoRoll.js";
import { exportProject, cancelExport, isExporting } from "./Export.js";
import {
    createProject,
    updateProject,
    getCurrentUser,
    listProjects,
    getProject
} from "./api.js";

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
const panSlider = document.getElementById("panSlider");
const panValue = document.getElementById("panValue");

const addBarButton = document.getElementById("addBarButton");
const removeBarButton = document.getElementById("removeBarButton");
const barCount = document.getElementById("barCount");

const projectTitle = document.getElementById("projectTitle");
const saveButton = document.getElementById("saveButton");
const projectSelect = document.getElementById("projectSelect");
const openButton = document.getElementById("openButton");
// Setting up ui for saving projects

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
    },

    onDurationChange(track, { note, step, duration }) {
        setStatus(
            `${note} at step ${step + 1} now lasts ${duration} ` +
            `${duration === 1 ? "cell" : "cells"}.`
        );
    }
});

setPlayheadListener(editor.setPlayhead);


// ---------- track controls ----------

let selectedTrack = null;

for (const id of INSTRUMENT_ORDER) {
    const instrument = INSTRUMENTS[id];
    instrumentSelect.add(new Option(instrument.name, id));
}

function renderTrackOptions() {
    trackSelect.replaceChildren(
        ...project.tracks.map(function (track) {
            return new Option(track.name, track.id);
        })
    );
}

function showTrackPan(track) {
    const pan = setTrackPan(track, track.pan);
    const position = pan + 50;
    const fillStart = Math.min(50, position);
    const fillEnd = Math.max(50, position);
    const label = formatTrackPan(pan);

    panSlider.value = pan;
    panSlider.style.setProperty("--pan-fill-start", `${fillStart}%`);
    panSlider.style.setProperty("--pan-fill-end", `${fillEnd}%`);
    panSlider.setAttribute("aria-valuetext", label);
    panValue.value = label;
    panValue.textContent = label;
}

function selectTrack(track) {

    selectedTrack = track;

    trackSelect.value = track.id;
    instrumentSelect.value = track.instrument;
    muteCheckbox.checked = track.muted;
    volumeSlider.value = track.volume;
    showTrackPan(track);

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

    const track = selectedTrack;

    track.instrument = instrumentSelect.value;

    prepareAudio([track.instrument])
        .then(function () {
            updateTrackMix(track);
        })
        .catch(function (error) {
            console.error("Could not load instrument:", error);

            setStatus(`Could not load instrument: ${error.message}`);
        });
});

muteCheckbox.addEventListener("change", function () {
    selectedTrack.muted = muteCheckbox.checked;
    updateTrackMix(selectedTrack);
});

volumeSlider.addEventListener("input", function () {
    selectedTrack.volume = Number(volumeSlider.value);
    updateTrackMix(selectedTrack);
});

panSlider.addEventListener("input", function () {
    setTrackPan(selectedTrack, panSlider.value);
    showTrackPan(selectedTrack);
    updateTrackMix(selectedTrack);
});

panSlider.addEventListener("change", function () {
    setStatus(
        `${selectedTrack.name} pan set to ${formatTrackPan(selectedTrack.pan)}.`
    );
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
        !window.confirm(
            "Remove the last bar? Notes and sustains in it will be " +
            "shortened or deleted."
        )) {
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


// ---------- saving ----------

// null until this studio has been saved once. After that it holds the
// project's id in the database and the next save updates it
let openProjectId = null;

// fills in following -> /auth/me (id, email, role).
let currentUser = null;

// Titles of user's own projects this is used to pick copy names
let myTitles = new Set();

// "userTest" -> "userTest (copyn) n is a while and is used so copies don't stack up
function copyTitle(title) {

    const base = title.replace(/ \(copy( \d+)?\)$/, "");

    let name = `${base} (copy)`;
    let n = 2;

    while (myTitles.has(name)) {
        name = `${base} (copy ${n})`;
        n++;
    }

    // backend caps at 255 characters
    return name.slice(0, 255);
}

// Fills the dropdown with saved projects, admins may view too so corresponding user email is attatched
async function refreshProjectList() {

    const projects = await listProjects();

    myTitles = new Set(
        projects
            .filter(function (saved) {
                return saved.owner_id === currentUser.id;
            })
            .map(function (saved) {
                return saved.title;
            })
    );

    projectSelect.replaceChildren(
        new Option("Saved projects…", ""),
        ...projects.map(function (saved) {
            const label = saved.owner_id === currentUser.id
                ? saved.title
                : `${saved.title} — ${saved.owner_email}`;

            return new Option(label, saved.id);
        })
    );

    if (openProjectId !== null) {
        projectSelect.value = openProjectId;
    }
}

saveButton.addEventListener("click", async function () {

    const title = projectTitle.value.trim();

    if (!title) {
        setStatus("Enter a project name first.");
        return;
    }

    const payload = {
        title,
        bpm: project.bpm,
        data: getSaveData()
    };

    // Stop a double click from saving twice.
    saveButton.disabled = true;

    try {
        const saved = openProjectId === null
            ? await createProject(payload)
            : await updateProject(openProjectId, payload);

        openProjectId = saved.id;

        setStatus(`Saved "${saved.title}".`);

    } catch (error) {
        console.error("Save failed:", error);

        setStatus(`Could not save: ${error.message}`);
        return;

    } finally {
        saveButton.disabled = false;
    }

    // The save worked, if the refresh doesn't return anything its not failed just nothing new saved
    refreshProjectList().catch(function (error) {
        console.error("Could not refresh project list:", error);
    });
});

openButton.addEventListener("click", async function () {

    const id = Number(projectSelect.value);

    if (!id) {
        setStatus("Choose a saved project first.");
        return;
    }

    try {
        const saved = await getProject(id);

        stopPlayback();

        // Throws if the saved data is missing or broken before screen changes
        loadSaveData(saved.data);

        // Mixer nodes are cached per track id, so push the loaded volume,
        // mute and pan settings into them.
        project.tracks.forEach(updateTrackMix);

        // resizes the grid first, then draw the saved track's notes
        editor.syncLength();
        renderTrackOptions();
        selectTrack(project.tracks[0]);
        updateBarControls();

        // The tempo controls only show project.bpm, so move them to the loaded tempo
        showBpm();

        // Only the owner can update a project, admins open their own copy of it
        const isMine = saved.owner_id === currentUser.id;

        projectTitle.value = isMine ? saved.title : copyTitle(saved.title);

        openProjectId = isMine ? saved.id : null;

        setStatus(isMine
            ? `Opened "${saved.title}".`
            : `Viewing "${saved.title}" by ${saved.owner_email}. Saving makes your own copy.`);

    } catch (error) {
        console.error("Open failed:", error);

        setStatus(`Could not open: ${error.message}`);
    }
});


// ---------- start ----------

const firstTrack = addTrack(DEFAULT_INSTRUMENT_ID);

renderTrackOptions();
selectTrack(firstTrack);
updateBarControls();
showBpm();

// Load who is logged in and their saved projects. If this fails the
// studio still works; only the dropdown stays empty.
try {
    currentUser = await getCurrentUser();
    await refreshProjectList();

} catch (error) {
    console.error("Could not load saved projects:", error);

    setStatus("Could not load saved projects.");
}
