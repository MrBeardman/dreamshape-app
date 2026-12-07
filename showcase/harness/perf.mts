import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const root = new URL('../../src/lib/', import.meta.url).href
const xp = await import(root + 'xp.ts')
const hb = await import(root + 'habits.ts')
const ach = await import(root + 'achievements.ts')
const fx = JSON.parse(readFileSync(process.argv[2], 'utf8')).data
const H = fx.habits, C = fx.habitCompletions, W = fx.workouts, R = fx.runLogs
const today = hb.todayISO()
const t = (n: string, f: () => unknown) => { const a = performance.now(); for (let i = 0; i < 3; i++) f(); console.log(n, ((performance.now() - a) / 3).toFixed(1), 'ms') }
console.log(Object.keys(fx))
let tx: any
t('getTotalXp', () => (tx = xp.getTotalXp(H, C, W, R, today, undefined)))
t('getXpInRange week', () => xp.getXpInRange(H, C, W, R, '2026-11-30', today, today, undefined))
t('getHabitStreak', () => hb.getHabitStreak(H, C))
t('getAchievements', () => ach.getAchievements(H, tx.habitXp, tx.workoutXp, tx.runXp))
t('dayRatio x84', () => { for (let i = 0; i < 84; i++) hb.getDayCompletionRatio(H, C, today) })
t('habitXpHistory', () => xp.getHabitXpHistory(H, C, today, undefined))
