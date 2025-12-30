const successalert = document.querySelector('.flashboxsuccess-alert'); // Select the div
    setTimeout(() => {
      successalert.style.display = 'none';
    }, 10000); 

const erroralert = document.querySelector('.flashboxerror-alert'); // Select the div
    setTimeout(() => {
      erroralert.style.display = 'none';
    }, 10000);



const bars = document.getElementsByClassName("navtoggle");
var x;
        const sidebar = document.querySelector(".navbar");
        const toggleOff = document.querySelector(".fa-times");
        const toggleOn = document.querySelector(".fa-bars");
        const content = document.querySelector(".contentbox");

        // js script to toogle sidebar on and off

        for (x = 0; x < bars.length; x++) {
        bars[x].addEventListener("click", function() {
            sidebar.classList.toggle("hide-navbar");
            sidebar.classList.toggle("show-navbar");
            content.classList.toggle("fullcontentbox");
            toggleOn.classList.toggle("fa-bars");
            toggleOn.classList.toggle("fa-times");
        });
        }

        

function myFunction() {
     var copyText = document.getElementById("copy");
     copyText.select();
     copyText.setSelectionRange(0, 99999);
    navigator.clipboard
    .writeText(copyText.value)
    .then(() => {
        alert("successfully copied");
    })
    .catch(() => {
        alert("something went wrong");
    });
}

