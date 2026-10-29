function playSound(soundId, rate) {
    const audio = document.getElementById(soundId);

    audio.playbackRate = rate;
    audio.preservesPitch = false;
    audio.currentTime = 0;

    audio.play();
}