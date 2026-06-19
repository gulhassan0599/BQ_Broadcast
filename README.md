# BigQuery Release Notes Tracker & Twitter Composer

A premium developer dashboard web application built with **Python Flask** and vanilla **HTML5**, **CSS3**, and **JavaScript**. It pulls the live Google Cloud BigQuery release notes XML feed, parses daily log items into discrete searchable updates, and provides a custom composer to preview, style, and share updates directly to Twitter/X.

---

## Key Features

*   **Granular Update Splitting**: Splits daily Google Cloud logs by parsing `<h3>` tags, showing individual updates (Features, Issues, Announcements) so they can be search-filtered or tweeted separately.
*   **Dashboards & Stats**: Visual metrics panel on the left tracking total loaded updates, features, issues, and announcements.
*   **Real-Time Local Search & Filter**: Instantly search keywords or toggle category badges to filter release cards without hitting the server.
*   **Thread-Safe In-Memory Cache**: Caches feed responses for 10 minutes to bypass Google server rate limiting, with a manual force refresh capability.
*   **Card-Level Clipboard Copy**: Added a fast **Copy** button on each card to copy the release text description immediately to your clipboard with visual checkmark indicators.
*   **Export current view to CSV**: Downloads a formatted CSV file of the **currently filtered and sorted updates** in the feed using browser-safe Blobs.
*   **Light / Dark Theme Switching**: Toggle slider checkbox switch in the header that swaps the color scheme dynamically by overriding root CSS variables, with persistence saved in browser `localStorage`.
*   **Advanced Tweet Intent Composer Modal**:
    *   Draft composer overlay supporting 3 template styles: *Professional*, *Excited/Buzz*, and *Short/Compact*.
    *   Dynamic overwrite confirmation guard alerts users if they risk losing custom edits when switching styles.
    *   Character counter that accurately budget-tracks any URL link as exactly 23 characters (matching Twitter's `t.co` shortened format).
    *   Success copy-to-clipboard actions inside the modal drawer.
*   **Responsive Scrolling**: Collapsing description heights ("Read More" toggles) for long release updates and a floating "Back to Top" navigation button.

---

## Technology Stack

*   **Backend**: Python 3.10+, Flask, Requests.
*   **Frontend**: Plain Vanilla HTML5, Vanilla CSS3 (CSS custom properties variables, transitions, animations), Vanilla JavaScript (ES6+, local storage, Blobs, clipboard API).
*   **Typography**: Outfit (headings) and Plus Jakarta Sans (body) via Google Fonts.

---

## File Structure

```text
├── app.py                  # Flask backend server & XML feed parsing
├── requirements.txt        # Python dependency requirements
├── templates/
│   └── index.html          # Web page dashboard structure, switcher, and modals
├── static/
│   ├── css/
│   │   └── style.css       # Premium dark/light themes and shimmer animations
│   └── js/
│       └── app.js          # Theme selector, CSV exporter, search, copy & compose logic
├── .gitignore              # Ignored folder settings for version control
├── walkthrough.md          # Technical summary of changes and local checks
└── README.md               # Project documentation
```

---

## Setup & Running Guide

### 1. Prerequisite
Ensure Python 3.10+ is installed on your system.

### 2. Install Dependencies
Open your terminal in the project workspace directory and run:
```bash
pip install -r requirements.txt
```

### 3. Start the Web Server
Launch the Flask development server:
```bash
python app.py
```
By default, the server runs locally on: **[http://127.0.0.1:5000/](http://127.0.0.1:5000/)**

### 4. Open in Browser
Visit `http://127.0.0.1:5000/` to explore the complete set of interactive feed features, toggle the light/dark slider, export search queries, or draft tweet compositions.
