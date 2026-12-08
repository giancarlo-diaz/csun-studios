// Shared track-panning conversions. The editor displays -50 through 50,
// SoundFonts use MIDI controller values 0 through 127, and Web Audio uses
// stereo pan values -1 through 1.

export const MIN_TRACK_PAN = -50;
export const MAX_TRACK_PAN = 50;

export function normalizeTrackPan(pan) {
    const value = Math.round(Number(pan));

    if (!Number.isFinite(value)) return 0;

    return Math.max(MIN_TRACK_PAN, Math.min(MAX_TRACK_PAN, value));
}

export function formatTrackPan(pan) {
    const value = normalizeTrackPan(pan);

    if (value === 0) return "C";
    return `${Math.abs(value)}${value < 0 ? "L" : "R"}`;
}

export function trackPanToMidi(pan) {
    return Math.round(
        (normalizeTrackPan(pan) - MIN_TRACK_PAN) /
        (MAX_TRACK_PAN - MIN_TRACK_PAN) * 127
    );
}

export function trackPanToStereo(pan) {
    return normalizeTrackPan(pan) / MAX_TRACK_PAN;
}
