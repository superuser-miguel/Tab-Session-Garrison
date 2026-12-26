import browser from "webextension-polyfill";
import log from "loglevel";
import {
  setAutoSave,
  ensureAutoSaveAlarm,
  handleTabUpdated,
  handleTabRemoved,
  autoSaveWhenWindowClose,
  autoSaveWhenExitBrowser,
  setUpdateTempTimer,
  openLastSession,
  autoSaveWhenOpenInCurrentWindow,
  autoSaveRegular
} from "./autoSave";
import Sessions from "./sessions";
import { replacePage } from "./replace";
import importSessions from "./import";
import {
  backupSessions,
  backupIndividualSessions,
  NEXT_PORTION_ALARM,
  resetLastBackupTime,
  scheduleBackupAlarm,
  handleBackupSettingsChange
} from "./backup";
import {
  loadCurrentSession,
  saveCurrentSession,
  saveSession,
  removeSession,
  deleteAllSessions,
  updateSession,
  renameSession,
  setSessionStartTime,
  sendMessage
} from "./save";
import getSessions from "./getSessions";
import { openSession } from "./open";
import { addTag, removeTag, applyDeviceName } from "./tag";
import { initSettings, handleSettingsChange, getSettings } from "src/settings/settings";
import exportSessions, { handleDownloadsChanged } from "./export";
import onInstalledListener from "./onInstalledListener";
import onUpdateAvailableListener from "./onUpdateAvailableListener";
import { onCommandListener } from "./keyboardShortcuts";
import { openStartupSessions } from "./startup";
import { updateLogLevel, overWriteLogLevel } from "../common/log";
import { getsearchInfo } from "./search";
import { recordChange, recordChanges, undo, redo, updateUndoStatus } from "./undo";
import { compressAllSessions } from "./compressAllSessions";
import { restoreSaveFailureBadge } from "./saveHealth";
import { startTracking, endTrackingByWindowDelete, updateTrackingStatus } from "./track";

const logDir = "background/background";

let IsInit = false;
export const init = async () => {
  if (IsInit) return;
  await initSettings();
  overWriteLogLevel();
  updateLogLevel();
  log.info(logDir, "init()");
  try {
    await Sessions.init();
  } catch (e) {
    // Leave IsInit false: the popup's getInitState check then shows the
    // IndexedDB error page instead of an empty list.
    return;
  }
  await ensureAutoSaveAlarm();
  restoreSaveFailureBadge();
  IsInit = true;
};

const onStartupListener = async () => {
  await init();
  log.info(logDir, "onStartupListener()");
  await setSessionStartTime();
  await autoSaveWhenExitBrowser();
  const startupBehavior = getSettings("startupBehavior");
  if (startupBehavior === "previousSession") openLastSession();
  else if (startupBehavior === "startupSession") openStartupSessions();
  setAutoSave();
  scheduleBackupAlarm();
};

const onMessageListener = async (request, sender, sendResponse) => {
  await init();
  log.info(logDir, "onMessageListener()", request);
  switch (request.message) {
    case "save": {
      const afterSession = await saveSession(request.session);
      recordChange(null, afterSession);
      return afterSession;
    }
    case "saveCurrentSession":
      const name = request.name;
      const property = request.property;
      const afterSession = await saveCurrentSession(name, ["manual"], property);
      recordChange(null, afterSession);
      return afterSession;
    case "open":
      if (request.property === "openInCurrentWindow") await autoSaveWhenOpenInCurrentWindow();
      openSession(request.session, request.property);
      break;
    case "remove":
      const beforeSession = await getSessions(request.id);
      await removeSession(request.id, request.isSendResponce);
      recordChange(beforeSession, null);
      break;
    case "removeMany": {
      // Delete several sessions in one round-trip. Read each record (needed for
      // undo), delete it with the per-item popup message suppressed, then record
      // the whole batch in a SINGLE undo-history write and notify the popup once.
      // The old code re-serialized the favicon-heavy history and re-rendered the
      // popup once per session — O(n^2) data churn and N re-renders.
      const befores = [];
      for (const id of request.ids) {
        befores.push(await getSessions(id));
        await removeSession(id, false);
      }
      await recordChanges(befores.map(before => ({ before, after: null })));
      sendMessage("deleteManySessions", { ids: request.ids });
      break;
    }
    case "rename": {
      const beforeSession = await getSessions(request.id);
      const afterSession = await renameSession(request.id, request.name);
      recordChange(beforeSession, afterSession);
      break;
    }
    case "update": {
      const beforeSession = await getSessions(request.session.id);
      await updateSession(request.session, request.isSendResponce);
      recordChange(beforeSession, request.session);
      break;
    }
    case "import":
      importSessions(request.importSessions);
      break;
    case "exportSessions":
      exportSessions(request.id);
      break;
    case "deleteAllSessions":
      deleteAllSessions();
      break;
    case "getSessions":
      const sessions = await getSessions(request.id, request.needKeys);
      return sessions;
    case "addTag": {
      const beforeSession = await getSessions(request.id);
      const afterSession = await addTag(request.id, request.tag);
      recordChange(beforeSession, afterSession);
      break;
    }
    case "removeTag": {
      const beforeSession = await getSessions(request.id);
      const afterSession = await removeTag(request.id, request.tag);
      recordChange(beforeSession, afterSession);
      break;
    }
    case "getInitState":
      return IsInit;
    case "getCurrentSession":
      const currentSession = await loadCurrentSession("", [], request.property).catch(() => {});
      return currentSession;
    case "applyDeviceName":
      return await applyDeviceName();
    case "getsearchInfo":
      return await getsearchInfo();
    case "requestAllSessions": {
      const sendResponse = (sessions, isEnd) =>
        browser.runtime
          .sendMessage({
            message: "responseAllSessions",
            sessions: sessions,
            isEnd: isEnd,
            port: request.port
          })
          .catch(() => {});
      return Sessions.getAllWithStream(sendResponse, request.needKeys, request.count);
    }
    case "undo":
      return undo();
    case "undoMany":
      // Restore a batch in one click. Sequential awaits keep history consistent.
      for (let i = 0; i < request.count; i++) await undo();
      break;
    case "redo":
      return redo();
    case "updateUndoStatus":
      return updateUndoStatus();
    case "compressAllSessions": {
      const sendResponse = status =>
        browser.runtime
          .sendMessage({
            message: "updateCompressStatus",
            status: status,
            port: request.port
          })
          .catch(() => {});
      return compressAllSessions(sendResponse);
    }
    case "updateTrackingStatus":
      return updateTrackingStatus();
    case "startTracking":
      return startTracking(request.sessionId, request.originalWindowId, request.openedWindowId);
    case "endTrackingByWindowDelete":
      return endTrackingByWindowDelete(request.sessionId, request.originalWindowId);
  }
};

// A lazy-loading placeholder loads its page when its tab is activated. Use the
// window the event is about: tabs.onActivated passes { windowId }, and
// windows.onFocusChanged passes the id. Before, it always used the current
// window, so activating a tab in an unfocused window did nothing.
const handleReplace = async info => {
  await init();
  const windowId = typeof info === "number" ? info : info?.windowId;
  if (windowId === browser.windows.WINDOW_ID_NONE) return;
  replacePage(windowId ?? browser.windows.WINDOW_ID_CURRENT);
};


const onChangeStorageListener = async (changes, areaName) => {
  await init();
  handleSettingsChange(changes, areaName);
  setAutoSave(changes, areaName);
  updateLogLevel();
  resetLastBackupTime(changes);
  handleBackupSettingsChange(changes);
};

const onAlarmListener = async alarmInfo => {
  await init();
  log.info(logDir, "onAlarmListener()", alarmInfo);
  switch (alarmInfo.name) {
    case "autoSaveRegular":
      return autoSaveRegular();
    case "backupSessions":
      return backupSessions();
    case NEXT_PORTION_ALARM:
      return backupIndividualSessions();
  }
};

browser.runtime.onStartup.addListener(onStartupListener);
browser.runtime.onInstalled.addListener(onInstalledListener);
browser.runtime.onUpdateAvailable.addListener(onUpdateAvailableListener);
browser.runtime.onMessage.addListener(onMessageListener);
browser.commands.onCommand.addListener(onCommandListener);
browser.tabs.onActivated.addListener(handleReplace);
browser.windows.onFocusChanged.addListener(handleReplace);
browser.tabs.onUpdated.addListener(handleTabUpdated);
browser.tabs.onRemoved.addListener(handleTabRemoved);
browser.tabs.onCreated.addListener(setUpdateTempTimer);
browser.tabs.onMoved.addListener(setUpdateTempTimer);
browser.windows.onCreated.addListener(setUpdateTempTimer);
browser.windows.onRemoved.addListener(autoSaveWhenWindowClose);
browser.downloads.onChanged.addListener(handleDownloadsChanged);
browser.storage.local.onChanged.addListener(onChangeStorageListener);
browser.alarms.onAlarm.addListener(onAlarmListener);
