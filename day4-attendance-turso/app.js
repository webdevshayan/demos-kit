// STEP 1: Paste your Turso database URL here.
const TURSO_DATABASE_URL = "PASTE-YOUR-DATABASE-URL-HERE";
// STEP 2: Paste your Turso token (a secret key) here.
const TURSO_AUTH_TOKEN = "PASTE-YOUR-TOKEN-HERE";

// The 10 students in our class.
const STUDENTS = [
  "Ayesha Khan",
  "Bilal Ahmed",
  "Fatima Noor",
  "Hassan Raza",
  "Zainab Malik",
  "Ali Hassan",
  "Sana Iqbal",
  "Umar Farooq",
  "Hira Shahid",
  "Ahmed Ali"
];

// This remembers who is present today.
// Example: marks["Ayesha Khan"] = 1 means present.
const marks = {};

// ---- Database helper ----

// Send one SQL command to Turso. Give back the rows it found.
async function runSQL(sql, args) {
  const body = {
    requests: [
      { type: "execute", stmt: { sql: sql, args: args } },
      { type: "close" }
    ]
  };
  const response = await fetch(TURSO_DATABASE_URL + "/v2/pipeline", {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + TURSO_AUTH_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  if (!response.ok) {
    throw new Error("Database problem. Code: " + response.status);
  }
  const data = await response.json();
  return takeRows(data);
}

// Pull the rows out of the answer from Turso.
// Sometimes the answer has no rows. Then give back an empty list.
function takeRows(data) {
  const first = data.results && data.results[0];
  if (!first) {
    return [];
  }
  if (first.type === "error") {
    throw new Error("Database problem.");
  }
  const result = first.response && first.response.result;
  if (!result || !result.rows) {
    return [];
  }
  return result.rows;
}

// ---- Setup check ----

// Look at the two lines at the top of this file.
// Are they filled in?
function setupIsDone() {
  const urlIsDone = TURSO_DATABASE_URL.indexOf("PASTE-YOUR") === -1;
  const tokenIsDone = TURSO_AUTH_TOKEN.indexOf("PASTE-YOUR") === -1;
  return urlIsDone && tokenIsDone;
}

// Show the big yellow notice. Hide the rest of the page.
function showSetupNotice() {
  document.getElementById("notice").hidden = false;
  document.getElementById("main").hidden = true;
}

// ---- Dates ----

// Get today as text. Example: 2027-01-01
function getToday() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

// ---- Drawing on the screen ----

// Build one button for every student.
function buildList() {
  const list = document.getElementById("list");
  list.innerHTML = "";
  STUDENTS.forEach(function (name, index) {
    const button = document.createElement("button");
    button.className = "student";
    button.type = "button";
    button.addEventListener("click", function () {
      tapStudent(index);
    });
    const nameSpan = document.createElement("span");
    nameSpan.textContent = name;
    const statusSpan = document.createElement("span");
    statusSpan.className = "status";
    button.appendChild(nameSpan);
    button.appendChild(statusSpan);
    list.appendChild(button);
    paintRow(index);
  });
}

// Paint one row. Present is green. Absent is gray.
function paintRow(index) {
  const button = document.getElementById("list").children[index];
  const name = STUDENTS[index];
  const statusSpan = button.querySelector(".status");
  if (marks[name] === 1) {
    button.classList.add("present");
    statusSpan.textContent = "Present";
  } else {
    button.classList.remove("present");
    statusSpan.textContent = "Absent";
  }
}

// Count the present students. Show the number at the top.
function paintCounter() {
  let count = 0;
  STUDENTS.forEach(function (name) {
    if (marks[name] === 1) {
      count = count + 1;
    }
  });
  document.getElementById("counter").textContent = "Present today: " + count + " of 10";
}

// Show a short message on the screen.
function showMessage(text) {
  const box = document.getElementById("message");
  box.textContent = text;
  box.hidden = false;
}

// ---- Saving and loading ----

// Read the marks for today from the database.
async function loadMarks() {
  const day = getToday();
  const rows = await runSQL("SELECT name, present FROM attendance WHERE day = ?", [day]);
  rows.forEach(function (row) {
    // row[0] is the name. row[1] is 1 or 0.
    marks[row[0]] = row[1];
  });
}

// A student was tapped. Present becomes Absent. Absent becomes Present.
// Save the new mark in the database.
async function tapStudent(index) {
  const name = STUDENTS[index];
  const day = getToday();
  const newMark = marks[name] === 1 ? 0 : 1;
  try {
    // One student has one row for each day. Remove the old row first.
    await runSQL("DELETE FROM attendance WHERE name = ? AND day = ?", [name, day]);
    await runSQL("INSERT INTO attendance (name, day, present) VALUES (?, ?, ?)", [name, day, newMark]);
    marks[name] = newMark;
    paintRow(index);
    paintCounter();
  } catch (error) {
    showMessage("Could not save. Try again.");
  }
}

// ---- Start ----

// Make the table the first time. Then load the marks.
async function start() {
  if (!setupIsDone()) {
    showSetupNotice();
    return;
  }
  buildList();
  paintCounter();
  try {
    await runSQL("CREATE TABLE IF NOT EXISTS attendance (name TEXT, day TEXT, present INTEGER)", []);
    await loadMarks();
    STUDENTS.forEach(function (name, index) {
      paintRow(index);
    });
    paintCounter();
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

start();
