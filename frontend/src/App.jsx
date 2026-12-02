import { useEffect } from "react";
import Organizer from "./Organizer";
import Participant from "./Participant";
import Payment from "./Payment";
import { t, useLanguage } from "./i18n";

/** /i/<code> is an invitation, /pago/<reference> a payment; anything else is the organizer. */
function Screen() {
  const [, section, key] = window.location.pathname.split("/");
  if (section === "i") return <Participant invite={key} />;
  if (section === "pago") return <Payment reference={key} />;
  return <Organizer />;
}

/** Choosing another language draws everything again, with the server's messages in it too. */
export default function App() {
  const language = useLanguage();
  useEffect(() => {
    document.documentElement.lang = language;
    document.title = t("Amigo secreto · Organiza tu intercambio");
  }, [language]);
  return <Screen key={language} />;
}
