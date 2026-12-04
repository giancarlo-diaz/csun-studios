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
    exportProject,
    importProject,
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

const trackSelect = document.getElementById("trackSelect");
const addTrackButton = document.getElementById("addTrackButton");
const instrumentSelect = document.getElementById("instrumentSelect");
const muteCheckbox = document.getElementById("muteCheckbox");
const volumeSlider = document.getElementById("volumeSlider");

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


//  editor 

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


//  track controls 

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


//  loop length 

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


//  transport buttons 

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


//  saving 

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
        data: exportProject()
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
        importProject(saved.data);

        // Volume nodes are cached per track id, so push the loaded
        // volume and mute settings into them, this ensures the volume doesn't mismatch
        project.tracks.forEach(updateTrackGain);

        // resizes the grid first, then draw the saved track's notes
        editor.syncLength();
        renderTrackOptions();
        selectTrack(project.tracks[0]);
        updateBarControls();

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


//  start 

const firstTrack = addTrack("piano");

renderTrackOptions();
selectTrack(firstTrack);
updateBarControls();

// Start downloading the piano sample right away.
loadInstrument("piano").catch(function (error) {
    console.error("Audio preload failed:", error);
});

// Load who is logged in and their saved projects. If this fails the
// studio still works; only the dropdown stays empty.
try {
    currentUser = await getCurrentUser();
    await refreshProjectList();

} catch (error) {
    console.error("Could not load saved projects:", error);

    setStatus("Could not load saved projects.");
}
