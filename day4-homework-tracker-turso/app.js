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

// Read all tasks from the database. Then draw them.
async function loadTasks() {
  try {
    const rows = await runSQL("SELECT id, text, done FROM homework ORDER BY id DESC", []);
    drawList(rows);
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

// Draw the list of tasks. Count the done tasks too.
function drawList(rows) {
  const list = document.getElementById("list");
  list.innerHTML = "";
  if (rows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No tasks yet. Write one and press Add.";
    list.appendChild(empty);
    paintCounter(0, 0);
    return;
  }
  let doneCount = 0;
  rows.forEach(function (row) {
    const id = row[0];
    const text = row[1];
    const done = row[2];
    if (done === 1) {
      doneCount = doneCount + 1;
    }
    list.appendChild(makeTaskRow(id, text, done));
  });
  paintCounter(doneCount, rows.length);
}

// Build one row for one task.
function makeTaskRow(id, text, done) {
  const item = document.createElement("div");
  item.className = "item";
  if (done === 1) {
    item.classList.add("done");
  }
  const label = document.createElement("span");
  label.className = "task-text";
  label.textContent = text;
  const delButton = document.createElement("button");
  delButton.className = "delbutton";
  delButton.type = "button";
  delButton.textContent = "X";
  // Tap the row to change done. Tap the X to remove the task.
  item.addEventListener("click", function () {
    tapTask(id, done);
  });
  delButton.addEventListener("click", function (event) {
    // Stop the tap from also marking the task as done.
    event.stopPropagation();
    deleteTask(id);
  });
  item.appendChild(label);
  item.appendChild(delButton);
  return item;
}

// Show how many tasks are done.
function paintCounter(doneCount, total) {
  const counter = document.getElementById("counter");
  counter.textContent = "Done: " + doneCount + " of " + total;
}

// ---- Saving and changing ----

// Add a task. Save it in the database. Then show the list again.
async function addTask() {
  const box = document.getElementById("taskBox");
  const text = box.value.trim();
  if (text === "") {
    showMessage("Please write a task first.");
    return;
  }
  hideMessage();
  try {
    await runSQL("INSERT INTO homework (text, done) VALUES (?, ?)", [text, 0]);
    box.value = "";
    await loadTasks();
  } catch (error) {
    showMessage("Could not save. Try again.");
  }
}

// A task was tapped. Done becomes not done. Not done becomes done.
async function tapTask(id, done) {
  const newDone = done === 1 ? 0 : 1;
  try {
    await runSQL("UPDATE homework SET done = ? WHERE id = ?", [newDone, id]);
    await loadTasks();
  } catch (error) {
    showMessage("Could not save. Try again.");
  }
}

// Remove one task from the database. Then show the list again.
async function deleteTask(id) {
  try {
    await runSQL("DELETE FROM homework WHERE id = ?", [id]);
    await loadTasks();
  } catch (error) {
    showMessage("Could not remove the task. Try again.");
  }
}

// ---- Start ----

// Make the table the first time. Then connect the button. Then load.
async function start() {
  if (!setupIsDone()) {
    showSetupNotice();
    return;
  }
  document.getElementById("addButton").addEventListener("click", addTask);
  const box = document.getElementById("taskBox");
  box.addEventListener("keydown", function (event) {
    // Press the Enter key to add the task fast.
    if (event.key === "Enter") {
      addTask();
    }
  });
  try {
    await runSQL("CREATE TABLE IF NOT EXISTS homework (id INTEGER PRIMARY KEY AUTOINCREMENT, text TEXT, done INTEGER)", []);
    await loadTasks();
  } catch (error) {
    showMessage("Could not load data. Check the database URL and token.");
  }
}

start();
