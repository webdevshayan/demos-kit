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

// ---- Drawing ----

// Read the best 10 scores. Highest first. Then draw them.
async function loadScores() {
  try {
    const rows = await runSQL("SELECT name, score FROM scores ORDER BY score DESC LIMIT 10", []);
    drawList(rows);
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

// Draw the list of scores with rank numbers.
function drawList(rows) {
  const list = document.getElementById("list");
  list.innerHTML = "";
  if (rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No scores yet. Save yours first.";
    list.appendChild(empty);
    return;
  }
  rows.forEach(function (row, index) {
    const rank = index + 1;
    list.appendChild(makeScoreRow(rank, row[0], row[1]));
  });
}

// Build one row: the rank, the name, the score.
function makeScoreRow(rank, name, score) {
  const item = document.createElement("div");
  item.className = "item";
  const badge = document.createElement("span");
  badge.className = "rank";
  badge.textContent = String(rank);
  // The first three ranks get a special color.
  if (rank === 1) {
    badge.classList.add("gold");
  }
  if (rank === 2) {
    badge.classList.add("silver");
  }
  if (rank === 3) {
    badge.classList.add("bronze");
  }
  const nameSpan = document.createElement("span");
  nameSpan.className = "player-name";
  nameSpan.textContent = name;
  const scoreSpan = document.createElement("span");
  scoreSpan.className = "score-num";
  scoreSpan.textContent = String(score);
  item.appendChild(badge);
  item.appendChild(nameSpan);
  item.appendChild(scoreSpan);
  return item;
}

// ---- Saving ----

// Save one score in the database.
async function saveScore() {
  const nameBox = document.getElementById("nameBox");
  const scoreBox = document.getElementById("scoreBox");
  const name = nameBox.value.trim();
  const scoreText = scoreBox.value.trim();
  if (name === "") {
    showMessage("Please write your name.");
    return;
  }
  const score = Number(scoreText);
  if (scoreText === "" || isNaN(score)) {
    showMessage("Please write a number for the score.");
    return;
  }
  hideMessage();
  try {
    await runSQL("INSERT INTO scores (name, score) VALUES (?, ?)", [name, score]);
    nameBox.value = "";
    scoreBox.value = "";
    await loadScores();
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
  document.getElementById("saveButton").addEventListener("click", saveScore);
  connectEnterKey("nameBox");
  connectEnterKey("scoreBox");
  try {
    await runSQL("CREATE TABLE IF NOT EXISTS scores (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, score INTEGER)", []);
    await loadScores();
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

// Press the Enter key in a box to save fast.
function connectEnterKey(boxId) {
  document.getElementById(boxId).addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      saveScore();
    }
  });
}

start();
