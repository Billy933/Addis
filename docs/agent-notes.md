# Agent notes

- Mesob UI Button defaults to type="button". Form actions need explicit type="submit"; otherwise clicking the action never reaches onSubmit.

- A valid Groq source ID does not prove the answer text is supported. Live GPT-OSS 20B testing produced incorrect Amharic instructions despite the right citation; Amharic answers now require a verbatim passage from a cited excerpt or fall back to guide cards.
