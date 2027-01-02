/** Public address of the website. Set NEXT_PUBLIC_SITE_URL when a custom domain is added. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://frontend-bqk5.vercel.app").replace(/\/+$/, "");

export const SITE_NAME = "Wellspring-Medix Pharmacy";

export const SITE_DESCRIPTION =
  "Order medicines, vitamins and health devices online, upload a prescription, and get pharmacist advice in Surulere, Lagos. Pay on pickup or delivery, or pay by card.";

/** Store details, shared by the footer, the search data and the social preview. */
export const STORE = {
  streetAddress: "11b Brown Rd, Aguda",
  locality: "Surulere",
  region: "Lagos",
  postalCode: "101241",
  country: "NG",
  telephone: "+234 812 926 5836",
  opens: "08:00",
  closes: "21:00",
} as const;
