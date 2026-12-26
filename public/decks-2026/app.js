"use strict";

const months = ["January", "February", "March", "April", "May", "June",
                "July", "August", "September", "October", "November", "December"];
const storageKey = "pokemon-tcg:2026:calendar-v1";
const byId = id => document.getElementById(id);
const catalog = new Map(decks.map(deck => [deck.image, deck]));
const picker = byId("picker");
const confirmDialog = byId("confirm");
const search = byId("search");
const calendarGrid = byId("calendar");
const results = picker.querySelector(".results");
const downloadButton = byId("download");
let currentMonth;
let choices;
let selected = readCalendar();

function readCalendar() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved) && saved.length === months.length) {
      return saved.map(id => catalog.has(id) ? id : null);
    }
  } catch {
    warn("Browser storage is unavailable. Save an image before closing this tab.");
  }
  return months.map(() => null);
}

function warn(message) {
  byId("warning").textContent = message;
  byId("warning").hidden = false;
}

function saveCalendar(message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(selected));
  } catch {
    warn("Your browser couldn't save these changes. Save an image before closing this tab.");
  }
  paintCalendar();
  byId("announcement").textContent = message;
}

months.forEach((month, index) => {
  const tile = byId("month").content.firstElementChild.cloneNode(true);
  tile.querySelector(".label").textContent = month;
  tile.addEventListener("click", () => openPicker(index));
  calendarGrid.append(tile);
});

function paintCalendar() {
  selected.forEach((id, index) => {
    const deck = catalog.get(id);
    const tile = calendarGrid.children[index];
    const img = tile.querySelector("img");
    tile.classList.toggle("empty", !deck);
    const label = deck ? deck.name + " · Change deck" : "Choose deck";
    tile.setAttribute("aria-label", months[index] + " · " + label);
    tile.title = deck ? deck.name : "";
    if (!deck) {
      img.removeAttribute("src");
    } else if (img.getAttribute("src") !== imageURL(id)) {
      img.src = imageURL(id);
    }
  });
  byId("reset").disabled = !selected.some(Boolean);
}
function imageURL(id) {
  return "cards/" + id + ".webp";
}

function normalize(value) {
  return value.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
}

// July had no recorded events. Ties and extra slots use full-year popularity.
function rankDecks(index) {
  const month = index === 6 ? 5 : index;
  const total = d => d.entries.reduce((sum, value) => sum + value, 0);
  return [...decks].sort((a,b) => b.entries[month] - a.entries[month]
    || total(b) - total(a) || a.name.localeCompare(b.name, "en"))
    .map((deck, i) => ({
      ...deck, rank: deck.entries[month] ? i+1 : null,
      searchName: normalize(deck.name)
    }));
}

function openPicker(index) {
  currentMonth = index;
  choices = rankDecks(index);
  byId("month-name").textContent = months[index];
  byId("remove").hidden = !selected[index];
  byId("explanation").textContent = index === 6
    ? "No July events. Ranked by June tournament entries from"
    : index === 7
      ? choices.filter(d => d.rank).length + " decks ranked in August. Other picks use 2026 totals from"
      : "Ranked by " + months[index] + " tournament entries from";
  search.value = "";
  showChoices();
  picker.showModal();
  results.scrollTop = 0;
}

function showChoices() {
  const raw = search.value.trim();
  const query = normalize(raw);
  let shown;
  if (raw) {
    // Only fall back to variants when there is no deck-name match.
    const direct = [], related = [];
    for (const deck of choices) {
      if (!query) continue;
      if (deck.searchName.includes(query)) direct.push(deck);
      else {
        const alias = deck.aliases.find(name => normalize(name).includes(query));
        if (alias) related.push({ ...deck, match: alias });
      }
    }
    shown = direct.length ? direct : related;
  } else {
    shown = choices.slice(0,45);
  }
  byId("result-count").textContent = raw
    ? shown.length + (shown.length === 1 ? " result" : " results") + " across 2026"
    : currentMonth === 7 ? "45 decks by popularity" : "Top 45 by popularity";
  byId("no-match").hidden = !!shown.length;
  const fragment = document.createDocumentFragment();
  for (const deck of shown) {
    const active = selected[currentMonth] === deck.image;
    const item = document.createElement("button");
    item.type = "button";
    item.className = "choice";
    item.setAttribute("aria-pressed", String(active));
    const displayName = deck.match || deck.name;
    item.setAttribute("aria-label", displayName + (deck.rank ? ", rank " + deck.rank : ""));
    const thumb = document.createElement("span");
    thumb.className = "thumb";
    const picture = new Image(460,320);
    picture.alt = "";
    picture.loading = "lazy";
    picture.src = imageURL(deck.image);
    thumb.append(picture);
    if (deck.rank) {
      const badge = document.createElement("span");
      badge.className = "rank";
      badge.textContent = "#" + deck.rank;
      thumb.append(badge);
    }
    if (active) {
      const check = document.createElement("span");
      check.className = "check";
      check.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>';
      thumb.append(check);
    }
    const title = document.createElement("span");
    title.textContent = displayName;
    item.append(thumb, title);
    item.addEventListener("click", () => setMonth(deck.image));
    fragment.append(item);
  }
  byId("choices").replaceChildren(fragment);
  results.scrollTop = 0;
}

function setMonth(id) {
  selected[currentMonth] = id;
  picker.close();
  saveCalendar(months[currentMonth] + (id ? " · " + catalog.get(id).name : " cleared"));
}

search.addEventListener("input", showChoices);
search.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.isComposing) {
    event.preventDefault();
    byId("choices").firstElementChild?.click();
  }
});
byId("clear-query").addEventListener("click", () => {
  search.value = "";
  showChoices();
  search.focus();
});
picker.querySelector(".close").addEventListener("click", () => picker.close());
byId("remove").addEventListener("click", () => setMonth(null));
byId("reset").addEventListener("click", () => {
  confirmDialog.returnValue = "";
  confirmDialog.showModal();
});
confirmDialog.addEventListener("close", () => {
  if (confirmDialog.returnValue !== "clear") return;
  selected = months.map(() => null);
  saveCalendar("All months cleared");
  calendarGrid.firstElementChild.focus();
});
for (const modal of [picker, confirmDialog]) {
  modal.addEventListener("click", event => {
    const box = modal.getBoundingClientRect();
    if (event.target === modal && (event.clientX < box.left || event.clientX > box.right ||
        event.clientY < box.top || event.clientY > box.bottom)) modal.close();
  });
}
paintCalendar();
