// The project model: plain data only. No DOM, no audio.
// The editor, transport and audio engine all read from here.

export const STEPS_PER_BEAT = 4;
export const BEATS_PER_BAR = 4;
export const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;

export const MIN_BARS = 1;
export const MAX_BARS = 8;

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
        muted: false,

        // One Set of MIDI note numbers per step.
        steps: Array.from({ length: project.totalSteps }, () => new Set())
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

export function getBars() {
    return project.totalSteps / STEPS_PER_BAR;
}

// Change the loop length for the whole project. Every track is resized,
// and notes past the new end are deleted.
export function setBars(bars) {

    const totalSteps = bars * STEPS_PER_BAR;

    for (const track of project.tracks) {

        while (track.steps.length < totalSteps) {
            track.steps.push(new Set());
        }

        track.steps.length = totalSteps;
    }

    project.totalSteps = totalSteps;
}

export function lastBarHasNotes() {

    const firstStep = project.totalSteps - STEPS_PER_BAR;

    return project.tracks.some(function (track) {
        return track.steps.slice(firstStep).some(function (notes) {
            return notes.size > 0;
        });
    });
}
