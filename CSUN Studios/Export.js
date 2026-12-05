// Export: records the project's master output while it plays once, then
// saves it as an MP3 (or WAV if the MP3 encoder is not available).
//
// Recording runs in real time, so exporting takes as long as the project
// lasts, plus a short tail so the last notes can ring out.

import { project, getStepDuration } from "./Project.js";
import { getAudioGraph, prepareAudio } from "./Audio.js";
import {
    startPlayback,
    stopPlayback,
    getPlaybackStartTime
} from "./Transport.js";

const TAIL_SECONDS = 1.5;
const FILE_NAME = "csun-studios-project";

// Sample rates the MP3 encoder accepts.
const MP3_SAMPLE_RATES = [
    8000, 11025, 12000, 16000, 22050, 24000, 32000, 44100, 48000
];

let cancelled = false;
let exporting = false;
let captureModule = null;

export function isExporting() {
    return exporting;
}

export function cancelExport() {
    cancelled = true;
}

export function projectHasNotes() {
    return project.tracks.some(function (track) {
        return track.steps.some(function (notes) {
            return notes.size > 0;
        });
    });
}

function sleep(ms) {
    return new Promise(function (resolve) {
        setTimeout(resolve, ms);
    });
}

function loadCaptureWorklet(audioContext) {
    if (!captureModule) {
        const url = new URL("/capture_processor.js", window.location.href);

        captureModule = audioContext.audioWorklet
            .addModule(url.href)
            .catch(function (error) {
                captureModule = null;
                throw error;
            });
    }

    return captureModule;
}

function encodeWav(left, right, sampleRate) {

    const frames = left.length;
    const view = new DataView(new ArrayBuffer(44 + frames * 4));

    function writeText(offset, text) {
        for (let i = 0; i < text.length; i++) {
            view.setUint8(offset + i, text.charCodeAt(i));
        }
    }

    writeText(0, "RIFF");
    view.setUint32(4, 36 + frames * 4, true);
    writeText(8, "WAVE");
    writeText(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);          // PCM
    view.setUint16(22, 2, true);          // stereo
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 4, true);
    view.setUint16(32, 4, true);
    view.setUint16(34, 16, true);
    writeText(36, "data");
    view.setUint32(40, frames * 4, true);

    let offset = 44;

    for (let i = 0; i < frames; i++) {
        for (const channel of [left, right]) {
            const value = Math.max(-1, Math.min(1, channel[i]));

            view.setInt16(
                offset,
                value < 0 ? value * 0x8000 : value * 0x7fff,
                true
            );

            offset += 2;
        }
    }

    return new Blob([view], { type: "audio/wav" });
}

function download(blob, extension) {

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `${FILE_NAME}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 10000);
}

// Resolves { format: "mp3" | "wav" }, or null if it was cancelled.
// Rejects with a readable error if something goes wrong.
export async function exportProject({ onProgress = function () {} } = {}) {

    if (exporting) return null;

    if (!projectHasNotes()) {
        throw new Error("There are no notes to export yet.");
    }

    exporting = true;
    cancelled = false;

    let capture = null;
    let silencer = null;
    let masterGain = null;

    try {
        await prepareAudio(project.tracks.map(function (track) {
            return track.instrument;
        }));

        const graph = getAudioGraph();
        const audioContext = graph.audioContext;

        masterGain = graph.masterGain;

        await loadCaptureWorklet(audioContext);

        const sampleRate = audioContext.sampleRate;
        const chunks = [];

        capture = new AudioWorkletNode(audioContext, "capture-processor", {
            numberOfInputs: 1,
            numberOfOutputs: 1,
            outputChannelCount: [2],
            channelCount: 2,
            channelCountMode: "explicit"
        });

        capture.port.onmessage = function (event) {
            chunks.push(event.data);
        };

        // The recorder only runs while it is connected to the speakers,
        // so route it through a muted gain.
        silencer = audioContext.createGain();
        silencer.gain.value = 0;

        masterGain.connect(capture);
        capture.connect(silencer);
        silencer.connect(audioContext.destination);

        const loopSeconds = project.totalSteps * getStepDuration();

        if (!await startPlayback({ once: true })) {
            throw new Error("Could not start playback for the export.");
        }

        const startTime = getPlaybackStartTime();
        const endTime = startTime + loopSeconds + TAIL_SECONDS;

        while (audioContext.currentTime < endTime) {

            if (cancelled) return null;

            onProgress(
                Math.min(1, (audioContext.currentTime - startTime) /
                    (endTime - startTime))
            );

            await sleep(50);
        }

        if (cancelled) return null;

        // Put the recorded blocks into one buffer, starting exactly where
        // the first note starts.
        const startFrame = Math.round(startTime * sampleRate);
        const totalFrames = Math.round((endTime - startTime) * sampleRate);
        const left = new Float32Array(totalFrames);
        const right = new Float32Array(totalFrames);

        for (const chunk of chunks) {
            const from = chunk.frame - startFrame;

            for (let i = 0; i < chunk.left.length; i++) {
                const index = from + i;

                if (index >= 0 && index < totalFrames) {
                    left[index] = chunk.left[i];
                    right[index] = chunk.right[i];
                }
            }
        }

        // Many notes at once can go past full scale: turn it down to fit.
        let peak = 0;

        for (let i = 0; i < totalFrames; i++) {
            peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        }

        if (peak > 0.98) {
            const scale = 0.98 / peak;

            for (let i = 0; i < totalFrames; i++) {
                left[i] *= scale;
                right[i] *= scale;
            }
        }

        onProgress(1);

        if (MP3_SAMPLE_RATES.includes(sampleRate)) {
            try {
                const { encodeMp3 } = await import("./Mp3Encoder.js");

                download(encodeMp3(left, right, sampleRate), "mp3");

                return { format: "mp3" };

            } catch (error) {
                console.warn("MP3 encoder unavailable, using WAV:", error);
            }
        }

        download(encodeWav(left, right, sampleRate), "wav");

        return { format: "wav" };

    } finally {

        stopPlayback();

        if (capture) {
            capture.port.onmessage = null;

            try {
                masterGain.disconnect(capture);
            } catch (error) {
                // Already disconnected.
            }

            capture.disconnect();
        }

        if (silencer) silencer.disconnect();

        exporting = false;
    }
}
