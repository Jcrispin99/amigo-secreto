import { useEffect } from "react";
import Organizer from "./Organizer";
import Participant from "./Participant";
import Payment from "./Payment";
import { t, useLocale } from "./i18n";

/** /i/<code> is an invitation, /pago/<reference> a payment; anything else is the organizer. */
function Screen() {
  const [, section, key] = window.location.pathname.split("/");
  if (section === "i") return <Participant invite={key} />;
  if (section === "pago") return <Payment reference={key} />;
  return <Organizer />;
}

/** Choosing another country or language draws everything again, with the server's messages in it too. */
export default function App() {
  const locale = useLocale();
  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = t("Amigo secreto · Organiza tu intercambio");
  }, [locale]);
  return <Screen key={locale} />;
}
