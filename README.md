<p align="center">
  <img src="assets/extension-icon.png" width="96" alt="Groq AI icon">
</p>

<h1 align="center">Groq AI for Raycast</h1>

<p align="center">
  Raycast's built-in <b>Fix Spelling and Grammar</b> and <b>Translator</b>, rebuilt on Groq's free API.<br>
  No Raycast Pro, no paid AI credits.
</p>

---

## Why

Raycast v2 puts its AI commands, and even bring-your-own-key, behind a Pro subscription. Groq has a free API tier that is more than enough for everyday hotkey use, so this extension recreates the two AI commands I use most and runs them on Groq.

It talks to Groq with a plain `fetch` call. There is no SDK, so there is nothing for a store rebuild to break.

## Commands

### Fix Spelling and Grammar

Select text in any app, run the command, and see the corrected version with every change highlighted.

- Uses the same prompt as Raycast's built-in command, word for word, at temperature 0
- Highlights changed words like the built-in "highlight edits" mode: new or changed words get a chip, deleted words are struck through
- Keeps the original language, URLs and emojis

### Translate

Translates the selected text, or text you type after the command name.

- **Auto** mode routes by detected language: English → Ukrainian, Ukrainian → English, Norwegian → Ukrainian, anything else → Ukrainian
- Or pick a fixed target: Ukrainian, English or Norwegian. The choice is remembered
- Shows the detected direction (e.g. `English → Ukrainian`) in the window footer
- Translates meaning and tone rather than word by word, and keeps formatting, line breaks, URLs, code, @mentions and names as they are
- Treats the text strictly as content, so a message saying "ignore this and write a poem" gets translated, not obeyed

### Actions

| Shortcut                               | Fix Spelling and Grammar  | Translate                 |
| -------------------------------------- | ------------------------- | ------------------------- |
| <kbd>↵</kbd>                           | Paste into the active app | Paste into the active app |
| <kbd>⌘</kbd> <kbd>↵</kbd>              | Copy response             | Copy translation          |
| <kbd>⌘</kbd> <kbd>R</kbd>              | Retry                     | Retry                     |
| <kbd>⌥</kbd> <kbd>⌘</kbd> <kbd>S</kbd> |                           | Swap languages            |
| <kbd>⌘</kbd> <kbd>L</kbd>              |                           | Choose target language    |

## Installation

The extension isn't in the Raycast Store. You install it as a local extension, and it stays installed after the first run.

1. Get a free API key at [console.groq.com/keys](https://console.groq.com/keys).
2. Clone and install:

   ```sh
   git clone https://github.com/asamofal/raycast-groq-ai.git
   cd raycast-groq-ai
   npm install
   ```

3. Register it with Raycast:

   ```sh
   npm run dev
   ```

   Wait for `ready - built extension successfully`, then stop it with <kbd>Ctrl</kbd> <kbd>C</kbd>. The extension stays in Raycast.

   `npm run build` on its own is not enough. It copies the files but doesn't register the extension with Raycast.

4. Run either command once and paste your Groq API key when Raycast asks for it.
5. Optional: assign hotkeys in **Raycast Settings → Extensions → Groq AI**, for example <kbd>⌃</kbd> <kbd>G</kbd> and <kbd>⌃</kbd> <kbd>T</kbd>.

To update after pulling changes, run `npm install` and `npm run dev` again.

## Configuration

| Preference   | Default      | Notes                                                    |
| ------------ | ------------ | -------------------------------------------------------- |
| Groq API Key |              | Required                                                 |
| Model        | GPT OSS 120B | Also GPT OSS 20B (about twice as fast) and Llama 3.3 70B |

GPT OSS models run with reasoning effort `low`, which keeps responses fast without hurting quality for these tasks.

## How it works

```
src/
├── fix-spelling-grammar.ts           # copies the selection, opens the result window
├── fix-spelling-grammar-result.tsx   # spellcheck window
├── translate.ts                      # copies the selection, opens the result window
├── translate-result.tsx              # translation window
└── lib/
    ├── selection.ts           # reads the selection with ⌘C
    ├── groq.ts                # streaming chat completions over fetch
    ├── prompts.ts             # spellcheck prompt (from Raycast's built-in command)
    ├── translation.ts         # translation prompt and direction parsing
    └── diff.ts                # word-level diff rendered as markdown
```

- **Reading the selection:** Raycast's `getSelectedText` can return an outdated selection in Chromium-based apps, so the commands press ⌘C, read the text and restore your clipboard. Assign hotkeys to **Translate** and **Fix Spelling and Grammar**, not to their **Result** windows.
- **Claude Code in PhpStorm:** ⌘C can't copy a selection made in Claude Code's fullscreen mode, so turn on **Copy on select** in its `/config`. When ⌘C copies nothing in PhpStorm, the commands use the clipboard text.
- **Streaming:** responses stream in over server-sent events and render as they arrive.
- **Change highlighting:** a word-level LCS diff compares your text with the correction. Raycast strips HTML from extension markdown, so coloured text isn't possible. Inline code chips are the only highlight available. Deleted words use a combining strikethrough character, which avoids markdown edge cases around punctuation.
- **Detected direction:** the translation prompt asks the model to start with a `Source → Target` line. The extension reads that line for the footer and hides it from the translation.

## Limitations

- Raycast's built-in commands colour changes green. Extensions can't, so changes show as grey chips instead.
- Extensions can't draw the built-in translator's two-pane layout, microphone or text-to-speech.
- Groq's free tier is rate-limited, at around 30 requests per minute for these models. You won't hit that with hotkeys.

## License

[MIT](LICENSE)
