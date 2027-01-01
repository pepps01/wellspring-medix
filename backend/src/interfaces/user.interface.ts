import type { Role } from "../models/user.model.js";

export interface PublicUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  role: Role;
  referralCode: string;
  marketingOptIn: boolean;
}
