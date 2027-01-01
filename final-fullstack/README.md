# Roshni Announcement Board — Setup Guide

This guide shows how to run the website.
Read every step. Do one step at a time.

1. Make a free Turso account (a database on the internet) at turso.tech.
2. Make a database. Copy the database URL (the web address of the database).
3. Make a token (a secret key for the database). Copy the token.
4. Make a file named .env.local in the project folder. Write TURSO_DB_URL=your-url and TURSO_AUTH_TOKEN=your-token. (Agar phans jayen, toh teacher se madad lein.)
5. Run npm install (npm is a tool that downloads the code packages).
6. Run npm run seed (this makes the tables and the teacher user).
7. Run npm run dev (this starts the website on your computer). If it fails, that is bug B3.
8. Open http://localhost:3000. localhost means your own computer. Log in with teacher@roshni.school and Roshni@2026.
9. Now deploy (put your site on the internet). Push the code to GitHub (a website that stores code).
10. Open vercel.com and sign in with GitHub. Vercel is a company that hosts (runs) websites.
11. Import the repository (your project folder on GitHub). Add the env vars (settings) TURSO_DB_URL and TURSO_AUTH_TOKEN. You will find the settings page on Vercel.
12. Click Deploy. Vercel gives you a link. Open the link to see your website.
