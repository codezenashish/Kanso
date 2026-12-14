export const announcementConfig: {
  intervalMs: number;
  changelog?: { href: string; label: string };
  items: { id: string; message: string }[];
} = {
  intervalMs: 4000,
  changelog: { href: "/docs/changelog", label: "Changelog" },
  items: [
    { id: "desktop-mobile", message: "Desktop & mobile. In sync." },
    { id: "local-network", message: "Local network sync. No cloud required." },
    { id: "android", message: "Kanso for Android is coming." },
  ],
};
