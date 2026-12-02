import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach } from "vitest";
import { setLocale, startLanguage } from "./i18n";

beforeAll(startLanguage);
beforeEach(() => setLocale("es-PE"));
afterEach(cleanup);
