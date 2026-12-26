import browser from "webextension-polyfill";
import moment from "moment";
import log from "loglevel";
import Sessions from "./sessions.js";
import { getSettings, setSettings } from "src/settings/settings";
import exportSessions from "./export.js";
import getSessions from "./getSessions.js";
import { buildZip, writeBackupFile } from "./backupZip.js";
import { addEntry, getManifest } from "./backupManifest.js";
import { cleanFileName, cleanFolderPath, limitBytes } from "../common/fileName";

const logDir = "background/backup";

const DEFAULT_BACKUP_FOLDER = "Tab_Session_Garrison_Backup";
// Earlier defaults: upstream Tab Session Manager's, then this fork's first one.
const LEGACY_BACKUP_FOLDERS = ["TabSessionManager - Backup", "Tab Session Garrison - Backup"];

export const backupSessions = async () => {
  if (!getSettings("ifBackup")) return;

  // New backup engine (opt-in, additive). Legacy behavior below is retained
  // untouched until the Session/Incremental tiers replace it.
  if (getSettings("backupComplete")) await backupComplete();

  if (getSettings("individualBackup")) backupIndividualSessions();
  else backupAllSessions();
};

// Cheap signature of the session store (ids + edit times) used to skip a
// Complete snapshot when nothing changed since the previous one.
const getSessionsFingerprint = async () => {
  const sessions = await Sessions.getAll(["id", "lastEditedTime"]).catch(() => []);
  const text = sessions
    .map(s => `${s.id}:${s.lastEditedTime}`)
    .sort()
    .join("|");
  let hash = 5381;
  for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0;
  return `${sessions.length}:${hash >>> 0}`;
};

// "<device name>-" for complete-snapshot names when the user opted in
// (upstream TSM #1664); characters that can't go in a file name become "-".
const deviceFilePart = () => {
  const deviceName = (getSettings("deviceName") || "").trim();
  if (!getSettings("backupIncludeDeviceName") || !deviceName) return "";
  return `${limitBytes(cleanFileName(deviceName), 100)}-`;
};

// Complete tier: a full, timestamped snapshot of every session, written as a
// single .zip into <backupFolder>/complete/. Kept indefinitely — space is
// managed by compression, not deletion — so a snapshot is only written when
// the sessions changed since the last one.
const backupComplete = async () => {
  log.log(logDir, "backupComplete()");
  const fingerprint = await getSessionsFingerprint();
  const lastEntry = (await getManifest()).complete.slice(-1)[0];
  if (lastEntry?.fingerprint === fingerprint) {
    log.log(logDir, "backupComplete() unchanged, skipped");
    return;
  }

  const sessions = await getSessions().catch(() => {});
  if (!sessions || sessions.length === 0) return;

  const folder = backupBaseFolder();
  const stamp = moment().format("YYYY-MM-DD HH-mm-ss");
  const device = deviceFilePart();
  const jsonName = `TSG-complete-${device}${stamp}.json`;
  const zipBytes = buildZip({ [jsonName]: JSON.stringify(sessions, null, "  ") });
  const filename = `${folder}complete/TSG-complete-${device}${stamp}.zip`;

  const downloadId = await writeBackupFile(zipBytes, filename);
  if (downloadId) {
    await addEntry("complete", {
      downloadId,
      filename,
      time: Date.now(),
      sessionsCount: sessions.length,
      fingerprint
    });
  }
};

// Schedule the recurring backup alarm: a first run ~30s after startup, then
// every backupInterval minutes while the browser is open.
export const scheduleBackupAlarm = () => {
  const interval = Number(getSettings("backupInterval")) || 30;
  browser.alarms.create("backupSessions", { delayInMinutes: 0.5, periodInMinutes: interval });
};

// Re-arm the alarm when the interval (or the backup on/off switch) changes, so
// settings take effect without a browser restart.
export const handleBackupSettingsChange = changes => {
  const oldV = changes?.Settings?.oldValue;
  const newV = changes?.Settings?.newValue;
  if (!newV) return;
  if (oldV?.backupInterval !== newV.backupInterval || oldV?.ifBackup !== newV.ifBackup) {
    scheduleBackupAlarm();
  }
};

// Sanitized "<backupFolder>/" prefix for backup file paths. The download folder
// is the only writable location, so backupFolder is always a subpath of it.
const backupBaseFolder = () => {
  const raw = getSettings("backupFolder") || DEFAULT_BACKUP_FOLDER;
  const cleaned = cleanFolderPath(raw);
  return cleaned ? `${cleaned}/` : "";
};

// Individual backup: one file per session, written again when the session was edited.
//
// Every file is a download of its own, and thousands of them in one go make Firefox and the
// desktop stutter. So a run writes a small portion and an alarm starts the next one. What was
// written is remembered after each portion, so closing Firefox halfway only pauses the work.
//
// It is remembered per session, not as "everything up to this time": a session saved when a window
// or Firefox closes has the edit time of the live copy it was made from, which can be older than the
// last backup, and one that can't be written must not make the others be written again.
//
// All of it is kept apart from the settings: every page writes those as a whole, so a backup writing
// them too could undo what the user is changing at that moment.
export const NEXT_PORTION_ALARM = "backupNextPortion";
const PORTION_SIZE = 20;
const PORTION_PAUSE = 10 * 1000;
const RETRY_PAUSE = 30 * 60 * 1000;
const MAX_RETRY_PAUSE = 24 * 60 * 60 * 1000;

const STATE_KEY = "BackupState";
// folder: the backup folder the rest is about; with another one everything is written again
// written: { [id]: edit time of the version that has a file }
// failed: { [id]: { time, count, next } }, the version that could not be written and when to retry
const getState = async folder => {
  const state = (await browser.storage.local.get(STATE_KEY))[STATE_KEY];
  return state?.folder === folder ? state : { folder, written: {}, failed: {} };
};

const editedTime = session => Number(session.lastEditedTime) || Number(session.date) || 0;

let isBackingUp = false;
let resetCount = 0;
export const backupIndividualSessions = async () => {
  if (isBackingUp) return;
  if (!getSettings("ifBackup") || !getSettings("individualBackup")) return;
  isBackingUp = true;
  try {
    const isMoreToDo = await backupPortion();
    if (isMoreToDo) browser.alarms.create(NEXT_PORTION_ALARM, { when: Date.now() + PORTION_PAUSE });
  } catch (e) {
    log.error(logDir, "backupIndividualSessions()", e);
  } finally {
    isBackingUp = false;
  }
};

const backupPortion = async () => {
  const now = Date.now();
  const backupFolder = getSettings("backupFolder");
  const resetsBefore = resetCount;
  const state = await getState(backupFolder);

  const sessions = (await Sessions.getAll(["id", "date", "lastEditedTime", "tag"])).filter(
    session => !session.tag.includes("temp")
  );
  const ids = new Set(sessions.map(session => session.id));
  for (const id of Object.keys(state.written)) if (!ids.has(id)) delete state.written[id];
  for (const id of Object.keys(state.failed)) if (!ids.has(id)) delete state.failed[id];

  const isToDo = session => {
    const time = editedTime(session);
    if (state.written[session.id] === time) return false;
    const failure = state.failed[session.id];
    if (failure?.time !== time) return true;
    // a retry further away than the longest pause was planned while the clock was wrong
    return failure.next <= now || failure.next > now + MAX_RETRY_PAUSE;
  };
  // newest first
  const queue = sessions.filter(isToDo).sort((a, b) => editedTime(b) - editedTime(a));
  if (queue.length === 0) return false;
  const portion = queue.slice(0, PORTION_SIZE);
  log.log(logDir, "backupPortion()", portion.length, "of", queue.length);

  const results = await Promise.all(
    portion.map(session =>
      exportSessions(session.id, individualFolder(backupFolder, session), true).catch(e => {
        log.error(logDir, "backupPortion()", session.id, e);
        return false;
      })
    )
  );

  // Backup was switched off and on again in the meantime: start over.
  if (resetCount !== resetsBefore) return true;

  portion.forEach((session, index) => {
    const time = editedTime(session);
    const failure = state.failed[session.id];
    delete state.failed[session.id];
    if (results[index]) {
      state.written[session.id] = time;
      return;
    }
    const count = (failure?.time === time ? failure.count : 0) + 1;
    const pause = Math.min(RETRY_PAUSE * 2 ** (count - 1), MAX_RETRY_PAUSE);
    state.failed[session.id] = { time, count, next: Date.now() + pause };
  });
  await browser.storage.local.set({ [STATE_KEY]: state });
  return queue.length > portion.length || getSettings("backupFolder") !== backupFolder;
};

const individualFolder = (backupFolder, { tag }) => {
  let label = "displayUserLabel";
  if (tag.includes("regular")) label = "regularSaveSessionName";
  else if (tag.includes("winClose")) label = "winCloseSessionName";
  else if (tag.includes("browserExit")) label = "browserExitSessionName";
  return `${backupFolder}/${browser.i18n.getMessage(label)}`;
};

// Legacy "all sessions" mode writes an uncompressed dump of everything under a
// new timestamped name each run, so it must not follow the periodic alarm —
// limit it to once per browser session, as it behaved before 0.3.0.
const backupAllSessions = async () => {
  const { didBackupAllSessions } = await browser.storage.session.get("didBackupAllSessions");
  if (didBackupAllSessions) return;
  log.log(logDir, "backupAllSessions");
  const folder = getSettings("backupFolder");
  await exportSessions(null, folder, true);
  await browser.storage.session.set({ didBackupAllSessions: true });
};

// One-time move of an untouched legacy default to the current default. A
// folder the user chose themselves is left alone. Existing backup files stay
// where they are; new ones go to the new folder.
export const migrateBackupFolder = async () => {
  if (!LEGACY_BACKUP_FOLDERS.includes(getSettings("backupFolder"))) return;
  log.info(logDir, "migrateBackupFolder()", getSettings("backupFolder"));
  await setSettings("backupFolder", DEFAULT_BACKUP_FOLDER);
};

// Backup was switched on: write everything again.
export const resetBackupState = async changes => {
  const { oldValue, newValue } = changes?.Settings || {};
  if (oldValue?.ifBackup || !newValue?.ifBackup) return;
  resetCount++;
  await browser.storage.local.remove(STATE_KEY);
};
