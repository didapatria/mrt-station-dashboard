import "i18next";
import type en from "./locales/en.json";

// Makes an unknown key a type error. locales.test.ts compares the languages.
declare module "i18next" {
  interface CustomTypeOptions {
    resources: { translation: typeof en };
  }
}
