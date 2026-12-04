// Transport: play/stop, the look-ahead scheduler, and the playhead clock.
// It reads the project and asks the audio engine to play notes.

import { project, getStepDuration } from "./Project.js";
import { prepareAudio, getTime, playNote, stopAllNotes } from "./audio.js";

const SCHEDULER_INTERVAL = 25; // ms between scheduler checks
const SCHEDULE_AHEAD = 0.12;   // seconds of notes scheduled in advance

let playing = false;
let currentStep = 0;
let nextStepTime = 0;
let timer = null;
let frame = null;

// Steps that were scheduled but not yet shown by the playhead.
// Each entry is { step, time } with time on the audio clock.
let visualQueue = [];

let playheadListener = function () {};

// The editor registers itself here. Called with a step, or -1 to clear.
export function setPlayheadListener(listener) {
    playheadListener = listener;
}

// Schedule every note, on every track, inside the look-ahead window.
function scheduler() {

    const scheduleUntil = getTime() + SCHEDULE_AHEAD;
    const stepDuration = getStepDuration();

    while (nextStepTime <= scheduleUntil) {

        // The loop may have been shortened while playing.
        if (currentStep >= project.totalSteps) {
            currentStep = 0;
        }

        for (const track of project.tracks) {

            if (track.muted) continue;

            for (const midi of track.steps[currentStep]) {
                playNote(track, midi, nextStepTime, stepDuration);
            }
        }

        visualQueue.push({ step: currentStep, time: nextStepTime });

        nextStepTime += stepDuration;
        currentStep = (currentStep + 1) % project.totalSteps;
    }
}

// Runs every frame. Shows whichever scheduled step has just started.
function updatePlayhead() {

    const now = getTime();

    let latest = -1;

    while (visualQueue.length && visualQueue[0].time <= now) {
        latest = visualQueue.shift().step;
    }

    if (latest !== -1 && latest < project.totalSteps) {
        playheadListener(latest);
    }

    frame = requestAnimationFrame(updatePlayhead);
}

// Resolves true if playback started, false if it was already playing
// or was stopped while loading. Rejects if audio could not be prepared.
export async function startPlayback() {

    if (playing) return false;

    playing = true;

    try {
        await prepareAudio(project.tracks.map(function (track) {
            return track.instrument;
        }));

        // Stop was pressed while loading, or another Play already started.
        if (!playing || timer) return false;

        currentStep = 0;
        nextStepTime = getTime() + 0.05;
        visualQueue = [];

        scheduler();

        timer = setInterval(scheduler, SCHEDULER_INTERVAL);
        frame = requestAnimationFrame(updatePlayhead);

        return true;

    } catch (error) {

        playing = false;

        throw error;
    }
}

export function stopPlayback() {

    playing = false;

    clearInterval(timer);
    timer = null;

    cancelAnimationFrame(frame);
    frame = null;

    stopAllNotes();

    visualQueue = [];
    currentStep = 0;

    playheadListener(-1);
}
