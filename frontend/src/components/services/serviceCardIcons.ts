import {
  CalendarClock,
  Compass,
  Hammer,
  PackageCheck,
  Paintbrush,
  Recycle,
  Ruler,
  Sofa,
  Sparkles,
  Truck,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import type { ServiceCardIconKey } from "../../../../shared/serviceCardConfig";

export const SERVICE_CARD_ICONS: Record<ServiceCardIconKey, { label: string; Icon: LucideIcon }> = {
  ruler: { label: "Ruler / Measure", Icon: Ruler },
  compass: { label: "Compass / Layout", Icon: Compass },
  sofa: { label: "Sofa / Upholstery", Icon: Sofa },
  hammer: { label: "Craft / Build", Icon: Hammer },
  "package-check": { label: "Assembly / Box", Icon: PackageCheck },
  truck: { label: "Moving Truck", Icon: Truck },
  wrench: { label: "Repair Wrench", Icon: Wrench },
  sparkles: { label: "Clean / Polish", Icon: Sparkles },
  paintbrush: { label: "Restoration Brush", Icon: Paintbrush },
  recycle: { label: "Removal / Recycle", Icon: Recycle },
  "calendar-clock": { label: "Delivery Schedule", Icon: CalendarClock },
};
