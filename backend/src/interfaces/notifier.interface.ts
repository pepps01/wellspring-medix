import type { Contact } from "./contact.interface.js";

/** Outbound messaging (module A2): SMS gateway, email provider, push. */
export interface Notifier {
  sendOtp(to: Contact, code: string): Promise<void>;
}
