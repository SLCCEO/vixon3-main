const menuButton = document.querySelector(".menu-button");
const navLinks = document.querySelector("#navLinks");

menuButton.addEventListener("click", () => {
  const open = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!open));
  navLinks.classList.toggle("open", !open);
});

navLinks.addEventListener("click", (event) => {
  if (event.target.matches("a")) {
    menuButton.setAttribute("aria-expanded", "false");
    navLinks.classList.remove("open");
  }
});

document.querySelectorAll("#year, .year").forEach((element) => {
  element.textContent = new Date().getFullYear();
});

const parentDomain = window.location.hostname || "localhost";
const twitchPlayer = document.querySelector("#twitchPlayer");
if (twitchPlayer) {
  twitchPlayer.src =
    `https://player.twitch.tv/?channel=vexoncore&parent=${encodeURIComponent(parentDomain)}&muted=true&autoplay=false`;
}

async function syncTwitch() {
  const status = document.querySelector("#liveStatus");
  try {
    const response = await fetch("/api/twitch", { cache: "no-store" });
    if (!response.ok) throw new Error("Twitch service unavailable");
    const data = await response.json();
    const streamers = Array.isArray(data.streamers) ? data.streamers : [];

    const vexon = streamers.find((item) => item.login === "vexoncore");
    if (vexon && status) {
      status.innerHTML = '<i></i> Twitch channel available';
      status.title = "Live status details become available after the server-side Twitch sync is connected";
    }

    const creators = streamers.filter((item) => item.login !== "vexoncore").slice(0, 2);
    const grid = document.querySelector("#creatorGrid");
    if (!grid) return;
    creators.forEach((creator) => {
      const card = document.createElement("article");
      card.className = "creator-card";
      const image = document.createElement("img");
      image.src = creator.profileImageUrl || "../assets/images/vexon-studios-logo.png";
      image.alt = "";
      const copy = document.createElement("div");
      const label = document.createElement("span");
      label.textContent = "Creator profile";
      const name = document.createElement("h3");
      name.textContent = creator.displayName || creator.login;
      const detail = document.createElement("p");
      detail.textContent = "Twitch creator";
      copy.append(label, name, detail);
      const link = document.createElement("a");
      link.href = creator.url || `https://www.twitch.tv/${encodeURIComponent(creator.login)}`;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "↗";
      card.append(image, copy, link);
      grid.append(card);
    });
  } catch {
    if (status) status.innerHTML = '<i></i> Twitch link ready';
  }
}

if (document.querySelector("#creatorGrid") || document.querySelector("#liveStatus")) {
  syncTwitch();
}
