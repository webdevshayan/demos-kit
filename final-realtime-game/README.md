# Onitama — Two Player Online Game

Two players play Onitama together from two browsers.
Onitama is a thinking game like chess. It uses move cards.

## How to play
1. Open the website. Press "Create game".
2. Send the room code (the letters) to your friend.
3. Your friend presses "Join game" and types the code.
4. Pick a card. Move one piece. Catch the other master to win.

## Setup (one time)
You need a free Ably key. Ably is a realtime message service (it carries the moves between browsers).

1. Make a free account at ably.com.
2. Make a new app.
3. Copy the API key (a secret key). Keep it private.
4. Make a file named .env.local in the project folder.
5. Write this line in the file: ABLY_API_KEY=your-key-here

## Run on your computer
1. Open the project folder in the terminal (a text window for commands).
2. Run: npm install
3. Run: npm run dev
4. Open http://localhost:3000 in TWO browsers.
5. Create a game in one. Join with the same code in the other.

## Deploy (put your site on the internet)
1. Push this code to GitHub (a website to store code).
2. Open vercel.com. Sign in with GitHub.
3. Import this repository.
4. Open Settings. Open Environment Variables (server settings).
5. Add ABLY_API_KEY and paste your Ably key.
6. Click Deploy. Vercel gives you a link.
7. Open the link on two phones. Create and join the same room.

If the game does not connect, check the Ably key. Check the name ABLY_API_KEY.

(Yeh key secret rakho)
