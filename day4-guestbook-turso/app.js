// STEP 1: Paste your Turso database URL here.
const TURSO_DATABASE_URL = "PASTE-YOUR-DATABASE-URL-HERE";
// STEP 2: Paste your Turso token (a secret key) here.
const TURSO_AUTH_TOKEN = "PASTE-YOUR-TOKEN-HERE";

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

// ---- Messages on the screen ----

// Show a short message on the screen.
function showMessage(text) {
  const box = document.getElementById("message");
  box.textContent = text;
  box.hidden = false;
}

// Hide the message box again.
function hideMessage() {
  document.getElementById("message").hidden = true;
}

// ---- Dates ----

// Get the date and time right now as text.
function getNow() {
  return new Date().toISOString();
}

// Show only the day part of the date. Example: 2027-01-01
function getDayPart(createdAt) {
  if (typeof createdAt === "string" && createdAt.length >= 10) {
    return createdAt.slice(0, 10);
  }
  return "";
}

// ---- Drawing ----

// Read all messages from the database. Newest first. Then draw them.
async function loadMessages() {
  try {
    const rows = await runSQL("SELECT name, message, created_at FROM guestbook ORDER BY created_at DESC, id DESC", []);
    drawList(rows);
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

// Draw the messages.
function drawList(rows) {
  const list = document.getElementById("list");
  list.innerHTML = "";
  if (rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No messages yet. Write the first one.";
    list.appendChild(empty);
    return;
  }
  rows.forEach(function (row) {
    list.appendChild(makeMessageCard(row[0], row[1], row[2]));
  });
}

// Build one card for one message.
function makeMessageCard(name, message, createdAt) {
  const card = document.createElement("div");
  card.className = "msg-card";
  const topRow = document.createElement("div");
  topRow.className = "msg-top";
  const nameSpan = document.createElement("span");
  nameSpan.className = "msg-name";
  nameSpan.textContent = name;
  const dateSpan = document.createElement("span");
  dateSpan.className = "msg-date";
  dateSpan.textContent = getDayPart(createdAt);
  topRow.appendChild(nameSpan);
  topRow.appendChild(dateSpan);
  const textP = document.createElement("p");
  textP.className = "msg-text";
  textP.textContent = message;
  card.appendChild(topRow);
  card.appendChild(textP);
  return card;
}

// ---- Saving ----

// Save one message in the database.
async function sendMessage() {
  const nameBox = document.getElementById("nameBox");
  const messageBox = document.getElementById("messageBox");
  const name = nameBox.value.trim();
  const message = messageBox.value.trim();
  if (name === "") {
    showMessage("Please write your name.");
    return;
  }
  if (message === "") {
    showMessage("Please write a message.");
    return;
  }
  hideMessage();
  try {
    await runSQL("INSERT INTO guestbook (name, message, created_at) VALUES (?, ?, ?)", [name, message, getNow()]);
    nameBox.value = "";
    messageBox.value = "";
    await loadMessages();
  } catch (error) {
    showMessage("Could not save. Try again.");
  }
}

// ---- Start ----

// Make the table the first time. Then connect the button. Then load.
async function start() {
  if (!setupIsDone()) {
    showSetupNotice();
    return;
  }
  document.getElementById("sendButton").addEventListener("click", sendMessage);
  try {
    await runSQL("CREATE TABLE IF NOT EXISTS guestbook (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, message TEXT, created_at TEXT)", []);
    await loadMessages();
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

start();
