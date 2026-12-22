import { Action, ActionPanel, Detail, Icon, Keyboard, LaunchProps } from "@raycast/api";
import { useEffect, useRef, useState } from "react";
import { escapeMarkdown, renderDiffMarkdown } from "./lib/diff";
import { streamCompletion } from "./lib/groq";
import { buildPrompt, FIX_SPELLING_GRAMMAR_PROMPT } from "./lib/prompts";
import { SelectionContext } from "./lib/selection";

const Command = (props: LaunchProps<{ launchContext?: SelectionContext }>) => {
  const [selectedText, setSelectedText] = useState("");
  const [response, setResponse] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const correctedText = response.trim();

  const fixText = async (text: string) => {
    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setResponse("");
    setErrorMessage("");
    setIsLoading(true);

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
    const text = props.launchContext?.text;
    if (text) {
      setSelectedText(text);
    } else {
      setErrorMessage("Select text in any app, then run the Fix Spelling and Grammar command.");
      setIsLoading(false);
    }

    return () => abortControllerRef.current?.abort();
  }, [props.launchContext?.text]);

  useEffect(() => {
    if (selectedText) {
      fixText(selectedText);
    }
  }, [selectedText]);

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
              onAction={() => fixText(selectedText)}
            />
          </ActionPanel>
        )
      }
    />
  );
};

export default Command;
