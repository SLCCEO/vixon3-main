const eventsContainer = document.querySelector("#calendarEvents");
const statusMessage = document.querySelector("#calendarStatus");

const formatEventTime = (event) => {
  const formatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: event.timezone || "America/Los_Angeles",
  });
  const start = formatter.format(new Date(event.starts_at));
  const end = formatter.format(new Date(event.ends_at));
  return `${start} – ${end}`;
};

const renderEvents = (events) => {
  eventsContainer.replaceChildren();
  if (!events.length) {
    const empty = document.createElement("p");
    empty.className = "calendar-empty";
    empty.textContent = "No upcoming public events are scheduled yet. Check back soon.";
    eventsContainer.append(empty);
    return;
  }

  events.forEach((event) => {
    const card = document.createElement("article");
    card.className = "calendar-event";

    const top = document.createElement("div");
    top.className = "calendar-event-top";
    const time = document.createElement("time");
    time.dateTime = event.starts_at;
    time.textContent = formatEventTime(event);
    const category = document.createElement("span");
    category.className = "calendar-event-category";
    category.textContent = event.category;
    top.append(time, category);

    const title = document.createElement("h2");
    title.textContent = event.title;
    card.append(top, title);

    if (event.description) {
      const description = document.createElement("p");
      description.textContent = event.description;
      card.append(description);
    }

    const meta = document.createElement("div");
    meta.className = "calendar-event-meta";
    if (event.location) {
      const location = document.createElement("span");
      location.textContent = event.location;
      meta.append(location);
    }
    if (event.timezone) {
      const timezone = document.createElement("span");
      timezone.textContent = event.timezone.replaceAll("_", " ");
      meta.append(timezone);
    }
    if (meta.childElementCount) card.append(meta);

    if (event.event_url) {
      const link = document.createElement("a");
      link.href = event.event_url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "Event details ↗";
      card.append(link);
    }
    eventsContainer.append(card);
  });
};

async function loadCalendar() {
  statusMessage.textContent = "Loading upcoming events…";
  try {
    const response = await fetch("/api/calendar", { cache: "no-store" });
    if (!response.ok) throw new Error("Calendar service is unavailable.");
    const result = await response.json();
    if (!Array.isArray(result.events)) throw new Error("Calendar returned invalid data.");
    renderEvents(result.events);
    statusMessage.textContent = "Schedule synced with Vexon Studios.";
  } catch (error) {
    const empty = document.createElement("p");
    empty.className = "calendar-empty";
    empty.textContent = "The event calendar is temporarily unavailable. Please try again later.";
    eventsContainer.replaceChildren(empty);
    statusMessage.textContent = error.message;
  }
}

loadCalendar();
window.setInterval(loadCalendar, 60_000);
