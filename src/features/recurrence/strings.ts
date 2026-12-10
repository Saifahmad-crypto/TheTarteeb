/** Recurring tasks feature — all user-facing strings in Hinglish. */

export const RECURRENCE = {
  repeat: 'Repeat',
  repeatNone: 'Koi repeat nahi',
  repeatDaily: 'Har roz',
  repeatWeekly: 'Haftawar',
  repeatWeekdays: 'Weekdays chuno',
  repeatMonthly: 'Mahina-war (date)',
  repeatEveryNDays: 'Har {n} din baad',
  repeatEveryNWeeks: 'Har {n} hafta baad',
  endDate: 'End date (optional)',
  endHint: 'Is date ke baad repeat band ho jayega.',
  editRepeat: 'Repeat edit karo',
  editScope: 'Kya edit karna hai?',
  onlyThis: 'Sirf yeh one',
  future: 'Yeh aur saara future',
  stopRepeating: 'Repeat band karo',
  stopConfirm: "Yeh series ka repeat band ho jayega. Pehle wala task one-off ban jayega.",
  deleteScope: 'Kya delete karna hai?',
  deleteFuture: 'Yeh aur saara future delete karo',
  missed: "{count} baar miss hua",
  missedOne: "1 baar miss hua",
  nextOccurrence: 'Agla occurrence: {date}',
  repeatIconLabel: 'Repeat task',
  created: 'Recurring task ban gaya.',
  updated: 'Recurring task update ho gaya.',
  deleted: 'Recurring task delete ho gaya.'
}

export type RecurrenceStrings = typeof RECURRENCE
