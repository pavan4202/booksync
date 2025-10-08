# Sync Audio PWA

Sync Audio PWA is a simple, modern, and serverless Progressive Web App (PWA) that allows two users to listen to audio files (music or audiobooks) in perfect sync, no matter where they are. The application uses a direct peer-to-peer connection (WebRTC) to ensure privacy and real-time synchronization without the need for a centralized server or user accounts.

## Features

-   **Serverless P2P Connection:** No server, no accounts, no tracking. Your data is your own.
-   **Dual-Mode Player:** A tailored user interface for both **Music** and **Audiobooks**.
    -   **Music Mode:** A clean, modern music player interface.
    -   **Audiobook Mode:** Includes controls for playback speed and quick skipping (-15s, +30s).
-   **Synchronized Controls:** Play, pause, seek, skip, and playback speed changes are all perfectly synchronized between both users.
-   **Local File Playback:** Play any audio file from your own device that your browser supports (MP3, WAV, AAC, etc.).
-   **Metadata Display:** Automatically reads and displays embedded metadata from your audio files, including title, artist, and cover art.
-   **Progressive Web App (PWA):** Installable on your mobile device or desktop directly from the browser for an app-like experience.

## Tech Stack

-   **Vue.js (v3):** For the reactive frontend framework, loaded from a CDN.
-   **SimplePeer.js:** A library to simplify WebRTC peer-to-peer connections.
-   **jsmediatags:** A library to read embedded media tags from files in the browser.
-   **HTML5, CSS3, JavaScript:** The core web technologies.
-   **QUnit:** For unit testing.

## How to Use

To run the application, you just need a modern web browser. You can open the `index.html` file locally.

### How to Sync Play with a Friend

The connection process involves sharing a couple of codes between you and your friend. Here’s how it works:

**User 1: Create the Session**

1.  Open the app and click the **Sync** icon (<span class="material-symbols-outlined">sync</span>).
2.  In the modal, click **"Create a New Session"**.
3.  A session code will be generated. Click the **"Copy"** button and send this code to your friend.
4.  Leave the modal open. It will now wait for your friend's answer code.

**User 2: Join the Session**

1.  Open the app and click the **Sync** icon.
2.  In the modal, click **"Join a Session"**.
3.  Paste the code from User 1 into the text box and click **"Generate Answer"**.
4.  A new code will be generated for you. Click **"Copy"** and send this code back to User 1.

**User 1: Finalize the Connection**

1.  Once you receive the answer code from User 2, paste it into the text box in your modal (which is waiting for it).
2.  Click **"Connect"**.

You should now be connected! The modal will close, and the status indicator will turn green. Now, either user can select an audio file and control the playback for both people. Enjoy!