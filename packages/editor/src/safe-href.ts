export function safeHref(href: string) {
  try {
    return /^(?:https?:|mailto:|tel:)$/i.test(new URL(href, 'https://workspace.invalid').protocol);
  } catch {
    return false;
  }
}
