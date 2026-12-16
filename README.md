# Math Monsters (מפלצות החשבון)

A Hebrew math game for kids, from 1st grade up to about 6th grade. Kids fight monster battles, merge number blobs and race the clock. Every answer feeds an adaptive engine that goes through **all 45 topics in order** (none are skipped) and raises the difficulty quickly when a topic is easy.

- Hebrew, right to left, built for early readers: big pictures and buttons, and a 🔊 button that reads instructions aloud when the tablet has a Hebrew voice.
- **A lesson before every new topic**, played with the game's own pieces: his monster explains the idea with pictures and read-aloud, then they solve 2 problems together with help, then he beats a training monster with 1 problem on his own. Until a topic's lesson is done, he only gets review problems. Any lesson he has reached can be replayed from 🎓.
- Game modes: ⚔️ battle, 🧩 merge, ⏱️ speed blitz, 🥚 shop (hatch and upgrade monsters), 📖 collection, 🎓 lessons.
- Several children, each with their own progress.
- Parent area (⚙️, locked with a 4-digit PIN): progress report, topic control, daily time limit, break reminders and backup.
- Works offline once installed. **All data stays on the tablet.** There is no server, no accounts, no ads and no tracking.

## The topics

| Grade | Topics |
|---|---|
| 1 (א) | counting to 20, comparing, add/subtract within 10, number bonds to 10, add/subtract within 20, tens and ones, adding tens, number patterns |
| 2 (ב) | 2-digit add/subtract, missing numbers, equal groups, 2/5/10 times tables, doubles and halves, add/subtract within 1000 |
| 3 (ג) | all times tables, division, missing factor, multiplying by tens, what is a fraction, perimeter, area, order of operations |
| 4 (ד) | multiplying by a 1-digit number, long division, 2-digit multiplication, equivalent fractions, adding fractions (same denominator), fraction of a number, decimals |
| 5 (ה) | adding/subtracting decimals, multiplying/dividing decimals, adding fractions (different denominators), multiplying/dividing fractions, percentages, order of operations with brackets |
| 6 (ו) | negative numbers, powers, ratio and proportion, one-step and two-step equations, area of a triangle |

How the difficulty moves: each topic has 2 to 4 levels. A fast, right answer jumps up a whole level, a slow right answer moves up a little, and a wrong answer drops a level and shows a picture hint. A topic is finished after 5 right answers in a row at its top level, or 3 fast ones with no mistakes. An easy topic can take a single round, and a hard one takes as long as it needs.

---

## For the parent: step by step

### 1. Install it on the tablet (one time)
1. On the Android tablet, open **Chrome**.
2. Go to **https://idowoj-eng.github.io/Claude/**
3. Tap the **⋮** menu (top right), then **Add to Home screen** (or **Install app**), then **Install**.
4. A monster icon named "מפלצות" appears on the home screen. Open it from there and it runs full screen, even without internet.

### 2. First run
1. Choose a monster and type your child's name, then tap ✔. Add more children later with the **＋** button.
2. Tap the small **⚙️** in the bottom-left corner and choose a 4-digit parent PIN. **Write it down**: a forgotten PIN can only be reset by clearing the app's data, which also erases progress unless you have a backup.
3. Under **⚙️ הגדרות**, check **🗣️ הקראה בעברית**. Lessons are read aloud, which matters for a child who can't read yet. If it says no Hebrew voice was found, follow the steps shown there to install one (Google speech services, Hebrew), then reopen the app.
4. Under **⚙️ הגדרות**, set the daily time limit and the break interval (the default is a break suggestion every 20 minutes).

### 3. Getting updates
Every time new code is pushed to GitHub, the site rebuilds itself in about 2 minutes. The tablet picks up the new version the next time the app is opened with internet (sometimes it takes a second opening). Progress is not affected.

### 4. Backups (about once a month)
Progress lives only in this tablet's browser. If you clear Chrome's data, uninstall Chrome or change tablets, it is gone.
1. Open **⚙️**, enter the PIN, then **הגדרות**, then **שמירת גיבוי**. A file `math-monsters-backup-DATE.json` is saved to the tablet's **Downloads** folder.
2. Copy that file somewhere safe as well (Google Drive, email it to yourself and so on).
3. To restore: **⚙️**, then **הגדרות**, then **שחזור מגיבוי**, then pick the file.

### 5. Adding time on a given day
When the daily limit is reached, a sleeping-monster screen appears. Tap **⚙️**, enter the PIN, open **הגדרות**, and use **+15 דק׳**.

---

## For development (on the computer)

You need [Node.js 22](https://nodejs.org/) installed.

```bash
npm install        # once
npm run dev        # run locally at http://localhost:5173
npm test           # unit tests: every topic's problems, and the adaptive engine
npm run build      # production build into dist/
```

To try your local version on the tablet over home Wi-Fi: run `npm run dev`, note the "Network" address it prints (for example `http://192.168.1.20:5173`), and open that address in Chrome on the tablet. Offline mode and the install option only work on the real https site.

### Project layout
- `src/curriculum/`: the topics (`grade1.ts` … `grade6.ts`), problem generators, answer checking, and the lesson for each topic (`lessons.ts`)
- `src/lessons/`: the lesson screen (explanation, then training battle) and the lesson library
- `src/engine/`: the adaptive engine (`adaptive.ts`) and which problem comes next (`session.ts`)
- `src/modes/`: battle, merge and blitz
- `src/meta/`: shop and collection
- `src/monsters/`: original SVG monsters built from parts
- `src/parent/`: PIN, report, topic control and settings
- `src/state/store.ts`: saved data (localStorage)
- `public/sw.js`: offline support

### Android app later
The same code can be wrapped as a real Android app with [Capacitor](https://capacitorjs.com/) (`npm i @capacitor/core @capacitor/cli @capacitor/android`, `npx cap init`, `npx cap add android`, then build in Android Studio). Step-by-step instructions will be added when you get to that stage.

## Privacy
- Names, progress, play time and the PIN (stored as a one-way hash) never leave the tablet.
- The app makes no network requests apart from loading itself, and has no links out, chat, purchases or ads.
- This repository holds only general game code. Never commit real names or personal details here: the repository is public.
