
const startButton = document.getElementById("startButton");
const statusMessage = document.getElementById("statusMessage");

startButton.addEventListener("click", function () {
    statusMessage.textContent =
        "Welcome to CSUN Studios! The editor is coming soon.";
});
