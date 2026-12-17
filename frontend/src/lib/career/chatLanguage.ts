/** Reply languages for Divya. Must match CHAT_LANGUAGES in backend/src/schemas/chat.schema.ts. */
export const CHAT_LANGUAGES = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "mr", label: "मराठी (Marathi)" },
  { value: "hinglish", label: "Hinglish" },
] as const;

export type ChatLanguage = (typeof CHAT_LANGUAGES)[number]["value"];

export const CHAT_LANG_KEY = "rjm-chat-lang";

const isChatLanguage = (v: unknown): v is ChatLanguage => CHAT_LANGUAGES.some((l) => l.value === v);

export function readChatLanguage(): ChatLanguage {
  try {
    const stored = localStorage.getItem(CHAT_LANG_KEY);
    return isChatLanguage(stored) ? stored : "en";
  } catch {
    return "en"; // storage blocked (private mode etc.)
  }
}

export function saveChatLanguage(lang: ChatLanguage) {
  try {
    localStorage.setItem(CHAT_LANG_KEY, lang);
  } catch {
    /* not persisted; still used for this session */
  }
}
