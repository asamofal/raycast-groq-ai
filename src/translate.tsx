import { Action, ActionPanel, Detail, getSelectedText, Icon, Keyboard, LaunchProps } from "@raycast/api";
import { useCachedState } from "@raycast/utils";
import { useEffect, useRef, useState } from "react";
import { escapeMarkdown } from "./lib/diff";
import { streamCompletion } from "./lib/groq";
import {
  AUTO_TARGET,
  buildTranslationSystemPrompt,
  Direction,
  findLanguage,
  LANGUAGES,
  parseTranslation,
} from "./lib/translation";

const Command = (props: LaunchProps<{ arguments: Arguments.Translate }>) => {
  const [target, setTarget] = useCachedState("target-language", AUTO_TARGET);
  const [sourceText, setSourceText] = useState("");
  const [translation, setTranslation] = useState("");
  const [direction, setDirection] = useState<Direction | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const abortControllerRef = useRef<AbortController | null>(null);

  const translatedText = translation.trim();
  const swapLanguage = direction ? findLanguage(direction.from) : undefined;

  const translate = async (text: string) => {
    abortControllerRef.current?.abort();
    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    setTranslation("");
    setDirection(null);
    setErrorMessage("");
    setIsLoading(true);

    let raw = "";
    try {
      await streamCompletion({
        messages: [
          { role: "system", content: buildTranslationSystemPrompt(target) },
          { role: "user", content: text },
        ],
        temperature: 0.2,
        signal: abortController.signal,
        onDelta: (delta) => {
          raw += delta;
          const parsed = parseTranslation(raw, false);
          setDirection(parsed.direction);
          setTranslation(parsed.translation);
        },
      });
    } catch (error) {
      if (abortController.signal.aborted) {
        return;
      }
      setErrorMessage(error instanceof Error ? error.message : String(error));
    }

    const parsed = parseTranslation(raw, true);
    setDirection(parsed.direction);
    setTranslation(parsed.translation);
    setIsLoading(false);
  };

  const swapLanguages = () => {
    if (!swapLanguage) {
      return;
    }

    setTarget(swapLanguage.value);
    setSourceText(translatedText);
  };

  useEffect(() => {
    const typedText = props.arguments.text?.trim();
    if (typedText) {
      setSourceText(typedText);
    } else {
      getSelectedText()
        .then((text) => setSourceText(text.trim()))
        .catch(() => {
          setErrorMessage("Select text in any app, or type it after the command name.");
          setIsLoading(false);
        });
    }

    return () => abortControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    if (sourceText) {
      translate(sourceText);
    }
  }, [sourceText, target]);

  let markdown = escapeMarkdown(translation);
  if (errorMessage) {
    markdown = `⚠️ ${escapeMarkdown(errorMessage)}`;
  }

  return (
    <Detail
      isLoading={isLoading}
      navigationTitle={direction ? `${direction.from} → ${direction.to}` : "Translate"}
      markdown={markdown}
      actions={
        !isLoading && (
          <ActionPanel>
            {translatedText && <Action.Paste content={translatedText} />}
            {translatedText && <Action.CopyToClipboard title="Copy Translation" content={translatedText} />}
            {swapLanguage && translatedText && (
              <Action
                title="Swap Languages"
                icon={Icon.Switch}
                shortcut={{ modifiers: ["cmd", "opt"], key: "s" }}
                onAction={swapLanguages}
              />
            )}
            {sourceText && (
              <ActionPanel.Submenu title="Translate To" icon={Icon.Globe} shortcut={{ modifiers: ["cmd"], key: "l" }}>
                {[{ value: AUTO_TARGET, title: "Auto" }, ...LANGUAGES].map((language) => (
                  <Action
                    key={language.value}
                    title={language.title}
                    icon={language.value === target ? Icon.Checkmark : Icon.Circle}
                    onAction={() => setTarget(language.value)}
                  />
                ))}
              </ActionPanel.Submenu>
            )}
            {sourceText && (
              <Action
                title="Retry"
                icon={Icon.Repeat}
                shortcut={Keyboard.Shortcut.Common.Refresh}
                onAction={() => translate(sourceText)}
              />
            )}
          </ActionPanel>
        )
      }
    />
  );
};

export default Command;
