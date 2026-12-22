import { describe, expect, it } from "vitest";
import en from "./locales/en.json";
import id from "./locales/id.json";
import { PERMISSION_GROUPS } from "@/lib/permissions";

const flatten = (node: object, path = ""): [string, string][] =>
  Object.entries(node).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[path + key, value] as [string, string]]
      : flatten(value, `${path}${key}.`),
  );

const enTexts = new Map(flatten(en));
const idTexts = new Map(flatten(id));

// Indonesian has one plural form, English has two.
const base = (keys: Iterable<string>) =>
  [...new Set([...keys].map((key) => key.replace(/_(one|other)$/, "")))].sort();
const placeholders = (text = "") => [...new Set(text.match(/{{\w+}}/g))].sort();

// The same word in both languages.
const SAME = new Set([
  "nav.menu",
  "common.edit",
  "auth.email",
  "stations.status",
  "incidents.status",
  "role.ADMIN",
  "role.OPERATOR",
  "command.demo",
  "profile.platform",
  "profile.desktop",
]);

describe("translations", () => {
  it("has every key in both languages", () => {
    expect(base(idTexts.keys())).toEqual(base(enTexts.keys()));
  });

  it("uses the same placeholders", () => {
    for (const [key, text] of idTexts) {
      expect(placeholders(text), key).toEqual(placeholders(enTexts.get(key)));
    }
  });

  it("leaves no English text in the Indonesian file", () => {
    const untranslated = [...idTexts].filter(([key, text]) => text === enTexts.get(key));
    expect(untranslated.map(([key]) => key).filter((key) => !SAME.has(key))).toEqual([]);
  });

  it("names every permission of the matrix", () => {
    const unnamed = PERMISSION_GROUPS.flatMap((group) => group.permissions).filter(
      (permission) => !enTexts.has(`permissionLabels.${permission}`),
    );
    expect(unnamed).toEqual([]);
  });
});
