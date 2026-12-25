import type { ComponentType, SVGProps } from "react";
import { GoalTarget as Target } from "@/components/ui/goal-target";
import {
  IoBulbOutline,
  IoTrendingUpOutline,
  IoWalletOutline,
} from "react-icons/io5";

export interface Feature {
  label: string;
  /** Angle sur le cercle : 0 = haut, 90 = droite, 180 = bas, 270 = gauche */
  angle: number;
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
}

export const FEATURES: Feature[] = [
  { label: "Budget", angle: 0, Icon: IoWalletOutline },
  { label: "Progression", angle: 90, Icon: IoTrendingUpOutline },
  { label: "Conseils", angle: 180, Icon: IoBulbOutline },
  { label: "Objectifs", angle: 270, Icon: Target },
];
