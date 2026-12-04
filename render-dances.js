next_event = document.getElementById("next-event");
events = document.getElementById("events");
past_events = document.getElementById("past-events");

function getHostname(url) {
  var hostname = url.split('/')[2];
  if (hostname.slice(0,4) == "www.") {
    hostname = hostname.slice(4);
  }

  const short_names = {
    "facebook.com": "facebook",
    "meetup.com": "meetup",
    "instagram.com": "instagram",
  };
  return short_names[hostname] || hostname;
}

// Turns "4pm" or "7:30pm" into [4, 0, "pm"] or [7, 30, "pm"].
function parse_time(s) {
  const [, hour, minute, amPm] = s.trim().toLowerCase().match(
    /^(\d+)(?::(\d+))?\s*(am|pm)$/);
  return [Number(hour), Number(minute || 0), amPm];
}

function format_time(t) {
  const [hour, minute, amPm] = t;
  return hour.toString() + (minute ? (":" + minute) : "") + amPm;
}

function add_time(t, delta_hour, delta_minute) {
  [old_hour, old_minute, old_amPm] = t;
  let new_amPm = old_amPm;
  let new_minute = old_minute + delta_minute;
  let extra_hour = 0;
  if (new_minute > 60) {
    extra_hour = 1;
    new_minute -= 60;
  }
  let new_hour = old_hour + delta_hour + extra_hour;
  if (new_hour > 12) {
    new_hour -= 12;
    new_amPm = (old_amPm == "am" ? "pm" : "am");
  }
  return [new_hour, new_minute, new_amPm];
}

// Multi-line notes are indented to line up with the code around them, but
// Markdown would treat that indentation as a code block.
function dedent(text) {
  const lines = text.split("\n");
  const indents = lines.filter(line => line.trim())
                       .map(line => line.match(/^ */)[0].length);
  const indent = Math.min(...indents);
  return lines.map(line => line.slice(indent)).join("\n");
}

function mask_link(text) {
  return "[**" + text + "**](/accessibility)";
}

function render_masks(masks) {
  var masks_div = document.createElement("div");
  masks_div.className = "masks";
  masks_div.innerHTML =
    marked.parseInline("This dance is " + mask_link("mask-" + masks));
  return masks_div;
}

function render_schedule(schedule) {
  var table = document.createElement("table");
  schedule.forEach(line => {
    const [, time, activity] = line.match(/^(\S+)\s+(.*)$/);
    var row = table.insertRow();
    row.insertCell().textContent = time;
    row.insertCell().innerHTML = marked.parseInline(
      activity.replace(/mask-(required|optional)/g, mask_link));
  });
  return table;
}

function render_notes(notes) {
  var notes_div = document.createElement("div");
  notes_div.className = "notes";
  notes_div.innerHTML = marked.parse(dedent(notes));
  return notes_div;
}

function gen_events() {
  var yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
  var days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday",
              "Friday", "Saturday"];
  var previous_date = null;
  var day_div = null;
  var next_day = null;
  for (var i = 0; i < e.length; i++) {
    var event = e[i];

    // Something before the dance on the same day, like a workshop, is
    // listed just before it, and they're shown together as one day.  The
    // dance is the day's last entry, and it sets the date's color.
    const preceded_same_day = event.date == previous_date;
    previous_date = event.date;
    var last_of_day = event;
    for (var j = i + 1; j < e.length && e[j].date == event.date; j++) {
      last_of_day = e[j];
    }
    const followed_same_day = last_of_day !== event;

    // At midnight local time; a bare date would be midnight UTC.
    event.date = new Date(event.date + "T00:00");
    const links = event.link ? [].concat(event.link) : null;
    if (links) {
      var event_a = document.createElement("a");
      event_a.href = links[0];
    }
    var event_div = document.createElement("div");
    event_div.className = "event";
    if (followed_same_day) {
      event_div.classList.add("followed-same-day");
    }
    if (preceded_same_day) {
      event_div.classList.add("preceded-same-day");
    }
    var date_div = document.createElement("div");
    date_div.className = "date";
    var date_text = days[event.date.getDay()] + " " +
                    (event.date.getMonth() + 1) + "/" +
                    event.date.getDate();
    if (event.date.getYear() != new Date().getYear()) {
      date_text += "/" + (event.date.getYear() + 1900);
    }
    date_div.textContent = date_text;

    var default_title = "Contra Dance";
    const lesson_start = event.lesson_start ?
      parse_time(event.lesson_start) : [7, 0, "pm"];

    if (lesson_start[0] <= 6) {
      default_title = "Afternoon Contra Dance";
    }
    const day_lesson = last_of_day.lesson_start ?
      parse_time(last_of_day.lesson_start) : [7, 0, "pm"];
    if (day_lesson[0] <= 6) {
      date_div.classList.add("afternoon");
    }

    event_div.appendChild(date_div);

    var details_div = document.createElement("div");
    details_div.className = "details";
    event.title = event.title || default_title;
    var title_div = document.createElement("div");
    title_div.className = "title";
    title_div.textContent = event.title;
    event_div.appendChild(title_div);

    const cancelled = event.title.toLowerCase().startsWith("no dance");
    if (event.start) {
      // Something other than a contra dance, like a workshop.
      var time_div = document.createElement("div");
      time_div.className = "time";
      time_div.textContent = format_time(parse_time(event.start)) +
        (event.end ? "-" + format_time(parse_time(event.end)) : "");
      event_div.appendChild(time_div);
    } else if (!cancelled && !event.hide_times && !event.schedule) {
      const dance_start = event.dance_start ?
        parse_time(event.dance_start) : add_time(lesson_start, 0, 30);
      const dance_end = event.dance_end ?
        parse_time(event.dance_end) : add_time(dance_start, 3, 0);

      var lesson_div = document.createElement("div");
      lesson_div.className = "lesson";
      lesson_div.textContent = "Lesson: " + format_time(lesson_start);
      event_div.appendChild(lesson_div);

      var time_div = document.createElement("div");
      time_div.className = "time";
      time_div.textContent =
        "Dance: " + format_time(dance_start) + "-" + format_time(dance_end);
      event_div.appendChild(time_div);
    }

    if (event.location) {
      // Dances are at the Masonic Hall unless they say otherwise.
      var location_div = document.createElement("div");
      location_div.className = "location";
      var location_label = document.createElement("strong");
      location_label.textContent = "At a different location:";
      location_div.appendChild(location_label);
      location_div.appendChild(
        document.createTextNode(" " + event.location));
      details_div.appendChild(location_div);
    }
    if (event.schedule || event.notes) {
      var custom_div = document.createElement("div");
      custom_div.className = "custom";
      if (event.schedule) {
        custom_div.appendChild(render_schedule(event.schedule));
      }
      if (event.notes) {
        custom_div.appendChild(render_notes(event.notes));
      }
      details_div.appendChild(custom_div);
    }
    if (event.caller || event.band) {
      var performers_div = document.createElement("div");
      performers_div.className = "performers";
      if (!event.band) {
        performers_div.textContent = event.caller + " calling."
      } else if (!event.caller) {
        performers_div.textContent = event.band + " playing."
      } else {
        performers_div.textContent = event.caller + " calling to " + event.band;
      }
      details_div.appendChild(performers_div);
    }
    if (event.masks) {
      details_div.appendChild(render_masks(event.masks));
    }
    var links_div = document.createElement("div");
    if (links) {
      links_div.appendChild(document.createTextNode(" details on "));
      links.forEach((link, index) => {
        if (index > 0) {
          links_div.appendChild(document.createTextNode(", "));
        }
        const link_a = document.createElement("a");
        link_a.textContent = getHostname(link);
        link_a.href = link;
        link_a.className = "marklink";
        links_div.appendChild(link_a);
      })
    } else if (cancelled) {
      links_div.textContent ="Dance cancelled.";
    } else if (!event.caller && !event.band && !event.masks &&
               !event.schedule && !event.notes) {
      links_div.textContent ="details TBA";
    } else {
      links_div.style.display = "none";
    }
    details_div.appendChild(links_div);
    event_div.appendChild(details_div);
    clear_div = document.createElement("div");
    clear_div.className = "clear";
    event_div.appendChild(clear_div);

    var event_to_append = event_div;
    if (links) {
      event_a.appendChild(event_div);
      event_to_append = event_a;
    }

    // Each day's entries go together, in order, even though past days are
    // listed newest first.
    if (!preceded_same_day) {
      day_div = document.createElement("div");
      day_div.className = "day";
      if (event.date < yesterday) {
        past_events.insertBefore(day_div, past_events.firstChild);
      } else {
        events.appendChild(day_div);
      }
    }
    day_div.appendChild(event_to_append);
    if (event.date >= yesterday && !next_day && !followed_same_day &&
        !day_div.innerHTML.toLowerCase().includes("sold out")) {
      next_day = day_div;
    }
  }

  // The next event is the whole day, like a workshop and then the dance.
  if (next_day) {
    next_event.appendChild(next_day.cloneNode(/*deep=*/true));
  }
}

if (typeof e === "undefined") {
  // dances.js didn't run, almost always because of a typo.
  events.textContent = "Sorry, we couldn't load the list of dances. " +
    "If you just edited dances.js, look for a typo";
  if (window.dances_error && window.dances_error.lineno) {
    events.textContent += " near line " + window.dances_error.lineno + ": " +
      window.dances_error.message;
  }
  events.textContent += ".";
} else {
  gen_events();
}

show_past = false;
toggle_past = document.getElementById("toggle-past");

function update_toggle_past() {
  toggle_past.textContent = (show_past ? "Hide" : "Show") + " Past Events";
}

toggle_past.onclick = function() {
  show_past = !show_past;
  past_events.style.display = show_past ? "block" : "none";
  update_toggle_past();
  return false;
};

update_toggle_past();
