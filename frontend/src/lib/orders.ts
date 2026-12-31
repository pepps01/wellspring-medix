import type { OrderStatus } from "@/lib/types";

/** What customers see for each order status. */
export const orderStatusLabel: Record<OrderStatus, string> = {
  placed: "Order received",
  preparing: "Being prepared",
  ready: "Ready for pickup or dispatch",
  completed: "Completed",
  cancelled: "Cancelled",
};

export const fulfilmentLabel = { pickup: "Pickup", delivery: "Delivery" } as const;
