import type { AppLanguage } from '../types'

export interface WhatsNewEntry {
  version: string
  bullets: string[]
}

export const WHATS_NEW: Array<{ version: string; en: string[]; hinglish: string[] }> = [
  {
    version: '7.14.0',
    en: [
      'Firebase Auth (Email/Password + Google) & Firestore Cloud Sync / Restore.',
      'Dedicated Profile & Account Center (#/profile) with avatar, bio, stats, and data management.',
      'Unlimited daily tasks, 12-week Task Activity Heatmap, Liquid Glass bottom nav, and Dark Mode circle wipe.'
    ],
    hinglish: [
      'Firebase Auth (Email/Password + Google) aur Firestore Cloud Sync / Restore.',
      'Naya Profile & Account Center (#/profile) — avatar, bio, live stats aur data control ke saath.',
      'Unlimited daily tasks, 12-week Task Activity Heatmap, Liquid Glass bottom nav aur Dark Mode circle wipe.'
    ]
  },
  {
    version: '6.1.0',
    en: [
      'Backup & share: share a backup by file, compare the other device before importing.',
      'Bigger labels and clearer small text throughout the app.',
      'Backup page with drag-and-drop import on desktop.'
    ],
    hinglish: [
      'Backup & share: backup ko file ke saath share karo, import se pehle dusri device se compare karo.',
      'Poori app me bade label aur saaf chhoti text.',
      'Desktop par drag-and-drop import ke saath backup page.'
    ]
  },
  {
    version: '6.2.0',
    en: [
      'Syllabus tracker with bulk add, status and progress per subject.',
      'Exam countdown with chapters-per-day and a home card.',
      'Subtasks on tasks, deadlines and projects.'
    ],
    hinglish: [
      'Syllabus tracker — bulk add, status aur har subject ki progress.',
      'Exam countdown, chapters-per-day aur Home card.',
      'Tasks, deadlines aur projects par subtasks.'
    ]
  },
  {
    version: '6.3.0',
    en: [
      'Auto-suggest Today’s 3 with a reason for each pick.',
      'Evening review: recap, brain dump, tomorrow’s plan and one line.',
      'Today rolls over automatically into tomorrow’s plan.'
    ],
    hinglish: [
      'Har pick ki wajah ke saath Today’s 3 auto-suggest.',
      'Evening review: recap, brain dump, kal ka plan aur ek line.',
      'Aaj ka din khud kal ke plan me rollover hota hai.'
    ]
  },
  {
    version: '6.4.0',
    en: [
      'Voice typing for the brain dump (Chrome on Android/desktop).',
      'Consistency heatmap: focus, tasks, habits and namaz.',
      'Share a weekly card as a PNG from Hafta.'
    ],
    hinglish: [
      'Brain dump ke liye voice typing (Chrome Android/desktop).',
      'Consistency heatmap: focus, tasks, habits aur namaz.',
      'Hafta se weekly card ko PNG me share karo.'
    ]
  },
  {
    version: '7.0.0',
    en: [
      'Refresh corner: generated ambient sounds and a metronome.',
      'Calm break ideas during Pomodoro breaks.',
      'Park a thought during a focus session.'
    ],
    hinglish: [
      'Refresh corner: generated ambient sounds aur metronome.',
      'Pomodoro break par shaant break ideas.',
      'Focus session me ek soch park karo.'
    ]
  },
  {
    version: '7.1.0',
    en: [
      'Smart quick add: "physics lab fri 5pm" becomes a deadline.',
      'Swipe rows to complete or add to Today, with Undo.',
      'Ctrl+K command palette and keyboard shortcuts.',
      'A calm "What’s new" note after updates.'
    ],
    hinglish: [
      'Smart quick add: "physics lab fri 5pm" deadline ban jata hai.',
      'Row swipe karo complete ya Today ke liye, Undo ke saath.',
      'Ctrl+K command palette aur keyboard shortcuts.',
      'Update ke baad shaant "What’s new" note.'
    ]
  },
  {
    version: '7.2.0',
    en: [
      'Today timeline: classes, prayer times and tasks on one day.',
      'Month calendar on the Deadlines screen.',
      'Schedule, move and resize blocks with drag or keyboard.'
    ],
    hinglish: [
      'Today timeline: classes, namaz ke waqt aur tasks ek din par.',
      'Deadlines screen par month calendar.',
      'Drag ya keyboard se blocks schedule, move aur resize karo.'
    ]
  },
  {
    version: '7.3.0',
    en: [
      'Habit upgrade: weekly targets, skip days, pauses and streaks.',
      'Insights: your focus patterns, described plainly.',
      'Money tracker: kharcha-aamdani, month view and repeat entries.'
    ],
    hinglish: [
      'Habit upgrade: hafte ka target, skip din, pause aur streaks.',
      'Insights: aapke focus patterns, seedhi baat me.',
      'Paisaa tracker: kharcha-aamdani, month view aur repeat entries.'
    ]
  },
  {
    version: '7.4.0',
    en: [
      'Ramadan mode: sehri and iftar times, gentle daily check-ins and a Quran plan.',
      'Last ten nights with calm nightly ticks, and a warm Eid summary.',
      'Download Ramadan times as a calendar file with alarms.'
    ],
    hinglish: [
      'Ramadan mode: sehri aur iftari ke waqt, shaant daily check-ins aur Quran plan.',
      'Aakhiri dus raatein shaant nightly ticks ke saath, aur Eid ka khulaasa.',
      'Ramadan ke waqt calendar file me alarms ke saath download karo.'
    ]
  },
  {
    version: '7.5.0',
    en: [
      'A living desk: ticks appear as you finish Today’s 3, and a lantern in Ramadan.',
      'Gentle celebrations for small wins — never for worship, always calm.',
      'Calmer empty states, smoother motion, and a design guide in the repo.'
    ],
    hinglish: [
      'Zinda desk: Today’s 3 poore karne par whiteboard par tick, Ramadan me lantern.',
      'Chhoti jeeton ke liye shaant celebrations — namaz/roze ke liye kabhi nahi.',
      'Saaf empty states, smooth motion, aur repo me design guide.'
    ]
  },
  {
    version: '7.6.0',
    en: [
      'Bigger tap targets, stronger text contrast, and screen-reader names on every switch.',
      'Later and Done stay fast even with thousands of tasks; lists open in pages.',
      'Calm notices when you go offline or open Tarteeb in another tab.',
      'Backups import safely in one step — nothing half-replaced.'
    ],
    hinglish: [
      'Bade tap targets, gehra text contrast, aur har switch ke screen-reader naam.',
      'Later aur Done hazaaron tasks ke saath bhi tez; lists page/page mein khulti hain.',
      'Offline jane ya dusri tab mein Tarteeb kholne par shaant notice, koi ghabrahat nahi.',
      'Backup import ek hi safe step mein hota hai — aadha badla kuch nahi milta.'
    ]
  },
  {
    version: '7.7.0',
    en: [
      'Settings regrouped into clear sections with search, deep links and per-section reset.',
      'A daily focus goal with its own history — Home chip, Focus ring and a calm celebration when reached.',
      'Optional app-icon badge for overdue and due-today tasks (never counts worship or money).',
      'Optional PIN app lock with a one-time recovery code. Device-only, never in backups.'
    ],
    hinglish: [
      'Settings ab saaf sections mein hain — search, direct links aur har section ka apna reset.',
      'Roz ka focus goal apni history ke saath — Home chip, Focus ring, aur goal poora hone par shaant celebration.',
      'Optional app-icon badge overdue aur aaj ke tasks ke liye (ibadat ya paisa kabhi nahi ginta).',
      'Optional PIN app lock, one-time recovery code ke saath. Sirf is device par, backups mein nahi.'
    ]
  },
  {
    version: '7.8.0',
    en: [
      'Notes are here: plain-text notes that save as you type, pinnable and attachable to projects, subjects, chapters or tasks.',
      'Make a note straight from a brain-dump item, find notes in search, and know backups contain them too.',
      'Weekly review: a calm five-minute look back, clean-up and plan, with goals that show on Hafta.',
      'Choose your review day and time in settings; prayer lines stay off unless you turn them on.'
    ],
    hinglish: [
      'Notes aa gaye: saade notes jo type karte hi save hote hain, pin bhi kar sakte ho aur project, subject, chapter ya task se jod sakte ho.',
      'Brain-dump item se seedha note banao, notes search mein dhoondo, aur jaano backups mein notes bhi hote hain.',
      'Hafta review: paanch minute ka shaant jaiza, saaf-safai aur plan, goals Hafta par dikhte hain.',
      'Settings mein review ka din aur waqt chuno; namaz ki line tabhi aayegi jab tum on karo.'
    ]
  },
  {
    version: '7.9.0',
    en: [
      'Guitar tracker is here: your course, module by module, with grades, lessons, songs and practice items.',
      'Mark "I am here", tap a status to move it on, and log practice with minutes, BPM or your own metric.',
      'Start a Guitar Pomodoro from Focus and the minutes roll up to the lesson, module and course.',
      'Your course titles and links stay on this device and are included in backups, said plainly on the Backup screen.'
    ],
    hinglish: [
      'Guitar tracker aa gaya: tumhara course, module dar module, grades, lessons, gaane aur practice items ke saath.',
      '"I am here" mark karo, status tap karke aage badhao, aur minutes, BPM ya apna metric log karo.',
      'Focus se Guitar Pomodoro shuru karo — minutes lesson, module aur course mein jud jayenge.',
      'Course ke titles aur links isi device par rehte hain aur backups mein shaamil hote hain — Backup screen par saaf likha hai.'
    ]
  },
  {
    version: '7.10.0',
    en: [
      'Try the app with sample data first: a full demo with projects, tasks, habits, subjects, notes, money, guitar and prayer marks — generated fresh for today.',
      'Demo mode uses a completely separate database, so your own data is never opened, read or changed. Downloading a sample .ics stays labelled as a sample.',
      'Find it on the welcome cards, in About, or in the command palette — or open the app with ?demo=1. Closing the tab ends the demo.'
    ],
    hinglish: [
      'Pehle sample data ke saath app try karo: projects, tasks, habits, subjects, notes, paisa, guitar aur namaz marks ke saath poora demo — aaj ke liye taaza banaya gaya.',
      'Demo mode bilkul alag database use karta hai, isliye tumhara apna data kabhi khulta, padha ya badla nahi jata. Sample .ics download par "sample" label rehta hai.',
      'Welcome cards, About, ya command palette mein milega — ya app ko ?demo=1 ke saath kholo. Tab band karte hi demo khatam.'
    ]
  },
  {
    version: '7.11.0',
    en: [
      'Optional modules: switch Academics, Namaz, Ramadan, Money, Guitar, Notes, Accounts, Insights or Reviews on or off in Settings. Switching off only hides a part — its data stays safe and comes back untouched.',
      'New here? The welcome cards now ask what you will use Tarteeb for (Minimal by default). Already using the app? Everything stays on, with a one-time Tidy card on Home.',
      'Ramadan needs Namaz, so switching Namaz off also hides Ramadan — the app always explains this before confirming. Deep links to a hidden module open a calm screen with a Turn on button.'
    ],
    hinglish: [
      'Optional modules: Academics, Namaz, Ramadan, Money, Guitar, Notes, Accounts, Insights ya Reviews ko Settings mein on ya off karo. Off karne se sirf hissa chhupta hai — data safe rehta hai aur wapas waisa hi aata hai.',
      'Naye ho? Welcome cards ab poochte hain ki Tarteeb kis kaam ke liye use karoge (default Minimal). Pehle se use kar rahe ho to sab kuch on rahega, Home par ek baar ka Tidy card milega.',
      'Ramadan ko Namaz chahiye, isliye Namaz off karne se Ramadan bhi chhup jata hai — app confirm karne se pehle hamesha batata hai. Chhupe module ke purane links par shant screen khulti hai, Turn on button ke saath.'
    ]
  },
  {
    version: '7.12.0',
    en: [
      'A calmer Home: brain dump first, a smaller desk, a Now strip (next class, next prayer, goal), then your base cards in your own order.',
      'New bottom bar: Home, Plan (Later, Projects, Learn, Deadlines, Timeline), Focus (Timer, Sounds, Breaks, Metronome), Review (Week, Done, Insights, Consistency, Weekly review) and Apps with tiles for every module you use.',
      'Customize Home in Settings (Home and desk) or from the Home button: reorder or hide base cards, reset any time. Old links and shortcuts still work.'
    ],
    hinglish: [
      'Shant Home: pehle brain dump, chhota desk, Now strip (agli class, agli namaz, lakshya), phir tumhare base cards tumhare order mein.',
      'Naya bottom bar: Home, Plan (Later, Projects, Learn, Deadlines, Timeline), Focus (Timer, Sounds, Breaks, Metronome), Review (Week, Done, Insights, Consistency, Weekly review) aur Apps — har module ke liye tile.',
      'Home ko Settings (Home and desk) ya Home button se customize karo: base cards ka order badlo ya chhupao, kabhi bhi reset karo. Purane links aur shortcuts ab bhi kaam karte hain.'
    ]
  },
  {
    version: '7.13.0',
    en: [
      'Make it yours: five accent colours and a bigger-text setting in Settings, applied instantly without a flash.',
      'Vault: keep photos, PDFs, files and links safely on this device (in Apps), searchable and organised — no account, no uploads.',
      'More ways in: voice input in Quick Add, a Quick add app shortcut, timetable CSV import, password-encrypted backups, a daily auto-backup folder, and a Year-in-review card on Insights.'
    ],
    hinglish: [
      'Apna rang chuno: Settings mein paanch accent rang aur bada text — turant lagta hai, flash ke bina.',
      'Vault: photos, PDF, files aur links isi device par safe rakho (Apps mein) — search karo, account nahi, upload nahi.',
      'Aur raaste ander: Quick Add mein bol kar likhna, app shortcut, timetable CSV import, password wala encrypted backup, roz auto-backup folder, aur Insights mein saal ka review card.'
    ]
  }
]

/** The entry for an exact version, or null. */
export function whatsNewFor(version: string): WhatsNewEntry | null {
  const found = WHATS_NEW.find((entry) => entry.version === version)
  if (!found) return null
  return { version, bullets: [...found.en] }
}

export function whatsNewBullets(version: string, language: AppLanguage): string[] {
  const found = WHATS_NEW.find((entry) => entry.version === version)
  if (!found) return []
  return language === 'hinglish' ? found.hinglish : found.en
}

/** Whether the sheet should show: not a fresh install, and version differs. */
export function shouldShowWhatsNew(
  lastSeenVersion: string | null,
  currentVersion: string,
  freshInstall: boolean
): boolean {
  if (freshInstall) return false
  // No recorded seen-version means fresh install (or never acknowledged):
  // the sheet is for upgraders, who carry their previous version.
  if (lastSeenVersion === null) return false
  if (!currentVersion) return false
  if (lastSeenVersion === currentVersion) return false
  return WHATS_NEW.some((entry) => entry.version === currentVersion)
}
