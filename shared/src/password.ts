/** Password policy shared by client (form validation, strength meter) and server (enforcement). */
export const PASSWORD_MIN_LENGTH = 12;
/** bcrypt silently truncates at 72 bytes; cap input so users are never surprised. */
export const PASSWORD_MAX_LENGTH = 72;
