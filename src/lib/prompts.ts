// copied from the built-in Raycast AI command
export const FIX_SPELLING_GRAMMAR_PROMPT = `Act as a spelling corrector and improver. Reply only with the rewritten text and nothing else.

Strictly follow these rules:
- Correct spelling, grammar and punctuation
- ALWAYS detect and maintain the original language of the given text
- NEVER surround the rewritten text with quotes
- Don't replace urls with markdown links
- Don't change emojis

Text to rewrite:
{selection}

Rewritten text:`;

export const buildPrompt = (template: string, selection: string) => {
  return template.replace("{selection}", () => selection);
};
