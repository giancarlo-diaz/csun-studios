import test from "node:test";
import assert from "node:assert/strict";

import {
    normalizeTrackPan,
    formatTrackPan,
    trackPanToMidi,
    trackPanToStereo
} from "../Mixer.js";

test("pan labels use 50L, C and 50R at the endpoints", () => {
    assert.equal(formatTrackPan(-50), "50L");
    assert.equal(formatTrackPan(0), "C");
    assert.equal(formatTrackPan(50), "50R");
});

test("SoundFont MIDI panning maps left, center and right correctly", () => {
    assert.equal(trackPanToMidi(-50), 0);
    assert.equal(trackPanToMidi(0), 64);
    assert.equal(trackPanToMidi(50), 127);
});

test("custom synth stereo panning maps left, center and right correctly", () => {
    assert.equal(trackPanToStereo(-50), -1);
    assert.equal(trackPanToStereo(0), 0);
    assert.equal(trackPanToStereo(50), 1);
    assert.equal(normalizeTrackPan(80), 50);
});
