import { useState } from "react";
import { CreditCard, Shuffle } from "lucide-react";
import { IkoodevLink } from "./Ikoodev";
import SearchSelect from "./SearchSelect";
import Wheel from "./Wheel";
import { calm } from "./designs/scenes";
import { Button, PageTitle, money } from "./shared";
import { MIN_ROUND, friendsText, kindOf, needText, tally } from "./team";
import { plural, t } from "./i18n";

/** How long the wheel spins, in milliseconds. The style says the same. */
const SPIN = 1700;

const spun = () => new Promise((done) => setTimeout(done, calm() ? 0 : SPIN));

const ruleForms = () => [
  {
    kind: "avoid",
    title: t("No deben tocarse"),
    first: t("Primera persona"),
    second: t("Segunda persona"),
    hint: t("Ninguna de las dos le regalará a la otra."),
  },
  {
    kind: "force",
    title: t("Debe regalarle a"),
    first: t("Quién regala"),
    second: t("A quién le regala"),
    hint: t("Se cumple en la ronda en que ambas personas estén listas."),
  },
];

function ruleText(rule) {
  return rule.kind === "avoid"
    ? t("{giver} y {receiver} no deben tocarse", {
        giver: rule.giver.name,
        receiver: rule.receiver.name,
      })
    : t("{giver} debe regalarle a {receiver}", {
        giver: rule.giver.name,
        receiver: rule.receiver.name,
      });
}

function RuleForm({ form, people, act, busy }) {
  const [first, setFirst] = useState("");
  const [second, setSecond] = useState("");
  const options = people.map((person) => ({
    value: String(person.id),
    label: person.name,
  }));
  async function submit(e) {
    e.preventDefault();
    const rule = {
      kind: form.kind,
      giver_id: Number(first),
      receiver_id: Number(second),
    };
    if (await act("organizer/add-rule", rule, t("Regla guardada."))) {
      setFirst("");
      setSecond("");
    }
  }
  return (
    <form className="rule-form" onSubmit={submit} aria-label={form.title}>
      <h3>{form.title}</h3>
      <p className="small-note">{form.hint}</p>
      <SearchSelect
        label={form.first}
        options={options}
        value={first}
        onChange={setFirst}
        disabled={busy}
      />
      <SearchSelect
        label={form.second}
        options={options.filter((option) => option.value !== first)}
        value={second}
        onChange={setSecond}
        disabled={busy}
      />
      <Button secondary type="submit" disabled={busy || !first || !second}>
        {t("Agregar regla")}
      </Button>
    </form>
  );
}

function RuleList({ rules, act, busy }) {
  if (!rules.length)
    return (
      <p className="small-note">
        {t("Sin reglas: el sorteo será totalmente al azar.")}
      </p>
    );
  return (
    <ul className="rule-list">
      {rules.map((rule) => (
        <li key={rule.id}>
          <span>{ruleText(rule)}</span>
          <button
            className="table-action danger"
            disabled={busy}
            aria-label={t("Quitar regla: {rule}", { rule: ruleText(rule) })}
            onClick={() =>
              act("organizer/remove-rule", { id: rule.id }, t("Regla quitada."))
            }
          >
            {t("Quitar")}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Pairs({ draft }) {
  return (
    <ol className="draft-pairs">
      {draft.map(({ giver, receiver }) => (
        <li key={giver.id}>{`${giver.name} → ${receiver.name}`}</li>
      ))}
    </ol>
  );
}

function FirstDraft({ ready, preview, mixing, busy }) {
  return (
    <div className="draft">
      {ready < MIN_ROUND && <p>{needText(ready)}</p>}
      <Button disabled={busy || ready < MIN_ROUND} onClick={preview}>
        <Shuffle size={17} aria-hidden="true" />{" "}
        {mixing ? t("Mezclando nombres…") : t("Previsualizar sorteo")}
      </Button>
    </div>
  );
}

function Draft({ draft, preview, pairs, act, ask, busy }) {
  function publish() {
    ask({
      title: t("¿Publicar el sorteo?"),
      message: t(
        "Se publicarán {n} asignaciones y cada persona verá a quién regalarle. Las parejas publicadas son definitivas.",
        { n: draft.length },
      ),
      action: () =>
        act(
          "organizer/draw-publish",
          {},
          t("¡Sorteo publicado! Cada persona ya puede ver a su amigo secreto."),
        ),
    });
  }
  return (
    <div className="draft">
      <p>
        <strong>{t("Borrador con {n} personas.", { n: draft.length })}</strong>{" "}
        {t("Nadie más lo ve hasta que lo publiques.")}
      </p>
      <div className="button-row">
        <Button disabled={busy} onClick={publish}>
          {t("Publicar sorteo")}
        </Button>
        <Button secondary disabled={busy} onClick={preview}>
          <Shuffle size={17} aria-hidden="true" /> {t("Volver a sortear")}
        </Button>
      </div>
      <button className="text-link" onClick={pairs.toggle}>
        {pairs.visible ? t("Ocultar parejas") : t("Ver parejas")}
      </button>
    </div>
  );
}

function Payment({ billing, act, busy }) {
  const { amount, currency, people } = billing.due;
  async function pay() {
    const order = await act("organizer/checkout", {});
    if (order) window.location.assign(order.url);
  }
  return (
    <div className="draft">
      <p>
        <strong>
          {t("Tu grupo tiene {people} personas.", { people: billing.people })}
        </strong>{" "}
        {t("Gratis es hasta {free}. El plan Pro cubre hasta {people}.", {
          free: billing.free,
          people,
        })}
      </p>
      {billing.test && (
        <p className="small-note">
          {t("Es un pago de prueba: no se cobra dinero de verdad.")}
        </p>
      )}
      <Button disabled={busy} onClick={pay}>
        <CreditCard size={17} aria-hidden="true" />{" "}
        {t("Pagar {amount}", { amount: money(amount, currency) })}
      </Button>
    </div>
  );
}

function NextStep({ state, act, busy, ...props }) {
  if (state.billing.too_big)
    return (
      <p className="draft">
        {t("Son {people} personas.", { people: state.billing.people })}{" "}
        <IkoodevLink place="grupo-grande">
          {t("Escríbenos para darte un precio")}
        </IkoodevLink>
      </p>
    );
  if (state.billing.due)
    return <Payment billing={state.billing} act={act} busy={busy} />;
  const Step = state.draft.length ? Draft : FirstDraft;
  return <Step draft={state.draft} act={act} busy={busy} {...props} />;
}

function Rules({ state, act, busy }) {
  const people = state.roster.filter((person) => !person.drawn);
  return (
    <section className="card draw-rules">
      <h2>{t("Reglas (opcional)")}</h2>
      <RuleList rules={state.rules} act={act} busy={busy} />
      {ruleForms().map((form) => (
        <RuleForm
          key={form.kind}
          form={form}
          people={people}
          act={act}
          busy={busy}
        />
      ))}
    </section>
  );
}

/** Turns the wheel and then asks for a draft. */
function useWheel(act) {
  const [turns, setTurns] = useState(0);
  const [mixing, setMixing] = useState(false);
  async function preview() {
    setTurns(turns + 1);
    setMixing(true);
    await spun();
    await act(
      "organizer/draw-preview",
      {},
      t("Borrador listo. Revísalo antes de publicar."),
    );
    setMixing(false);
  }
  return { turns, mixing, preview };
}

export default function DrawPlanner({ state, act, ask, busy }) {
  const { draft, roster } = state;
  const [visible, setVisible] = useState(false);
  const { turns, mixing, preview } = useWheel(act);
  const ready = roster.filter((person) => kindOf(person) === "ready");
  const { drawn } = tally(roster);
  const pairs = { visible, toggle: () => setVisible(!visible) };
  return (
    <div className="draw">
      <Wheel names={ready.map(({ name }) => name)} turns={turns} />
      <section className="draw-now">
        <PageTitle
          title={
            draft.length
              ? t("Borrador listo")
              : plural(ready.length, "{n} persona lista", "{n} personas listas")
          }
        >
          {t(
            "Revisa el borrador con calma y publícalo cuando estés conforme. Lo publicado ya no cambia.",
          )}
        </PageTitle>
        {drawn > 0 && <p>{friendsText(drawn)}</p>}
        <NextStep
          state={state}
          ready={ready.length}
          preview={preview}
          mixing={mixing}
          pairs={pairs}
          act={act}
          ask={ask}
          busy={busy || mixing}
        />
      </section>
      <Rules state={state} act={act} busy={busy} />
      {visible && <Pairs draft={draft} />}
    </div>
  );
}
