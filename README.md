# Daily Health Tracker

A lightweight, fully local health tracking application designed for Android deployment. It helps users track daily hygiene tasks, vitamins/OTC medications, and prescriptions with image attachments. All data is stored locally on the device using browser-based storage, making it completely self-contained without requiring a backend server.

## Features
- 📅 **Daily History**: Navigate through past dates to view/edit previous checklists via the sidebar calendar.
- 🚿 **Hygiene Checklist**: Custom tasks with per-task repeat periods (daily, every other day, weekly, bi-weekly, custom days). Recurring items show a progress bar and countdown to the next due time.
- 🔔 **Today alert**: optional Android notifications in the shade, one per task subgroup (five Bedroom time slots plus Hygiene, Chores, Auto, Medications, and Prescriptions). The alerts update as tasks are completed, drop completed items, and include a remaining-time countdown for recurring hygiene tasks.
- 🤖 **Auto habit cooldowns**: completing an auto habit starts a 3-day cooldown; the task is hidden from today's alert, shows a countdown in the Auto tab, and returns when the cooldown ends.
- 💊 **Vitamins & OTC**: Track multivitamins and over-the-counter medications. Attach reference images for elderly users or personal identification.
- 🕒 **Prescriptions**: Schedule medications at preset times (9 AM - 9 PM) or add custom time slots. Includes image attachment support.
- 📱 **Android Ready**: Built with React & Vite, optimized for packaging via Capacitor into a native Android app.
- 💾 **Local Persistence**: All data persists locally in the device's storage. No server required.

## Today alert

The bell in the header opens the in-app today list: grouped by Bedroom time slot, Hygiene, Chores, Auto, Medications, and Prescriptions, with progress bars and remaining-time text for recurring hygiene tasks. On Android, enabling the alert also posts one ongoing notification per subgroup in the shade.

- Notifications refresh when you add, complete, or delete a task, when the app returns to the foreground, and every five minutes so countdowns stay current.
- Completed tasks disappear from the list and from the shade notifications.
- If the app is force-stopped, the last snapshot remains until Android clears it or you reopen the app; reopening resyncs immediately.

## Tech Stack
- **Frontend**: React 19, Vite, Tailwind CSS
- **Icons**: Lucide React
- **Mobile Packaging**: Capacitor (for Android WebView)
- **Storage**: IndexedDB via idb-keyval, with Base64 image serialization

## Getting Started
See [installation.md](./installation.md) for detailed setup and deployment instructions.

## License
MIT
