
const CATALOG_URL =
  "https://anadolu-radio-catalog.legogol-enault.workers.dev/";

const R2_BASE =
  "https://pub-d964556087b84b3c913e86717efbc0d4.r2.dev";

// Éléments de l'interface
const stationButtons = document.getElementById("stationButtons");
const stationDisplay = document.getElementById("station");
const stationFlag = document.getElementById("stationFlag");

const stationFlags = {
  italy: "italy.png",
  france: "france.png",
  turkiye: "turkiye.png",
  armenia: "armenia.png",
  kurdistan: "kurdistan.png",
  "straits commission": "straits-commission.png"
};
const stationLabels = {
  armenia: "Bagratid Armenian Empire II",
  "straits commission": "International Straights Commission",
  kurdistan: "Free Kurdish Confederation",
  turkiye: "Türkische Nationalisten",
  italy: "Le colonie del Regno d'Italia di Esapoli Dorica, del Dodecaneso, della Caria, della Licia, della Panfilia",
  france: "Mandat Français en Syrie et au Liban"
};
const trackDisplay = document.getElementById("track");
const statusDisplay = document.getElementById("status");
const trackNumberDisplay = document.getElementById("trackNumber");
const volumeInput = document.getElementById("volume");
const volumeValue = document.getElementById("volumeValue");
const progress = document.getElementById("progress");
const currentTimeDisplay = document.getElementById("currentTime");
const durationDisplay = document.getElementById("duration");
const randomNextButton = document.getElementById("randomNext");

const playButton = document.getElementById("play");
const nextButton = document.getElementById("next");
const previousButton = document.getElementById("previous");

// Lecteur audio
const audio = new Audio();

audio.volume = Number(volumeInput.value) / 100;

// Données de la radio
let catalogue = {};
let currentStation = null;
let playlist = [];
let trackIndex = 0;
let isPlaying = false;

// Mélanger une liste de morceaux
function shuffle(array) {
  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

// Transformer le nom du dossier en nom lisible
function formatStationName(name) {
  return stationLabels[name] || name.replace(/_/g, " ").toUpperCase();
}

// Construire les boutons des stations
function renderStationButtons() {
  stationButtons.innerHTML = "";

  const stations = Object.keys(catalogue).sort();

  stations.forEach((station) => {
    const tracks = catalogue[station];

    const button = document.createElement("button");

    button.textContent = tracks.length > 0
      ? formatStationName(station)
      : formatStationName(station) + " — NO SIGNAL";

    if (station === currentStation) {
      button.classList.add("active");
    }

    button.addEventListener("click", () => {
      selectStation(station);
    });

    stationButtons.appendChild(button);
  });
}

// Récupérer le catalogue depuis Cloudflare
async function loadCatalogue() {
  try {
    const response = await fetch(CATALOG_URL, {
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("Catalogue unavailable");
    }

    const newCatalogue = await response.json();

    // Vérifier et normaliser les stations
    catalogue = {};

    for (const [station, tracks] of Object.entries(newCatalogue)) {
      catalogue[station] = Array.isArray(tracks) ? tracks : [];
    }

    renderStationButtons();

    if (currentStation === null) {
      statusDisplay.textContent = "STANDBY";
    }

    console.log("Catalogue updated:", catalogue);

  } catch (error) {
    console.error("Catalogue error:", error);

    if (Object.keys(catalogue).length === 0) {
      statusDisplay.textContent = "CONNECTION ERROR";
      trackDisplay.textContent = "Unable to load radio catalogue.";
    }
  }
}

// Sélectionner une station
function selectStation(station) {
  currentStation = station;

  const tracks = catalogue[station] || [];

  renderStationButtons();

  stationDisplay.textContent = formatStationName(station);
  const flagFile = stationFlags[station];

if (flagFile) {
  stationFlag.src = `flags/${flagFile}`;
  stationFlag.classList.add("visible");
} else {
  stationFlag.removeAttribute("src");
  stationFlag.classList.remove("visible");
}

  // Station vide
  if (tracks.length === 0) {
    audio.pause();
    audio.removeAttribute("src");
    audio.load();

    playlist = [];
    isPlaying = false;

    statusDisplay.textContent = "NO TRANSMISSION";
    trackDisplay.textContent = "No music available on this station.";

    trackNumberDisplay.textContent = "TRACK -- / --";
    playButton.textContent = "▶ PLAY";

    return;
  }

  // Mélanger les morceaux
  playlist = shuffle(tracks);
  trackIndex = 0;

  playTrack();
}

// Construire l'adresse du morceau
// Convertir les secondes en minutes:secondes
function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

// Actualiser la barre de progression
audio.addEventListener("timeupdate", () => {
  if (!Number.isFinite(audio.duration)) return;

  progress.value = (audio.currentTime / audio.duration) * 100;

  currentTimeDisplay.textContent = formatTime(audio.currentTime);
  durationDisplay.textContent = formatTime(audio.duration);
});

// Récupérer la durée du morceau
audio.addEventListener("loadedmetadata", () => {
  durationDisplay.textContent = formatTime(audio.duration);
});

// Permettre de déplacer la barre
progress.addEventListener("input", () => {
  if (!Number.isFinite(audio.duration)) return;

  audio.currentTime = (Number(progress.value) / 100) * audio.duration;
});
function getTrackURL(track) {
  const encodedPath = track.file
    .split("/")
    .map(part => encodeURIComponent(part))
    .join("/");

  return `${R2_BASE}/${encodedPath}`;
}

// Lire le morceau sélectionné
async function playTrack() {
  if (playlist.length === 0) return;

  const track = playlist[trackIndex];

  audio.src = getTrackURL(track);
  audio.load();

  trackDisplay.textContent = `${track.artist} — ${track.title}`;

  trackNumberDisplay.textContent =
    `TRACK ${trackIndex + 1} / ${playlist.length}`;

  statusDisplay.textContent = "TRANSMITTING";

  try {
    await audio.play();

    isPlaying = true;
    playButton.textContent = "Ⅱ PAUSE";

  } catch (error) {
    isPlaying = false;
    playButton.textContent = "▶ PLAY";
    statusDisplay.textContent = "PLAYBACK ERROR";

    console.error("Playback error:", error);
  }
}

// Morceau suivant
function nextTrack() {
  if (playlist.length === 0) return;

  trackIndex++;

  if (trackIndex >= playlist.length) {
    playlist = shuffle(playlist);
    trackIndex = 0;
  }

  playTrack();
}
// Lancer un morceau choisi au hasard
function playRandomTrack() {
  if (playlist.length === 0) return;

  if (playlist.length === 1) {
    trackIndex = 0;
  } else {
    let randomIndex;

    do {
      randomIndex = Math.floor(Math.random() * playlist.length);
    } while (randomIndex === trackIndex);

    trackIndex = randomIndex;
  }

  playTrack();
}

// Morceau précédent
function previousTrack() {
  if (playlist.length === 0) return;

  trackIndex--;

  if (trackIndex < 0) {
    trackIndex = playlist.length - 1;
  }

  playTrack();
}

// Lecture / pause
async function togglePlayback() {
  if (playlist.length === 0) return;

  if (audio.paused) {
    try {
      await audio.play();

      isPlaying = true;
      statusDisplay.textContent = "TRANSMITTING";
      playButton.textContent = "Ⅱ PAUSE";

    } catch (error) {
      console.error("Playback error:", error);
      statusDisplay.textContent = "PLAYBACK ERROR";
    }

  } else {
    audio.pause();

    isPlaying = false;
    statusDisplay.textContent = "PAUSED";
    playButton.textContent = "▶ PLAY";
  }
}

// Contrôle du volume
volumeInput.addEventListener("input", () => {
  audio.volume = Number(volumeInput.value) / 100;

  volumeValue.textContent = `${volumeInput.value}%`;
});

// Commandes
playButton.addEventListener("click", togglePlayback);
nextButton.addEventListener("click", nextTrack);
previousButton.addEventListener("click", previousTrack);
randomNextButton.addEventListener("click", () => {
  playRandomTrack();
});

// Passer automatiquement au morceau suivant
audio.addEventListener("ended", nextTrack);

// Signaler une erreur de chargement audio
audio.addEventListener("error", () => {
  if (playlist.length > 0) {
    statusDisplay.textContent = "SIGNAL LOST";
    console.error("Unable to load audio:", audio.src);
  }
});

// Premier chargement du catalogue
loadCatalogue();

// Actualisation automatique toutes les 60 secondes
setInterval(loadCatalogue, 60000);
