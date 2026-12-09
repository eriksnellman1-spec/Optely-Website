import { ChartNoAxesCombined, FileText, PiggyBank, Plug, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Ekonomi", icon: ChartNoAxesCombined },
  { href: "/fakturor", label: "Fakturor", icon: FileText },
  { href: "/investeringar", label: "Investeringar", icon: PiggyBank },
  { href: "/integrationer", label: "Integrationer", icon: Plug },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
