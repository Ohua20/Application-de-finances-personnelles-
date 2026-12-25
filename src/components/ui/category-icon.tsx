import {
  Book, Car, Dumbbell, Gamepad2, Gift, GraduationCap, House, PawPrint, Plane,
  Receipt, ShoppingCart, Stethoscope, Tag, TrendingUp, User, Utensils, type LucideIcon,
} from "lucide-react";

// Les noms viennent de la base (anciens noms Ionicons) : on les associe à une icône web
const ICONS: Record<string, LucideIcon> = {
  "medkit-outline": Stethoscope,
  "school-outline": GraduationCap,
  "car-outline": Car,
  "restaurant-outline": Utensils,
  "home-outline": House,
  "receipt-outline": Receipt,
  "game-controller-outline": Gamepad2,
  "person-outline": User,
  "gift-outline": Gift,
  "paw-outline": PawPrint,
  "cart-outline": ShoppingCart,
  "fitness-outline": Dumbbell,
  "book-outline": Book,
  "airplane-outline": Plane,
  "trending-up-outline": TrendingUp,
  "pricetag-outline": Tag,
};

export function CategoryIcon({ name, size = 20, className }: { name: string; size?: number; className?: string }) {
  const Icon = ICONS[name] ?? Tag;
  return <Icon size={size} className={className} />;
}