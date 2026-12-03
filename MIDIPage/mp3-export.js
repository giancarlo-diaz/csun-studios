// MP3 export helper for the piano roll.
// Usage: window.savePatternAsMp3({ sampleBuffer, notes, patternDuration, fileName })
(function (global) {
    "use strict";

    const ENCODER_URL =
        "https://cdn.jsdelivr.net/npm/lamejs@1.2.1/lame.min.js";
    let encoderLoadPromise = null;

    function loadMp3Encoder() {
        if (global.lamejs && typeof global.lamejs.Mp3Encoder === "function") {
            return Promise.resolve(global.lamejs);
        }

        if (!encoderLoadPromise) {
            encoderLoadPromise = new Promise(function (resolve, reject) {
                const script = document.createElement("script");
                script.src = ENCODER_URL;
                script.async = true;

                script.onload = function () {
                    if (global.lamejs && typeof global.lamejs.Mp3Encoder === "function") {
                        resolve(global.lamejs);
                    } else {
                        reject(new Error("The MP3 encoder did not initialize."));
                    }
                };

                script.onerror = function () {
                    reject(new Error("Could not load the MP3 encoder. Check your internet connection."));
                };

                document.head.appendChild(script);
            }).catch(function (error) {
                encoderLoadPromise = null;
                throw error;
            });
        }

        return encoderLoadPromise;
    }

    function floatSamplesToInt16(samples) {
        const pcm = new Int16Array(samples.length);

        for (let index = 0; index < samples.length; index++) {
            const sample = Math.max(-1, Math.min(1, samples[index]));
            pcm[index] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
        }

        return pcm;
    }

    async function savePatternAsMp3(options) {
        const sampleBuffer = options.sampleBuffer;
        const notes = options.notes;
        const patternDuration = options.patternDuration;
        const fileName = options.fileName || "beat.mp3";

        if (!sampleBuffer) {
            throw new Error("The piano sample is not ready yet.");
        }

        if (!Array.isArray(notes) || notes.length === 0) {
            throw new Error("Add at least one note before saving the beat.");
        }

        const lamejs = await loadMp3Encoder();
        const sampleRate = 44100;
        const lastNoteEnd = Math.max.apply(
            null,
            notes.map(function (note) {
                const playbackRate = 2 ** (note.semitones / 12);
                return note.startTime + sampleBuffer.duration / playbackRate;
            })
        );
        const renderDuration = Math.max(patternDuration, lastNoteEnd) + 0.02;
        const frameCount = Math.ceil(renderDuration * sampleRate);
        const OfflineAudioContextClass =
            global.OfflineAudioContext || global.webkitOfflineAudioContext;

        if (!OfflineAudioContextClass) {
            throw new Error("Offline audio rendering is not supported in this browser.");
        }

        const offlineContext = new OfflineAudioContextClass(
            2,
            frameCount,
            sampleRate
        );
        const masterGain = offlineContext.createGain();
        masterGain.gain.value = 0.8;
        masterGain.connect(offlineContext.destination);

        for (const note of notes) {
            const source = offlineContext.createBufferSource();
            source.buffer = sampleBuffer;
            source.playbackRate.value = 2 ** (note.semitones / 12);
            source.connect(masterGain);
            source.start(note.startTime);
        }

        const renderedAudio = await offlineContext.startRendering();
        const encoder = new lamejs.Mp3Encoder(2, sampleRate, 192);
        const mp3Chunks = [];
        const frameSize = 1152;
        const leftChannel = renderedAudio.getChannelData(0);
        const rightChannel = renderedAudio.getChannelData(1);

        for (let offset = 0; offset < renderedAudio.length; offset += frameSize) {
            const end = Math.min(offset + frameSize, renderedAudio.length);
            const left = floatSamplesToInt16(leftChannel.subarray(offset, end));
            const right = floatSamplesToInt16(rightChannel.subarray(offset, end));
            const encoded = encoder.encodeBuffer(left, right);

            if (encoded.length > 0) {
                mp3Chunks.push(new Uint8Array(encoded));
            }
        }

        const finalChunk = encoder.flush();

        if (finalChunk.length > 0) {
            mp3Chunks.push(new Uint8Array(finalChunk));
        }

        const mp3Blob = new Blob(mp3Chunks, { type: "audio/mpeg" });
        const downloadUrl = URL.createObjectURL(mp3Blob);
        const link = document.createElement("a");
        link.href = downloadUrl;
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        link.remove();

        global.setTimeout(function () {
            URL.revokeObjectURL(downloadUrl);
        }, 1000);
    }

    global.savePatternAsMp3 = savePatternAsMp3;
})(window);
