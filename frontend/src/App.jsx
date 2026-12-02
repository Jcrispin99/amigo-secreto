import Organizer from "./Organizer";
import Participant from "./Participant";
import Payment from "./Payment";

/** /i/<code> is an invitation, /pago/<reference> a payment; anything else is the organizer. */
export default function App() {
  const [, section, key] = window.location.pathname.split("/");
  if (section === "i") return <Participant invite={key} />;
  if (section === "pago") return <Payment reference={key} />;
  return <Organizer />;
}
