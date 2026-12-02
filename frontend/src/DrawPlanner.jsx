import { useState } from "react";
import { CreditCard, Shuffle } from "lucide-react";
import { IkoodevLink } from "./Ikoodev";
import SearchSelect from "./SearchSelect";
import { Badge, Button, PageTitle, money } from "./shared";
import { plural, t } from "./i18n";

const MIN_ROUND = 4;

export function drawSummary(roster) {
  const pending = roster.filter((person) => person.approved && !person.drawn);
  return {
    drawn: roster.filter((person) => person.drawn).length,
    ready: pending.filter((person) => person.gift_count === 3).length,
    missing: pending.filter((person) => person.gift_count < 3).length,
  };
}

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

function DraftPairs({ draft }) {
  const [visible, setVisible] = useState(false);
  return (
    <>
      <button className="text-link" onClick={() => setVisible(!visible)}>
        {visible ? t("Ocultar parejas") : t("Ver parejas")}
      </button>
      {visible && (
        <ol className="draft-pairs">
          {draft.map(({ giver, receiver }) => (
            <li key={giver.id}>{`${giver.name} → ${receiver.name}`}</li>
          ))}
        </ol>
      )}
    </>
  );
}

function Draft({ draft, ready, act, ask, busy }) {
  const preview = () =>
    act(
      "organizer/draw-preview",
      {},
      t("Borrador listo. Revísalo antes de publicar."),
    );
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
  if (!draft.length)
    return (
      <div className="draft">
        {ready < MIN_ROUND && (
          <p className="small-note">
            {plural(
              ready,
              "Hay {n} persona lista. Se necesitan {needed} para sortear.",
              "Hay {n} personas listas. Se necesitan {needed} para sortear.",
              { needed: MIN_ROUND },
            )}
          </p>
        )}
        <Button disabled={busy || ready < MIN_ROUND} onClick={preview}>
          <Shuffle size={17} /> {t("Previsualizar sorteo")}
        </Button>
      </div>
    );
  return (
    <div className="draft">
      <p>
        <strong>{t("Borrador con {n} personas.", { n: draft.length })}</strong>{" "}
        {t("Nadie más lo ve hasta que lo publiques.")}
      </p>
      <DraftPairs draft={draft} />
      <div className="button-row">
        <Button secondary disabled={busy} onClick={preview}>
          <Shuffle size={17} /> {t("Volver a sortear")}
        </Button>
        <Button disabled={busy} onClick={publish}>
          {t("Publicar sorteo")}
        </Button>
      </div>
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
        <CreditCard size={17} />{" "}
        {t("Pagar {amount}", { amount: money(amount, currency) })}
      </Button>
    </div>
  );
}

function NextStep({ state, ready, act, ask, busy }) {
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
  return (
    <Draft draft={state.draft} ready={ready} act={act} ask={ask} busy={busy} />
  );
}

export default function DrawPlanner({ state, act, ask, busy }) {
  const people = state.roster.filter((person) => !person.drawn);
  const { ready } = drawSummary(state.roster);
  return (
    <>
      <PageTitle eyebrow={t("EL GRAN MOMENTO")} title={t("El sorteo")}>
        {t(
          "Revisa el borrador con calma y publícalo cuando estés conforme. Lo publicado ya no cambia.",
        )}
      </PageTitle>
      <section className="card draw-planner">
        <div className="section-heading">
          <h2>
            <Shuffle size={20} /> {t("Sortear")}
          </h2>
          <Badge>{t("{n} listos", { n: ready })}</Badge>
        </div>
        <NextStep state={state} ready={ready} act={act} ask={ask} busy={busy} />
      </section>
      <section className="card draw-planner">
        <div className="section-heading">
          <h2>{t("Reglas (opcional)")}</h2>
        </div>
        <RuleList rules={state.rules} act={act} busy={busy} />
        <div className="rule-grid">
          {ruleForms().map((form) => (
            <RuleForm
              key={form.kind}
              form={form}
              people={people}
              act={act}
              busy={busy}
            />
          ))}
        </div>
      </section>
    </>
  );
}
