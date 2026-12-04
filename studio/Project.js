// The project model: plain data only. No DOM, no audio.
// The editor, transport and audio engine all read from here.

export const STEPS_PER_BEAT = 4;
export const BEATS_PER_BAR = 4;
export const STEPS_PER_BAR = STEPS_PER_BEAT * BEATS_PER_BAR;

export const MIN_BARS = 1;
export const MAX_BARS = 8;

export const project = {
    bpm: 120,

    // Loop length in steps, shared by every track.
    totalSteps: STEPS_PER_BAR,

    tracks: []
};

let nextTrackId = 1;

export function getStepDuration() {
    return 60 / project.bpm / STEPS_PER_BEAT; // seconds per step
}

export function addTrack(instrument = "piano") {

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

// JSON has no Set type, so each step's notes are copied into an array.
// This returns plain data that is safe to send to the server.
export function exportProject() {
    return {
        bpm: project.bpm,
        totalSteps: project.totalSteps,
        tracks: project.tracks.map(function (track) {
            return {
                id: track.id,
                name: track.name,
                instrument: track.instrument,
                volume: track.volume,
                muted: track.muted,
                steps: track.steps.map(function (notes) {
                    return [...notes];
                })
            };
        })
    };
}

// Replaces the open project with one that was loaded from the server.
// Throws if the saved data doesn't look right, so a bad save can't
// leave the editor half loaded.
export function importProject(saved) {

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
                track.steps.length === saved.totalSteps;
        });

    if (!validLength || !validTracks) {
        throw new Error("Saved project data is not valid.");
    }

    project.bpm = saved.bpm;
    project.totalSteps = saved.totalSteps;

    // Turn each step's array back into a Set.
    project.tracks = saved.tracks.map(function (track) {
        return {
            id: track.id,
            name: track.name,
            instrument: track.instrument,
            volume: track.volume,
            muted: track.muted,
            steps: track.steps.map(function (notes) {
                return new Set(notes);
            })
        };
    });

    // New tracks must not reuse an id that was just loaded.
    nextTrackId = Math.max(...project.tracks.map(function (track) {
        return track.id;
    })) + 1;
}
