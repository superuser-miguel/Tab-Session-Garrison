import browser from "webextension-polyfill";
import moment from "moment";
import log from "loglevel";
import getSessions from "./getSessions";
import { getSettings } from "../settings/settings";
import { init } from "./background";
import { cleanFolderPath, fitFileName } from "../common/fileName";

const logDir = "background/export";

// How long a backup waits for one of its files to be written.
const WRITE_TIMEOUT = 20 * 1000;

// Resolves false if the session is missing or any file was refused. For a backup,
// true means that every file has been written; otherwise that the downloads started
// (the user may still be looking at the save dialog).
export default async function exportSessions(id = null, folderName = "", isBackup = false) {
  log.log(logDir, "exportSessions()", id, folderName, isBackup);
  let sessions = await getSessions(id);
  if (sessions == undefined) return false;
  if (!Array.isArray(sessions)) sessions = [sessions];

  // セッションが多すぎるとメッセージサイズの制限やパフォーマンス上の問題を引き起こすので、セッションを分割する
  const sessionsStringSize = JSON.stringify(sessions).length;
  const MAX_FILE_SIZE = 32 * 1024 * 1024;
  const chunkSize = Math.ceil(sessionsStringSize / MAX_FILE_SIZE);
  const chunkSessions = [];
  for (let i = 0; i < chunkSize; i++) {
    chunkSessions.push(
      sessions.slice((i * sessions.length) / chunkSize, ((i + 1) * sessions.length) / chunkSize)
    );
  }

  let isAllDone = true;
  for (const [index, chunkSession] of chunkSessions.entries()) {
    const downloadUrl = await createObjectURL(chunkSession);
    const replacedFolderName = replaceFolderName(folderName);
    const suffix = `${index > 0 ? "_" + index : ""}.json`;
    const fileName = generateFileName(chunkSession, isBackup, suffix);

    const downloadId = await browser.downloads
      .download({
        url: downloadUrl,
        filename: `${replacedFolderName}${fileName}${suffix}`,
        conflictAction: isBackup ? "overwrite" : "uniquify",
        saveAs: !isBackup
      })
      .catch(e => {
        log.warn(logDir, "exportSessions()", e);
        revokeObjectURL(downloadUrl);
      });

    if (!downloadId) {
      isAllDone = false;
      continue;
    }
    const written = recordDownload(downloadId, downloadUrl, isBackup);
    if (isBackup && !(await written)) isAllDone = false;
  }
  return isAllDone;
}

// The name an individual session is saved under, given the text to use as its title.
const composeFileName = (session, isBackup) => title => {
  const tagsText = session.tag.map(tag => `#${tag}`).join(" ");
  const dateText = moment(session.date).format(getSettings("dateFormat"));
  return isBackup
    ? `${devicePrefix()}${dateText} - ${title} ${tagsText} - [${session.id}]`
    : `${title} ${tagsText} - ${dateText}`;
};

// Optional device name in front of backup files, so backups from several
// computers sharing one folder can be told apart (upstream TSM #1664).
const devicePrefix = () => {
  const deviceName = (getSettings("deviceName") || "").trim();
  return getSettings("backupIncludeDeviceName") && deviceName ? `${deviceName} - ` : "";
};

function generateFileName(sessions, isBackup, suffix) {
  if (sessions.length == 1) {
    const [session] = sessions;
    const fileName = fitFileName(composeFileName(session, isBackup), session.name || "", suffix);
    // Too long even without a title: hundreds of tags, or a very long device name or date format.
    return fileName ?? `${moment(session.date).format("YYYY-MM-DD HH-mm-ss")} - [${session.id}]`;
  }

  const sessionLabel = browser.i18n.getMessage("sessionLabel");
  const sessionsLabel = browser.i18n.getMessage("sessionsLabel");
  const sessionsCount = `${sessions.length} ${sessions.length === 1 ? sessionLabel : sessionsLabel}`;
  const label = `${sessionsCount} - ${moment().format(getSettings("dateFormat"))}`;
  return (
    fitFileName(title => `${title}${label}`, isBackup ? devicePrefix() : "", suffix) ??
    sessionsCount
  );
}

function replaceFolderName(folderName) {
  const spaces = /\s\s+/g; //連続したスペース
  const slashs = /\/\/+/g; //連続したスラッシュ
  const sandwich = /(\s\/|\/\s)+(\s|\/)?/g; //スラッシュとスペースが交互に出てくるパターン
  const beginningEnd = /^(\s|\/)+|(\s|\/)+$/g; //先頭と末尾のスペース,スラッシュ

  folderName = cleanFolderPath(folderName)
    .replace(spaces, " ")
    .replace(slashs, "\/")
    .replace(sandwich, "\/")
    .replace(beginningEnd, "");

  if (folderName !== "") folderName += "\/";
  return folderName;
}

// バックアップ開始からダウンロード完了までの間にServiceWorkerは停止しない想定
let downloadRecords = {};

export const handleDownloadsChanged = async status => {
  await init();
  settleDownload(status.id, status.state?.current, status.paused?.current);
};

// Resolves true once the file is written, false if that failed or took too long.
const recordDownload = (downloadId, downloadUrl, isBackup) =>
  new Promise(resolve => {
    downloadRecords[downloadId] = { downloadUrl, isBackup, resolve };
    setTimeout(() => resolve(false), WRITE_TIMEOUT);
    // A small file can be finished before it is recorded here; its event is then missed.
    browser.downloads
      .search({ id: downloadId })
      .then(([item]) => settleDownload(downloadId, item?.state, item?.paused))
      .catch(() => {});
  });

const settleDownload = (downloadId, state, isPaused) => {
  const record = downloadRecords[downloadId];
  if (!record) return;
  const isComplete = state === "complete";
  if (!isComplete && (state !== "interrupted" || isPaused)) return;

  if (!isComplete) log.error(logDir, "settleDownload()", "failed", downloadId);
  delete downloadRecords[downloadId];
  if (record.isBackup) browser.downloads.erase({ id: downloadId });
  revokeObjectURL(record.downloadUrl);
  record.resolve(isComplete);
};

const revokeObjectURL = downloadUrl => {
  if (URL?.revokeObjectURL) {
    URL.revokeObjectURL(downloadUrl);
  } else {
    browser.runtime.sendMessage({
      message: "offscreen_revokeObjectUrl",
      downloadUrl: downloadUrl
    });
  }
};

const createObjectURL = async sessions => {
  if (URL?.createObjectURL) {
    return URL.createObjectURL(
      new Blob([JSON.stringify(sessions, null, "  ")], {
        type: "application/json"
      })
    );
  } else {
    // ChromeのServiceWorkerではURL.createObjectURLが利用できないため、offscreen経由で生成する
    const existingContexts = await browser.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [browser.runtime.getURL("offscreen/index.html")]
    });
    if (existingContexts == 0) {
      await browser.offscreen.createDocument({
        url: "offscreen/index.html",
        reasons: ["BLOBS"],
        justification: "Use URL.createObjectURL"
      });
    }

    return await browser.runtime.sendMessage({
      message: "offscreen_createObjectUrl",
      sessions: sessions
    });
  }
};
