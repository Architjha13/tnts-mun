import "server-only";
import { emailOrigin } from "./redirects";
export const siteURL = new URL(emailOrigin);
export const dates = process.env.SUMMIT_DATES?.trim();
export const venue = process.env.SUMMIT_VENUE?.trim();
