import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/manrope";
import App from "./App";
import { startLanguage } from "./i18n";
import "./styles.css";

await startLanguage();
createRoot(document.getElementById("root")).render(<App />);
