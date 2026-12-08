const toggleSidebarButton = document.getElementById("toggle-sidebar");
const leftSidebar = document.getElementById("left-sidebar");
const mainContent = document.getElementById("main");
const materialInput = document.getElementById("src");
const selectedFilesList = document.getElementById("selected-files");
const uploadError = document.getElementById("upload-error");
const maxFileSize = 10 * 1024 * 1024;
let selectedFiles = [];

if (window.matchMedia("(max-width: 800px)").matches) {
  leftSidebarButtonState();
}

function leftSidebarButtonState() {
  leftSidebar.classList.add("hide-show");
}

toggleSidebarButton.addEventListener("click", () => {
  leftSidebar.classList.toggle("hide-show");
  mainContent.classList.toggle("main2");
});

materialInput.addEventListener("change", () => {
  const oversizedFiles = [];
  for (const file of materialInput.files) {
    if (file.size > maxFileSize) {
      oversizedFiles.push(file.name);
      continue;
    }
    if (
      !selectedFiles.some(
        (selected) =>
          selected.name === file.name &&
          selected.size === file.size &&
          selected.lastModified === file.lastModified,
      )
    ) {
      selectedFiles.push(file);
    }
  }
  renderSelectedFiles();

  uploadError.hidden = oversizedFiles.length === 0;
  uploadError.textContent = oversizedFiles.length
      ? `Each upload must be 10 MB or smaller. Not added: ${oversizedFiles.join(", ")}. You can leave uploads empty and use the built-in textbooks.`
    : "";
});

  function renderSelectedFiles() {
  const transfer = new DataTransfer();
  selectedFiles.forEach((file) => transfer.items.add(file));
  materialInput.files = transfer.files;
  selectedFilesList.replaceChildren();

  selectedFiles.forEach((file, index) => {
    const item = document.createElement("li");
    item.className = "selected-file";

    const name = document.createElement("span");
    name.className = "selected-file-name";
    name.textContent = `${file.name} · ${formatFileSize(file.size)}`;
    name.title = file.name;

    const removeButton = document.createElement("button");
    removeButton.className = "remove-file";
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove ${file.name}`);
    removeButton.addEventListener("click", () => {
      selectedFiles.splice(index, 1);
      renderSelectedFiles();
    });

    item.append(name, removeButton);
    selectedFilesList.append(item);
  });
}

function formatFileSize(bytes) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
