// MP3 encoding. Kept in its own file because it needs the lamejs package
// (npm install @breezystack/lamejs). Export.js loads this file only when
// the user exports, and falls back to WAV if it cannot be loaded.

import { Mp3Encoder } from "@breezystack/lamejs";

const BLOCK_SIZE = 1152; // samples per MP3 frame

function toInt16(samples) {
    const out = new Int16Array(samples.length);

    for (let i = 0; i < samples.length; i++) {
        const value = Math.max(-1, Math.min(1, samples[i]));
        out[i] = value < 0 ? value * 0x8000 : value * 0x7fff;
    }

    return out;
}

// left/right are Float32Arrays in the range -1..1.
export function encodeMp3(left, right, sampleRate, kbps = 192) {

    const encoder = new Mp3Encoder(2, sampleRate, kbps);
    const l = toInt16(left);
    const r = toInt16(right);
    const chunks = [];

    for (let i = 0; i < l.length; i += BLOCK_SIZE) {
        const chunk = encoder.encodeBuffer(
            l.subarray(i, i + BLOCK_SIZE),
            r.subarray(i, i + BLOCK_SIZE)
        );

        if (chunk.length > 0) chunks.push(chunk.slice());
    }

    const end = encoder.flush();

    if (end.length > 0) chunks.push(end.slice());

    return new Blob(chunks, { type: "audio/mpeg" });
}
