/** A normalised sign-in identifier: E.164 phone or lower-cased email. */
export type Contact = { kind: "email"; value: string } | { kind: "phone"; value: string };
