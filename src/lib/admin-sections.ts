export const adminSections = {
  dashboard: "Dashboard",
  orders: "Orders",
  tables: "Tables",
  menu: "Menu",
  inventory: "Inventory",
  reports: "Reports",
  insights: "AI Insights",
  feedback: "Feedback",
} as const;

export function getAdminSection(segment: string) {
  if (!Object.hasOwn(adminSections, segment)) return undefined;
  return adminSections[segment as keyof typeof adminSections];
}
