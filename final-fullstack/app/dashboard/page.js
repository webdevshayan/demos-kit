"use client";

import { useEffect, useState } from "react";

export default function DashboardPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  async function loadAnnouncements() {
    try {
      // BUG-B1: fetch address is missing a leading slash
      const response = await fetch("api/announcements");
      const data = await response.json();
      setAnnouncements(data.announcements || []);
    } catch {
      setAnnouncements([]);
    }
  }

  useEffect(() => {
    loadAnnouncements();
  }, []);

  async function handleSubmit(event) {
    event.preventDefault();
    await fetch("/api/announcements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: title, body: body }),
    });
    setTitle("");
    setBody("");
    loadAnnouncements();
  }

  return (
    <main className="page">
      <div className="topbar">
        <h1>Announcements</h1>
        <a className="logout" href="/">
          Log out
        </a>
      </div>

      <form className="card" onSubmit={handleSubmit}>
        <h2>New announcement</h2>
        <label htmlFor="title">Title</label>
        <input
          id="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Write a short title"
          required
        />
        <label htmlFor="body">Message</label>
        <textarea
          id="body"
          value={body}
          onChange={(event) => setBody(event.target.value)}
          placeholder="Write your message for the school"
          required
        />
        <button type="submit">Add announcement</button>
      </form>

      {announcements.length === 0 ? (
        <p className="empty">No announcements yet.</p>
      ) : null}

      <ul className="list">
        {announcements.map((item, index) => (
          <li className="card" key={index}>
            {/* BUG-B2: the API sends 'heading' but the page reads 'title' */}
            <h2>{item.title}</h2>
            <p>{item.body}</p>
            <p className="date">{item.created_at}</p>
          </li>
        ))}
      </ul>
    </main>
  );
}
