// Fallback for using MaterialIcons on Android and web.

import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { SymbolWeight, SymbolViewProps } from "expo-symbols";
import { ComponentProps } from "react";
import { OpaqueColorValue, type StyleProp, type TextStyle } from "react-native";

type IconMapping = Record<SymbolViewProps["name"], ComponentProps<typeof MaterialIcons>["name"]>;
type IconSymbolName = keyof typeof MAPPING;

/**
 * SF Symbols to Material Icons mappings for SmartSpend Tracker
 */
const MAPPING = {
  // Tab bar icons
  "house.fill": "home",
  "message.fill": "chat",
  "chart.pie.fill": "pie-chart",
  "clock.fill": "history",
  "gearshape.fill": "settings",
  // Action icons
  "paperplane.fill": "send",
  "camera.fill": "camera-alt",
  "mic.fill": "mic",
  "plus.circle.fill": "add-circle",
  "trash.fill": "delete",
  "pencil": "edit",
  "xmark": "close",
  "checkmark": "check",
  "chevron.right": "chevron-right",
  "chevron.left": "chevron-left",
  "magnifyingglass": "search",
  "line.3.horizontal.decrease": "filter-list",
  "arrow.up.doc": "upload-file",
  "square.and.arrow.up": "share",
  // Category icons
  "cart.fill": "shopping-cart",
  "fork.knife": "restaurant",
  "car.fill": "directions-car",
  "film.fill": "movie",
  "house": "home",
  "heart.fill": "favorite",
  "airplane": "flight",
  "creditcard.fill": "credit-card",
  "dollarsign.circle.fill": "attach-money",
  "tag.fill": "local-offer",
  // Status icons
  "bell.fill": "notifications",
  "info.circle.fill": "info",
  "exclamationmark.triangle.fill": "warning",
  "checkmark.circle.fill": "check-circle",
  // Misc
  "person.fill": "person",
  "moon.fill": "dark-mode",
  "sun.max.fill": "light-mode",
  "doc.text.fill": "description",
  "photo.fill": "photo",
  "qrcode": "qr-code",
  "building.columns.fill": "account-balance",
  "arrow.triangle.2.circlepath": "sync",
  "link": "link",
  "lock.fill": "lock",
  "faceid": "face",
  "touchid": "fingerprint",
  "lightbulb.fill": "lightbulb",
  "arrow.up": "arrow-upward",
  "arrow.down": "arrow-downward",
  "chart.bar.fill": "bar-chart",
  "alarm.fill": "alarm",
  "target": "gps-fixed",
  "apps.iphone": "widgets",
  "doc.text.image.fill": "receipt-long",
  "flag.fill": "flag",
  "bell.badge.fill": "notifications-active",
  "repeat": "repeat",
} as IconMapping;

/**
 * An icon component that uses native SF Symbols on iOS, and Material Icons on Android and web.
 */
export function IconSymbol({
  name,
  size = 24,
  color,
  style,
}: {
  name: IconSymbolName;
  size?: number;
  color: string | OpaqueColorValue;
  style?: StyleProp<TextStyle>;
  weight?: SymbolWeight;
}) {
  return <MaterialIcons color={color} size={size} name={MAPPING[name]} style={style} />;
}
