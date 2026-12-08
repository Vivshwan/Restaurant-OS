import type { getMenu } from "@/services/menu.service";
import { modifierLimits } from "@/validations/order";

export type CustomerMenuData = Awaited<ReturnType<typeof getMenu>>;
export type CustomerMenuItem = CustomerMenuData[number]["items"][number];

export function hasMenuChoices(item: CustomerMenuItem) {
  return item.variants.length > 0 || item.modifierGroups.length > 0;
}

export function evaluateMenuChoices(item: CustomerMenuItem, variantId: string | undefined, optionIds: string[]) {
  const variant = item.variants.find(({ id }) => id === variantId);
  const remaining = new Set(optionIds);
  const options = [];
  const issues: string[] = [];
  let paise = Math.round((variant?.price ?? item.fromPrice) * 100);
  if (!item.isAvailable) issues.push(`${item.name} is unavailable.`);
  if (item.variants.length && !variantId) issues.push("Choose a size.");
  if (variantId && !variant?.isAvailable) issues.push("Choose an available size.");
  if (remaining.size !== optionIds.length) issues.push("Choose each option only once.");
  for (const group of item.modifierGroups) {
    const selected = group.options.filter(({ id }) => remaining.delete(id));
    const { minimum, maximum } = modifierLimits(group);
    if (selected.some(({ isAvailable }) => !isAvailable)) issues.push(`Change unavailable choices in ${group.name}.`);
    if (selected.length < minimum) issues.push(`Choose at least ${minimum} in ${group.name}.`);
    if (selected.length > maximum) issues.push(`Choose up to ${maximum} in ${group.name}.`);
    for (const option of selected) {
      options.push({ id: option.id, name: option.name });
      paise += Math.round(option.priceDelta * 100);
    }
  }
  if (remaining.size) issues.push("Some saved choices have changed. Review this item.");
  if (paise < 0 || paise > 999999999999) issues.push("This combination is outside the supported price range.");
  return { issues, variant, options, paise };
}
