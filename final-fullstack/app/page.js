"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    try {
      const response = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email, password: password }),
      });
      const data = await response.json();
      if (data.ok) {
        // BUG-B5: redirect goes to a wrong page (typo)
        router.push("/dashbord");
      } else {
        setError("Wrong email or password");
      }
    } catch {
      setError("Wrong email or password");
    }
  }

  return (
    <main className="page">
      <div className="card login-card">
        <h1>Roshni Grammar Elementary School</h1>
        <h2>Announcement Board</h2>
        <p className="subtitle">Teacher login. Enter your email and password.</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="Write your email"
            required
          />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="Write your password"
            required
          />
          {error ? <p className="error">{error}</p> : null}
          <button type="submit">Log in</button>
        </form>
      </div>
    </main>
  );
}
