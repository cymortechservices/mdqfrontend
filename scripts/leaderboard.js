const toggleSidebarButton = document.getElementById("toggle-sidebar");
const leftSidebar = document.getElementById("left-sidebar");

if (window.matchMedia("(max-width: 800px)").matches) {
  leftSidebar.classList.add("hide-show");
}

toggleSidebarButton.addEventListener("click", () => {
  leftSidebar.classList.toggle("hide-show");
});

//LEADERBOARD
