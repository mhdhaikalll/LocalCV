import { isSafeHref, type Contact, type ContactKey } from "@/lib/model";

export interface ContactItem {
  key: ContactKey;
  text: string;
  href?: string;
}

/** "github.com/me" as a link. Only things that look like a web address become one. */
export function webHref(text: string): string | undefined {
  const url = text.trim();
  if (/^https?:\/\//i.test(url)) return isSafeHref(url) ? url : undefined;
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+(:\d+)?([/?#]\S*)?$/i.test(url) ? `https://${url}` : undefined;
}

function hrefFor(key: ContactKey, text: string): string | undefined {
  if (key === "location") return undefined;
  if (key === "email") return /^\S+@\S+\.\S+$/.test(text) ? `mailto:${text}` : undefined;
  if (key === "phone") {
    const digits = text.replace(/[^\d+]/g, "");
    return digits.length >= 7 ? `tel:${digits}` : undefined;
  }
  return webHref(text);
}

/** The filled-in details to print, in order, shown exactly as typed. */
export function contactItems(contact: Contact, order: readonly ContactKey[]): ContactItem[] {
  return order.flatMap((key) => {
    const text = contact[key].trim();
    if (!text) return [];
    const href = hrefFor(key, text);
    return [{ key, text, ...(href ? { href } : {}) }];
  });
}
