# Radar — Sheldon's Opportunity Intel

A proactive PWA that auto-scans for tech opportunities in Nairobi and globally, tailored to your profile.

## Setup (5 minutes)

### 1. Configure your repo name

Open `vite.config.js` and update the `BASE` constant to match your GitHub repo name:

```js
// If your repo is: github.com/yourusername/radar
const BASE = '/radar/'

// If deploying to a custom domain or root:
const BASE = '/'
```

### 2. Install and run locally

```bash
npm install
npm run dev
```

Open http://localhost:5173 — it'll auto-scan on load.

### 3. Deploy to GitHub Pages

**Option A — Automatic (recommended)**

Push to GitHub. The `.github/workflows/deploy.yml` handles everything:
```bash
git init
git add .
git commit -m "init radar"
git remote add origin https://github.com/yourusername/radar.git
git push -u origin main
```

Then in your GitHub repo: **Settings → Pages → Source → GitHub Actions**

Your app will be live at: `https://yourusername.github.io/radar/`

**Option B — Manual**

```bash
npm run build
# then upload the /dist folder to any static host
```

### 4. Install as PWA on your phone

Once deployed, open the URL in Chrome on your phone.
Tap the browser menu → **"Add to Home Screen"** → **Add**

It'll appear on your home screen like a native app, no App Store needed.

---

## Customising your profile

Open `src/App.jsx` and update the `PROFILE` object at the top:

```js
const PROFILE = {
  name: "Sheldon",
  location: "Nairobi, Kenya",
  university: "University of Nairobi",
  course: "BSc Microprocessor Technology & Instrumentation",
  community: "Gearbox Academy",
  skills: ["Embedded Systems", "C / ARM Cortex-M", ...],
};
```

The AI uses this to filter every result specifically for you.

## Adding/editing sweep channels

Update the `AUTO_SWEEPS` array in `src/App.jsx`:

```js
const AUTO_SWEEPS = [
  { id: "events", label: "Events", icon: "⬡", color: "#4ade80", query: "your search query here" },
  // add more...
];
```

---

## Roadmap

- [ ] Persist seen/saved opportunities (localStorage)
- [ ] Daily digest push notifications (requires backend)
- [ ] Aria integration — agent-driven opportunity reasoning
- [ ] Saved items / bookmark system
