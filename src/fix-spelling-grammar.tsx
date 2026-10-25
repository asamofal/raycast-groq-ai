import { Action, ActionPanel, Detail, getSelectedText, Icon, Keyboard } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { escapeMarkdown, renderDiffMarkdown } from "./lib/diff";
import { streamCompletion } from "./lib/groq";
import { buildPrompt, FIX_SPELLING_GRAMMAR_PROMPT } from "./lib/prompts";

const Command = () => {
  const [selectedText, setSelectedText] = useState("");
  const [response, setResponse] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const correctedText = response.trim();

  const readSelectedText = async () => {
    if (selectedText) {
      return selectedText;
    }

    const text = await getSelectedText();
    setSelectedText(text);

    return text;
  };

  const fixSelectedText = async () => {
    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setResponse("");
    setErrorMessage("");
    setIsLoading(true);

    let text: string;
    try {
      text = await readSelectedText();
    } catch {
      setErrorMessage("Select some text in any app, then run the command again.");
      setIsLoading(false);
      return;
    }

    try {
      await streamCompletion({
        messages: [{ role: "user", content: buildPrompt(FIX_SPELLING_GRAMMAR_PROMPT, text) }],
        temperature: 0,
        signal: abortController.signal,
        onDelta: (delta) => setResponse((previous) => previous + delta),
      });
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }

    setIsLoading(false);
  };

  useEffect(() => {
    fixSelectedText();

    return () => abortControllerRef.current?.abort();
  }, []);

  let markdown = escapeMarkdown(response);
  if (errorMessage) {
    markdown = `⚠️ ${escapeMarkdown(errorMessage)}`;
  } else if (!isLoading) {
    markdown = renderDiffMarkdown(selectedText, correctedText);
  }

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle="Fix Spelling and Grammar"
      markdown={markdown}
      actions={
        !isLoading && (
          <ActionPanel>
            {correctedText && <Action.Paste content={correctedText} />}
            {correctedText && <Action.CopyToClipboard title="Copy Response" content={correctedText} />}
            <Action
              title="Retry"
              icon={Icon.Repeat}
              shortcut={Keyboard.Shortcut.Common.Refresh}
              onAction={fixSelectedText}
            />
          </ActionPanel>
        )
      }
    />
  );
};

export default Command;
