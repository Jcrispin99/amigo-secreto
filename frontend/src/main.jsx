import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/nunito";
import "@fontsource/lilita-one/latin.css";
import "@fontsource/lilita-one/latin-ext.css";
import "./styles.css";
import App from "./App";
import { startLanguage } from "./i18n";

await startLanguage();
createRoot(document.getElementById("root")).render(<App />);
