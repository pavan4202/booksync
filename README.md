# Sync Audio PWA

Sync Audio PWA is a simple, modern, and serverless Progressive Web App (PWA) that allows two users to listen to audio files (music or audiobooks) in perfect sync, no matter where they are. The application uses a direct peer-to-peer connection (WebRTC) to ensure privacy and real-time synchronization without the need for a centralized server or user accounts.

## Features

-   **Simplified P2P Connection:** A lightweight WebSocket signaling server makes connecting with a friend easier than ever. No more copying and pasting multiple codes.
-   **Dual-Mode Player:** A tailored user interface for both **Music** and **Audiobooks**.
    -   **Music Mode:** A clean, modern music player interface.
    -   **Audiobook Mode:** Includes controls for playback speed and quick skipping (-15s, +30s).
-   **Synchronized Controls:** Play, pause, seek, skip, and playback speed changes are all perfectly synchronized between both users.
-   **Local File Playback:** Play any audio file from your own device that your browser supports (MP3, WAV, AAC, etc.).
-   **Metadata Display:** Automatically reads and displays embedded metadata from your audio files, including title, artist, and cover art.
-   **Progressive Web App (PWA):** Installable on your mobile device or desktop directly from the browser for an app-like experience.

## Tech Stack

-   **Frontend:**
    -   **Vue.js (v3):** For the reactive frontend framework.
    -   **SimplePeer.js:** A library to simplify WebRTC peer-to-peer connections.
    -   **jsmediatags:** For reading embedded media tags.
-   **Backend (Signaling):**
    -   **Node.js:** The runtime environment for the signaling server.
    -   **ws (WebSocket):** A lightweight WebSocket library for Node.js.
-   **Testing:**
    -   **QUnit:** For unit and integration testing.
    -   **Puppeteer:** For running tests in a headless browser.

## How to Use

To run the application, you need to have **Node.js** and **npm** installed.

1.  **Start the Signaling Server:**
    Open a terminal in the project's root directory and run the following commands:
    ```bash
    # Install dependencies
    npm install

    # Start the server
    npm start
    ```
    The server will be running on `ws://localhost:8080`.

2.  **Open the App:**
    Open the `index.html` file in your web browser. You can do this by double-clicking the file or by using a simple local server.

### How to Sync Play with a Friend

Connecting is now much simpler.

**User 1: Create a Room**

1.  Open the app and click the **Sync** icon (<span class="material-symbols-outlined">sync</span>).
2.  In the modal, click **"Create a New Room"**.
3.  A unique 5-character room code will be generated. Click the **"Copy"** button and send this code to your friend.
4.  The app will wait for your friend to join.

**User 2: Join the Room**

1.  Open the app and click the **Sync** icon.
2.  Paste the room code from User 1 into the input field under "Join a Session".
3.  Click **"Join Room"**.

That's it! The app will handle the connection automatically. Once connected, the modal will close, and the status indicator will turn green. Now, either user can select an audio file and control the playback for both people. Enjoy!