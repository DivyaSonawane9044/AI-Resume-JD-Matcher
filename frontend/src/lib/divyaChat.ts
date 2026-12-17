/** Lets any part of the app (sidebar card, dashboard hero) open the floating "Ask Divya" chat. */
export const OPEN_DIVYA_EVENT = "rjm:open-divya";

export function openDivyaChat() {
  window.dispatchEvent(new Event(OPEN_DIVYA_EVENT));
}
