// A 'new_comment' push notification deep-links into a chat (via the existing
// link-based navigation), but there's no hook to also open the CommentsSheet
// once that chat screen has actually mounted. This tiny singleton bridges that
// gap: the notification handler stashes the target message here before
// navigating, and MessageIndex consumes it once it's ready to show the sheet.
let pending: {chatId: string; messageId: string} | null = null;

export function setPendingCommentDeepLink(chatId: unknown, messageId: unknown) {
  if (!chatId || !messageId) return;
  pending = {chatId: String(chatId), messageId: String(messageId)};
}

export function consumePendingCommentDeepLink(chatId: unknown): string | null {
  if (!pending || String(chatId) !== pending.chatId) return null;
  const messageId = pending.messageId;
  pending = null;
  return messageId;
}
