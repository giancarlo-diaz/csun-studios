import test from "node:test";
import assert from "node:assert/strict";

import {
    project,
    addNote,
    getNoteDuration,
    setNoteDuration,
    setBars,
    setTrackPan,
    lastBarHasNotes,
    getSaveData,
    loadSaveData,
    MAX_NOTE_STEPS
} from "../Project.js";

function emptySave(totalSteps = 16) {
    return {
        bpm: 120,
        totalSteps,
        tracks: [{
            id: 1,
            name: "Track 1",
            instrument: "grandpiano",
            volume: 0.8,
            muted: false,
            steps: Array.from({ length: totalSteps }, () => [])
        }]
    };
}

function reset(totalSteps = 16) {
    loadSaveData(emptySave(totalSteps));
    return project.tracks[0];
}

test("new notes start at one cell and can sustain for up to 16", () => {
    const track = reset(32);

    addNote(track, 0, 60);

    assert.equal(getNoteDuration(track, 0, 60), 1);
    assert.equal(setNoteDuration(track, 0, 60, 99), MAX_NOTE_STEPS);
});

test("a sustain cannot pass the project boundary", () => {
    const track = reset();

    addNote(track, 15, 60);

    assert.equal(setNoteDuration(track, 15, 60, 16), 1);
});

test("a sustain stops before the next note of the same pitch", () => {
    const track = reset(32);

    addNote(track, 0, 60);
    addNote(track, 8, 60);

    assert.equal(setNoteDuration(track, 0, 60, 16), 8);
});

test("placing a note inside a sustain shortens the earlier note", () => {
    const track = reset(32);

    addNote(track, 0, 60);
    setNoteDuration(track, 0, 60, 16);
    addNote(track, 6, 60);

    assert.equal(getNoteDuration(track, 0, 60), 6);
    assert.equal(getNoteDuration(track, 6, 60), 1);
});

test("durations survive JSON save and load", () => {
    const track = reset(32);

    addNote(track, 3, 64);
    setNoteDuration(track, 3, 64, 12);

    const saved = JSON.parse(JSON.stringify(getSaveData()));
    loadSaveData(saved);

    assert.deepEqual(saved.tracks[0].steps[3], [[64, 12]]);
    assert.equal(getNoteDuration(project.tracks[0], 3, 64), 12);
});

test("projects saved before durations load as one-cell notes", () => {
    const saved = emptySave();
    saved.tracks[0].steps[4] = [67];

    loadSaveData(saved);

    assert.equal(getNoteDuration(project.tracks[0], 4, 67), 1);
});

test("overlapping notes in loaded data are normalized", () => {
    const saved = emptySave(32);
    saved.tracks[0].steps[0] = [[60, 16]];
    saved.tracks[0].steps[5] = [[60, 4]];

    loadSaveData(saved);

    assert.equal(getNoteDuration(project.tracks[0], 0, 60), 5);
});

test("shortening the project also shortens sustains at its boundary", () => {
    const track = reset(32);

    addNote(track, 12, 60);
    setNoteDuration(track, 12, 60, 16);
    setBars(1);

    assert.equal(project.totalSteps, 16);
    assert.equal(getNoteDuration(track, 12, 60), 4);
});

test("the remove-bar warning includes a sustain crossing into that bar", () => {
    const track = reset(32);

    addNote(track, 12, 60);
    setNoteDuration(track, 12, 60, 8);

    assert.equal(lastBarHasNotes(), true);
});

test("projects can grow to 32 bars but no farther", () => {
    reset();

    assert.equal(setBars(32), 32);
    assert.equal(project.totalSteps, 32 * 16);
    assert.equal(setBars(40), 32);
    assert.equal(project.totalSteps, 32 * 16);
});

test("older projects without pan load centered", () => {
    const saved = emptySave();

    loadSaveData(saved);

    assert.equal(project.tracks[0].pan, 0);
});

test("track pan is clamped and survives save and load", () => {
    const track = reset();

    assert.equal(setTrackPan(track, -80), -50);
    assert.equal(setTrackPan(track, 24), 24);

    const saved = JSON.parse(JSON.stringify(getSaveData()));
    loadSaveData(saved);

    assert.equal(saved.tracks[0].pan, 24);
    assert.equal(project.tracks[0].pan, 24);
    assert.equal(setTrackPan(project.tracks[0], 90), 50);
});
