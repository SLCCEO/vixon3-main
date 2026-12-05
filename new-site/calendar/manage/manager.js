const managerPath = "/new-site/calendar/manage/";
const authPanel = document.querySelector("#managerAuth");
const managerApp = document.querySelector("#managerApp");
const authMessage = document.querySelector("#authMessage");
const signedInUser = document.querySelector("#signedInUser");
const eventsList = document.querySelector("#managerEvents");
const eventForm = document.querySelector("#eventForm");
const formMessage = document.querySelector("#formMessage");
const saveButton = document.querySelector("#saveEventButton");
const cancelButton = document.querySelector("#cancelEditButton");
const formTitle = document.querySelector("#formTitle");
let knownEvents = [];

const getZonedParts = (date, timezone) => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  return Object.fromEntries(parts.filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
};

const formatDateInput = (isoValue, timezone) => {
  const parts = getZonedParts(new Date(isoValue), timezone);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
};

const dateInputToIso = (value, timezone) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) throw new Error("Enter a valid event date and time.");
  const [, year, month, day, hour, minute] = match;
  const targetUtcParts = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
  let timestamp = targetUtcParts;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const local = getZonedParts(new Date(timestamp), timezone);
    const displayedUtcParts = Date.UTC(
      Number(local.year),
      Number(local.month) - 1,
      Number(local.day),
      Number(local.hour),
      Number(local.minute),
    );
    const difference = targetUtcParts - displayedUtcParts;
    if (difference === 0) return new Date(timestamp).toISOString();
    timestamp += difference;
  }
  throw new Error("That local time does not exist in the selected timezone. Choose another time.");
};

const prettyTime = (event) => new Intl.DateTimeFormat(undefined, {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: event.timezone,
}).format(new Date(event.starts_at));

const setMessage = (element, text, isError = false) => {
  element.textContent = text;
  element.classList.toggle("error", isError);
};

const loadEvents = async () => {
  const response = await fetch("/api/vex-node/calendar", { cache: "no-store" });
  if (response.status === 401) return { unauthorized: true };
  const result = await response.json();
  if (response.status === 403) return { forbidden: true, error: result.error };
  if (!response.ok) throw new Error(result.error || "Unable to load calendar.");
  if (!Array.isArray(result.events)) throw new Error("Calendar returned invalid data.");
  return result;
};

const renderEvents = () => {
  eventsList.replaceChildren();
  if (!knownEvents.length) {
    const empty = document.createElement("p");
    empty.className = "manager-message";
    empty.textContent = "No events have been created yet.";
    eventsList.append(empty);
    return;
  }

  knownEvents.forEach((event) => {
    const card = document.createElement("article");
    card.className = "manager-event";
    const title = document.createElement("h3");
    title.textContent = event.title;
    const details = document.createElement("p");
    details.textContent = `${prettyTime(event)} · ${event.category} · ${event.is_published ? "Published" : "Draft"}`;
    const actions = document.createElement("div");
    actions.className = "manager-event-actions";
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = "Edit";
    edit.addEventListener("click", () => editEvent(event));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.addEventListener("click", () => deleteEvent(event));
    actions.append(edit, remove);
    card.append(title, details, actions);
    eventsList.append(card);
  });
};

const setFormFromEvent = (event) => {
  eventForm.elements.id.value = event.id;
  eventForm.elements.title.value = event.title;
  eventForm.elements.description.value = event.description || "";
  eventForm.elements.category.value = event.category;
  eventForm.elements.timezone.value = event.timezone;
  eventForm.elements.starts_at.value = formatDateInput(event.starts_at, event.timezone);
  eventForm.elements.ends_at.value = formatDateInput(event.ends_at, event.timezone);
  eventForm.elements.location.value = event.location || "";
  eventForm.elements.event_url.value = event.event_url || "";
  eventForm.elements.is_published.checked = event.is_published;
  formTitle.textContent = "Edit event";
  saveButton.textContent = "Update event";
  cancelButton.hidden = false;
  setMessage(formMessage, "");
  eventForm.scrollIntoView({ behavior: "smooth", block: "start" });
};

const editEvent = (event) => setFormFromEvent(event);

const deleteEvent = async (event) => {
  if (!window.confirm(`Delete "${event.title}" from the calendar?`)) return;
  try {
    const response = await fetch(`/api/vex-node/calendar?id=${encodeURIComponent(event.id)}`, {
      method: "DELETE",
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Unable to delete event.");
    knownEvents = knownEvents.filter((item) => item.id !== event.id);
    renderEvents();
    if (eventForm.elements.id.value === event.id) resetForm();
    setMessage(formMessage, "Event deleted.");
  } catch (error) {
    setMessage(formMessage, error.message, true);
  }
};

const resetForm = () => {
  eventForm.reset();
  eventForm.elements.id.value = "";
  eventForm.elements.timezone.value = "America/Los_Angeles";
  eventForm.elements.is_published.checked = true;
  formTitle.textContent = "Create event";
  saveButton.textContent = "Save event";
  cancelButton.hidden = true;
};

const formToPayload = () => {
  const timezone = eventForm.elements.timezone.value;
  return {
    title: eventForm.elements.title.value,
    description: eventForm.elements.description.value,
    category: eventForm.elements.category.value,
    starts_at: dateInputToIso(eventForm.elements.starts_at.value, timezone),
    ends_at: dateInputToIso(eventForm.elements.ends_at.value, timezone),
    timezone,
    location: eventForm.elements.location.value,
    event_url: eventForm.elements.event_url.value || null,
    is_published: eventForm.elements.is_published.checked,
  };
};

eventForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  saveButton.disabled = true;
  setMessage(formMessage, "Saving event…");
  try {
    const payload = formToPayload();
    const eventId = eventForm.elements.id.value;
    const response = await fetch(eventId
      ? `/api/vex-node/calendar?id=${encodeURIComponent(eventId)}`
      : "/api/vex-node/calendar", {
      method: eventId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Unable to save event.");
    if (eventId) {
      knownEvents = knownEvents.map((item) => item.id === eventId ? result.event : item);
    } else {
      knownEvents.push(result.event);
    }
    knownEvents.sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    renderEvents();
    resetForm();
    setMessage(formMessage, "Calendar updated. Published events will appear on the public calendar.");
  } catch (error) {
    setMessage(formMessage, error.message, true);
  } finally {
    saveButton.disabled = false;
  }
});

cancelButton.addEventListener("click", resetForm);

document.querySelector("#signInButton").addEventListener("click", () => {
  window.location.assign(`/api/vex-node/login?return_to=${encodeURIComponent(managerPath)}`);
});

document.querySelector("#signOutButton").addEventListener("click", async () => {
  try {
    const response = await fetch("/api/vex-node/logout", {
      method: "POST",
      cache: "no-store",
    });
    if (!response.ok) throw new Error("Could not sign out.");
    window.location.reload();
  } catch (error) {
    setMessage(formMessage, error.message, true);
  }
});

const authResult = new URLSearchParams(window.location.search).get("auth");
if (authResult) {
  setMessage(authMessage, authResult === "denied"
    ? "This Discord account is not authorized to manage the calendar."
    : "Discord sign-in did not complete. Please try again.", authResult !== "success");
  window.history.replaceState({}, "", managerPath);
}

async function initializeManager() {
  try {
    const result = await loadEvents();
    if (result.unauthorized) {
      authPanel.hidden = false;
      return;
    }
    if (result.forbidden) {
      authPanel.hidden = false;
      setMessage(authMessage, result.error || "Your Discord account does not have calendar manager access.", true);
      return;
    }
    knownEvents = result.events;
    signedInUser.textContent = `Signed in as ${result.user.username} · manager access verified`;
    managerApp.hidden = false;
    renderEvents();
  } catch (error) {
    authPanel.hidden = false;
    setMessage(authMessage, error.message, true);
  }
}

initializeManager();
