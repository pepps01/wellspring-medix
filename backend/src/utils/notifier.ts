import type { FastifyBaseLogger } from "fastify";
import type { Contact } from "../interfaces/contact.interface.js";
import type { Notifier } from "../interfaces/notifier.interface.js";

/**
 * Stand-in notifier until an SMS/email provider is wired in: prints sign-in codes
 * to the server log. With OTP_DELIVERY=none (the production default) it refuses,
 * so codes never reach real logs by accident.
 */
export class ConsoleNotifier implements Notifier {
  constructor(
    private readonly log: FastifyBaseLogger,
    private readonly delivery: "log" | "none",
  ) {}

  async sendOtp(to: Contact, code: string) {
    if (this.delivery !== "log") {
      throw new Error("No SMS/email provider configured — set up a real Notifier before going live.");
    }
    this.log.warn({ to: to.value }, `[dev] sign-in code for ${to.value}: ${code}`);
  }
}
