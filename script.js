
//const startButton = document.getElementById("startButton");
const statusMessage = document.getElementById("statusMessage");
const container = document.querySelector('.container');
const registerBtn = document.querySelector('.register-btn');
const loginBtn = document.querySelector('.login-btn');

//Open studio button --> login page
//startButton.addEventListener("click", function() { 
  //  window.location.href = "login.html";
//});

registerBtn.addEventListener('click', () => {
    container.classList.add('active');
})

loginBtn.addEventListener('click', () => {
    container.classList.remove('active');
})