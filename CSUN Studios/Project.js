// The project model: plain data only. No DOM, no audio.
// The editor, transport and audio engine all read from here.

import { DEFAULT_INSTRUMENT_ID, INSTRUMENTS } from "./Instruments.js";
import { normalizeTrackPan } from "./Mixer.js";

export const STEPS_PER_BEAT = 4;
export const BEATS_PER_BAR = 4;
export const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;

export const MIN_NOTE_STEPS = 1;
export const MAX_NOTE_STEPS = 16;

export const MIN_BARS = 1;
export const MAX_BARS = 32;

export const MIN_BPM = 40;
export const MAX_BPM = 240;

export const project = {
    bpm: 120,

    // Loop length in steps, shared by every track.
    totalSteps: STEPS_PER_BAR,

    tracks: []
};

let nextTrackId = 1;

// Tempo is shared by every track. Safe to change while playing: the
// transport reads it again for each step it schedules.
export function setBpm(bpm) {
    const value = Math.round(Number(bpm));

    if (!Number.isFinite(value)) return project.bpm;

    project.bpm = Math.max(MIN_BPM, Math.min(MAX_BPM, value));

    return project.bpm;
}

export function getStepDuration() {
    return 60 / project.bpm / STEPS_PER_BEAT; // seconds per step
}

export function addTrack(instrument) {

    const id = nextTrackId++;

    const track = {
        id,
        name: `Track ${id}`,
        instrument,       // a key of INSTRUMENTS
        volume: 0.8,      // 0 to 1
        pan: 0,            // -50 (left) to 50 (right), 0 is center
        muted: false,

        // One Map per step: MIDI note number -> duration in grid steps.
        steps: Array.from({ length: project.totalSteps }, () => new Map())
    };

    project.tracks.push(track);

    return track;
}

export function getTrack(id) {
    return project.tracks.find(function (track) {
        return track.id === id;
    });
}

export function clearTrack(track) {
    for (const notes of track.steps) {
        notes.clear();
    }
}

export function setTrackPan(track, pan) {
    if (!track) return 0;

    track.pan = normalizeTrackPan(pan);
    return track.pan;
}

function isMidiNote(midi) {
    return Number.isInteger(midi) && midi >= 0 && midi <= 127;
}

function getNextNoteStep(track, step, midi) {
    for (let next = step + 1; next < project.totalSteps; next++) {
        if (track.steps[next].has(midi)) return next;
    }

    return project.totalSteps;
}

function getMaximumDuration(track, step, midi) {
    return Math.max(
        MIN_NOTE_STEPS,
        Math.min(
            MAX_NOTE_STEPS,
            project.totalSteps - step,
            getNextNoteStep(track, step, midi) - step
        )
    );
}

// Add a one-step note. If it lands inside an earlier sustain of the same
// pitch, shorten that sustain so their note-off events cannot conflict.
export function addNote(track, step, midi) {
    if (!track || !track.steps[step] || !isMidiNote(midi)) return false;

    for (let previous = step - 1; previous >= 0; previous--) {
        const duration = track.steps[previous].get(midi);

        if (duration !== undefined) {
            if (previous + duration > step) {
                track.steps[previous].set(midi, step - previous);
            }

            break;
        }
    }

    track.steps[step].set(midi, MIN_NOTE_STEPS);
    return true;
}

export function removeNote(track, step, midi) {
    return Boolean(track && track.steps[step]) && track.steps[step].delete(midi);
}

export function getNoteDuration(track, step, midi) {
    return track && track.steps[step]
        ? track.steps[step].get(midi)
        : undefined;
}

export function setNoteDuration(track, step, midi, duration) {
    if (!track || !track.steps[step] || !track.steps[step].has(midi)) {
        return undefined;
    }

    const requested = Math.round(Number(duration));
    const safeDuration = Number.isFinite(requested)
        ? requested
        : MIN_NOTE_STEPS;
    const maximum = getMaximumDuration(track, step, midi);
    const result = Math.max(MIN_NOTE_STEPS, Math.min(maximum, safeDuration));

    track.steps[step].set(midi, result);
    return result;
}

export function getBars() {
    return project.totalSteps / STEPS_PER_BAR;
}

// Change the loop length for the whole project. Every track is resized,
// and notes past the new end are deleted.
export function setBars(bars) {

    const requested = Math.round(Number(bars));

    if (!Number.isFinite(requested)) return getBars();

    const safeBars = Math.max(MIN_BARS, Math.min(MAX_BARS, requested));
    const totalSteps = safeBars * STEPS_PER_BAR;

    for (const track of project.tracks) {

        while (track.steps.length < totalSteps) {
            track.steps.push(new Map());
        }

        track.steps.length = totalSteps;

        // Notes that began before a removed bar must end at the new project
        // boundary. Growing the project leaves existing durations unchanged.
        track.steps.forEach(function (notes, step) {
            for (const [midi, duration] of notes) {
                notes.set(
                    midi,
                    Math.min(duration, MAX_NOTE_STEPS, totalSteps - step)
                );
            }
        });
    }

    project.totalSteps = totalSteps;
    return safeBars;
}

export function lastBarHasNotes() {

    const firstStep = project.totalSteps - STEPS_PER_BAR;

    return project.tracks.some(function (track) {
        return track.steps.some(function (notes, step) {
            return [...notes.values()].some(function (duration) {
                return step >= firstStep || step + duration > firstStep;
            });
        });
    });
}

// Saving: turns the project into plain JSON for the database.
// JSON has no Map, so each note becomes [MIDI number, duration in steps].
export function getSaveData() {
    return {
        bpm: project.bpm,
        totalSteps: project.totalSteps,
        tracks: project.tracks.map(function (track) {
            return {
                id: track.id,
                name: track.name,
                instrument: track.instrument,
                volume: track.volume,
                pan: normalizeTrackPan(track.pan),
                muted: track.muted,
                steps: track.steps.map(function (notes) {
                    return [...notes.entries()];
                })
            };
        })
    };
}

// Opening: replaces the project with one loaded from the server.
// Throws if the data doesn't look right, so a bad save can't leave
// the editor half loaded.
export function loadSaveData(saved) {

    const validLength = saved &&
        Number.isInteger(saved.totalSteps) &&
        saved.totalSteps % STEPS_PER_BAR === 0 &&
        saved.totalSteps >= MIN_BARS * STEPS_PER_BAR &&
        saved.totalSteps <= MAX_BARS * STEPS_PER_BAR;

    const validTracks = saved &&
        Array.isArray(saved.tracks) &&
        saved.tracks.length > 0 &&
        saved.tracks.every(function (track) {
            return Array.isArray(track.steps) &&
                track.steps.length === saved.totalSteps &&
                track.steps.every(Array.isArray);
        });

    if (!validLength || !validTracks) {
        throw new Error("Saved project data is not valid.");
    }

    setBpm(saved.bpm);
    project.totalSteps = saved.totalSteps;

    project.tracks = saved.tracks.map(function (track) {
        return {
            id: track.id,
            name: track.name,

            // Saves from the old studio used instruments that no longer
            // exist (like "piano"), so those fall back to the default.
            instrument: Object.hasOwn(INSTRUMENTS, track.instrument)
                ? track.instrument
                : DEFAULT_INSTRUMENT_ID,

            volume: track.volume,
            // Projects saved before track panning have no pan property.
            pan: normalizeTrackPan(track.pan),
            muted: track.muted,
            steps: track.steps.map(function (notes, step) {
                const result = new Map();

                if (!Array.isArray(notes)) return result;

                for (const savedNote of notes) {
                    // Compatibility with projects saved before note durations:
                    // those steps contain plain MIDI numbers instead of pairs.
                    const midi = Array.isArray(savedNote)
                        ? savedNote[0]
                        : savedNote;
                    const duration = Array.isArray(savedNote)
                        ? savedNote[1]
                        : MIN_NOTE_STEPS;

                    if (!isMidiNote(midi)) continue;

                    const safeDuration = Number.isFinite(Number(duration))
                        ? Math.round(Number(duration))
                        : MIN_NOTE_STEPS;

                    result.set(
                        midi,
                        Math.max(
                            MIN_NOTE_STEPS,
                            Math.min(
                                MAX_NOTE_STEPS,
                                saved.totalSteps - step,
                                safeDuration
                            )
                        )
                    );
                }

                return result;
            })
        };
    });

    // A hand-edited or older save may contain overlapping notes of the same
    // pitch. Normalize them so an earlier note-off cannot stop a later note.
    for (const track of project.tracks) {
        track.steps.forEach(function (notes, step) {
            for (const [midi, duration] of notes) {
                setNoteDuration(track, step, midi, duration);
            }
        });
    }

    // New tracks must not reuse an id that was just loaded.
    nextTrackId = Math.max(...project.tracks.map(function (track) {
        return track.id;
    })) + 1;
}
