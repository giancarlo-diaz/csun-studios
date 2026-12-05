// AudioWorklet that copies whatever it hears to the main thread, one
// 128-frame block at a time. Export.js uses it to record the project.

class CaptureProcessor extends AudioWorkletProcessor {
    process(inputs) {
        const input = inputs[0];

        if (input && input.length > 0) {
            const left = input[0].slice();
            const right = (input[1] || input[0]).slice();

            this.port.postMessage(
                { frame: currentFrame, left, right },
                [left.buffer, right.buffer]
            );
        }

        return true;
    }
}

registerProcessor("capture-processor", CaptureProcessor);
