import { Clipboard, closeMainWindow, getFrontmostApplication, LaunchType, launchCommand, showHUD } from "@raycast/api";
import { runAppleScript } from "@raycast/utils";

export type SelectionContext = {
  text?: string;
};

const PHPSTORM_BUNDLE_ID = "com.jetbrains.PhpStorm";
const COPY_TIMEOUT_MS = 1000;
// every Claude Code selection waits this long; PhpStorm itself answers ⌘C in about 15 ms
const PHPSTORM_COPY_TIMEOUT_MS = 150;

// presses ⌘C with explicit flags (so the still-held hotkey modifier can't turn it into ⌃⌘C),
// waits for the clipboard to change, then restores every item that was on the clipboard before
const COPY_SELECTION_SCRIPT = `
ObjC.import("AppKit");
ObjC.import("CoreGraphics");

function run(argv) {
  const timeoutMs = Number(argv[0]);
  const pasteboard = $.NSPasteboard.generalPasteboard;
  const savedItems = [];
  const items = pasteboard.pasteboardItems;
  for (let i = 0; i < items.count; i++) {
    const item = items.objectAtIndex(i);
    const entries = [];
    for (let j = 0; j < item.types.count; j++) {
      const type = item.types.objectAtIndex(j);
      const data = item.dataForType(type);
      if (!data.isNil()) {
        entries.push([type, data]);
      }
    }
    savedItems.push(entries);
  }

  const changeCount = pasteboard.changeCount;
  for (const isKeyDown of [true, false]) {
    const event = $.CGEventCreateKeyboardEvent(null, 8, isKeyDown);
    $.CGEventSetFlags(event, $.kCGEventFlagMaskCommand);
    $.CGEventPost($.kCGHIDEventTap, event);
  }

  let text = "";
  const deadline = Date.now() + timeoutMs;
  while (!text && Date.now() < deadline) {
    $.NSThread.sleepForTimeInterval(0.005);
    if (pasteboard.changeCount !== changeCount) {
      text = ObjC.unwrap(pasteboard.stringForType($.NSPasteboardTypeString)) || "";
    }
  }

  if (pasteboard.changeCount !== changeCount) {
    pasteboard.clearContents;
    const restoredItems = savedItems.map((entries) => {
      const item = $.NSPasteboardItem.alloc.init;
      entries.forEach(([type, data]) => item.setDataForType(data, type));
      return item;
    });
    if (restoredItems.length > 0) {
      pasteboard.writeObjects($(restoredItems));
    }
  }

  return text;
}
`;

// Raycast's getSelectedText reads Chromium apps through accessibility first, which can return a stale selection
const copySelectedText = async () => {
  const { bundleId } = await getFrontmostApplication();
  const isPhpStorm = bundleId === PHPSTORM_BUNDLE_ID;
  const timeoutMs = isPhpStorm ? PHPSTORM_COPY_TIMEOUT_MS : COPY_TIMEOUT_MS;

  const text = await runAppleScript(COPY_SELECTION_SCRIPT, [String(timeoutMs)], { language: "JavaScript" });
  // Claude Code owns its selection in the terminal, so ⌘C copies nothing there. Its "Copy on select" option
  // has already put the selection on the clipboard.
  if (!text.trim() && isPhpStorm) {
    return (await Clipboard.readText()) ?? "";
  }

  return text;
};

export const launchWithSelection = async (commandName: string, typedText?: string) => {
  try {
    let text = typedText?.trim();
    if (!text) {
      // ⌘C has to reach the app with the selection, not the Raycast window
      await closeMainWindow();
      text = (await copySelectedText()).trim();
    }
    if (!text) {
      await showHUD("Select some text first");
      return;
    }

    const context: SelectionContext = { text };
    await launchCommand({ name: commandName, type: LaunchType.UserInitiated, context });
  } catch (error) {
    await showHUD(`Groq AI: ${error instanceof Error ? error.message : String(error)}`);
  }
};
