import type { Contact, Profile } from "@/lib/model";

/**
 * Takes contact details out of text before it leaves the browser, and puts them
 * back into the answer. Each becomes a token such as [EMAIL_1], so the provider
 * can move it around without knowing what it is.
 *
 * Contact, photo and references are never part of a request in the first place.
 * This is for people who also typed those details into a point or a paragraph,
 * and for the recruiter's details in a job post.
 */
export interface Redactor {
  hide: (text: string) => string;
  restore: (text: string) => string;
}

type Kind = "EMAIL" | "LINK" | "PHONE" | "ID" | "NAME" | "PLACE";

export const TOKEN = /\[(?:EMAIL|LINK|PHONE|ID|NAME|PLACE)_\d+\]/g;

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Any run of spaces, including the kinds that come with pasted text. */
const spaced = (text: string) => text.trim().split(/\s+/).map(escape).join("\\s+");
const word = (pattern: string) => `(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`;

const EMAIL = "[\\p{L}\\p{N}._%+-]+@[\\p{L}\\p{N}-]+(?:\\.[\\p{L}\\p{N}-]+)+";
const URL =
  "(?:https?://|www\\.)[^\\s<>\"')\\]]+|(?<![\\p{L}\\p{N}@.])(?:[a-z0-9-]+\\.)+(?:com|org|net|io|dev|app|me|my|sg|co|edu|gov|info|page|site|tech|xyz|link)/[^\\s<>\"')\\]]*";
/** International numbers, and local ones as written in Malaysia and Singapore. */
const PHONE =
  "\\+\\(?\\d[\\d\\s().-]{6,16}\\d|(?<![\\p{L}\\p{N}.,/-])\\(?0\\d{1,2}\\)?[\\s-]?\\d{3,4}[\\s-]?\\d{3,4}(?![\\p{L}\\p{N}%]|[.,]\\d)";
const IC_NUMBER = "(?<!\\d)\\d{6}-\\d{2}-\\d{4}(?!\\d)";

/** Parts of a name that say nothing about who it is, or are everyday words. */
const COMMON = new Set(
  `bin binti a/l a/p s/o d/o mr mrs ms mdm dr encik puan cik dato datuk datin van von der de la
  an as at be by do go he in is it me my no of on or so to up us we
  january february march april may june july august september october november december`.split(/\s+/),
);

/** The whole name in any case, and each part of it written as a name. */
function namePatterns(name: string): string[] {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return [];
  const single = parts
    .map((part) => part.replace(/^[^\p{L}]+|[^\p{L}/]+$/gu, ""))
    .filter((part) => part.length > 1 && !COMMON.has(part.toLowerCase()))
    .map((part) => {
      const capital = part.charAt(0).toUpperCase() + part.slice(1).toLowerCase();
      return word([part, capital, part.toUpperCase()].map(escape).join("|"));
    });
  // The rest of the pattern is case sensitive, so spell out both cases here.
  const anyCase = spaced(name).replace(/\\.|\p{L}/gu, (char) =>
    char.length > 1 ? char : `[${char.toLowerCase()}${char.toUpperCase()}]`,
  );
  return [word(anyCase), ...single];
}

/** The number however it is spaced, with or without the country code. */
function phonePatterns(phone: string): string[] {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 6) return [];
  const local = digits.replace(/^(?:60|65)(?=\d{7,})/, "").replace(/^0/, "");
  const loose = (value: string) => [...value].join("[\\s().-]*");
  return [`(?<!\\d)\\+?\\(?(?:${loose(digits)}|(?:6[05][\\s().-]*)?0?[\\s().-]*${loose(local)})(?!\\d)`];
}

function linkPatterns(url: string): string[] {
  const bare = url.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/+$/, "");
  if (!bare) return [];
  // Someone's handle is as good as the address: "aina-dev" for github.com/aina-dev.
  const handle = bare.includes("/") ? bare.split("/").pop()! : "";
  return [
    `(?:https?://)?(?:www\\.)?${escape(bare)}(?:/[^\\s<>"')\\]]*)?`,
    ...(handle.length > 3 ? [`@?${word(escape(handle))}`] : []),
  ];
}

function placePatterns(location: string): string[] {
  const parts = location.split(/[,\n]/).map((part) => part.trim());
  return [location, ...parts].filter((part) => part.trim().length > 3).map((part) => word(spaced(part)));
}

export function createRedactor(profile: Profile): Redactor {
  const { name, email, phone, location, website, linkedin, github }: Contact = profile.contact;
  const people = profile.sections.flatMap((section) => (section.kind === "references" ? section.items : []));
  const exactly = (values: string[]) => values.filter((value) => value.trim()).map(spaced);

  const patterns: [Kind, string[]][] = [
    ["EMAIL", [EMAIL, ...exactly([email, ...people.map((person) => person.email)])]],
    ["LINK", [...[website, linkedin, github].flatMap(linkPatterns), URL]],
    ["ID", [IC_NUMBER]],
    ["PHONE", [...[phone, ...people.map((person) => person.phone)].flatMap(phonePatterns), PHONE]],
    ["NAME", [name, ...people.map((person) => person.name)].flatMap(namePatterns)],
    ["PLACE", placePatterns(location)],
  ];
  const used = patterns.filter(([, list]) => list.length > 0);
  // One pass over the text, so a token is never searched for more details.
  const all = new RegExp(used.map(([, list]) => `(${list.join("|")})`).join("|"), "gu");

  const tokens = new Map<string, string>();
  const originals = new Map<string, string>();
  const counts = new Map<Kind, number>();

  return {
    hide: (text) =>
      text.replace(all, (match, ...groups: unknown[]) => {
        const known = tokens.get(match);
        if (known) return known;
        const [kind] = used[groups.findIndex((group) => group !== undefined)];
        const number = (counts.get(kind) ?? 0) + 1;
        counts.set(kind, number);
        const token = `[${kind}_${number}]`;
        tokens.set(match, token);
        originals.set(token, match);
        return token;
      }),
    restore: (text) => text.replace(TOKEN, (token) => originals.get(token) ?? token),
  };
}
