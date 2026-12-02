import { useState } from "react";
import { CreditCard, Shuffle } from "lucide-react";
import { IkoodevLink } from "./Ikoodev";
import SearchSelect from "./SearchSelect";
import { Badge, Button, PageTitle, money } from "./shared";

const MIN_ROUND = 4;

export function drawSummary(roster) {
  const pending = roster.filter((person) => person.approved && !person.drawn);
  return {
    drawn: roster.filter((person) => person.drawn).length,
    ready: pending.filter((person) => person.gift_count === 3).length,
    missing: pending.filter((person) => person.gift_count < 3).length,
  };
}

const RULE_FORMS = [
  {
    kind: "avoid",
    title: "No deben tocarse",
    first: "Primera persona",
    second: "Segunda persona",
    hint: "Ninguna de las dos le regalará a la otra.",
  },
  {
    kind: "force",
    title: "Debe regalarle a",
    first: "Quién regala",
    second: "A quién le regala",
    hint: "Se cumple en la ronda en que ambas personas estén listas.",
  },
];

function ruleText(rule) {
  return rule.kind === "avoid"
    ? `${rule.giver.name} y ${rule.receiver.name} no deben tocarse`
    : `${rule.giver.name} debe regalarle a ${rule.receiver.name}`;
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
    if (await act("organizer/add-rule", rule, "Regla guardada.")) {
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
        Agregar regla
      </Button>
    </form>
  );
}

function RuleList({ rules, act, busy }) {
  if (!rules.length)
    return (
      <p className="small-note">
        Sin reglas: el sorteo será totalmente al azar.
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
            aria-label={`Quitar regla: ${ruleText(rule)}`}
            onClick={() =>
              act("organizer/remove-rule", { id: rule.id }, "Regla quitada.")
            }
          >
            Quitar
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
        {visible ? "Ocultar parejas" : "Ver parejas"}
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
      "Borrador listo. Revísalo antes de publicar.",
    );
  function publish() {
    ask({
      title: "¿Publicar el sorteo?",
      message: `Se publicarán ${draft.length} asignaciones y cada persona verá a quién regalarle. Las parejas publicadas son definitivas.`,
      action: () =>
        act(
          "organizer/draw-publish",
          {},
          "¡Sorteo publicado! Cada persona ya puede ver a su amigo secreto.",
        ),
    });
  }
  if (!draft.length)
    return (
      <div className="draft">
        {ready < MIN_ROUND && (
          <p className="small-note">
            {`Hay ${ready} ${ready === 1 ? "persona lista" : "personas listas"}. Se necesitan ${MIN_ROUND} para sortear.`}
          </p>
        )}
        <Button disabled={busy || ready < MIN_ROUND} onClick={preview}>
          <Shuffle size={17} /> Previsualizar sorteo
        </Button>
      </div>
    );
  return (
    <div className="draft">
      <p>
        <strong>{`Borrador con ${draft.length} personas.`}</strong> Nadie más lo
        ve hasta que lo publiques.
      </p>
      <DraftPairs draft={draft} />
      <div className="button-row">
        <Button secondary disabled={busy} onClick={preview}>
          <Shuffle size={17} /> Volver a sortear
        </Button>
        <Button disabled={busy} onClick={publish}>
          Publicar sorteo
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
        <strong>{`Tu grupo tiene ${billing.people} personas.`}</strong>{" "}
        {`Gratis es hasta ${billing.free}. El plan Pro cubre hasta ${people}.`}
      </p>
      {billing.test && (
        <p className="small-note">
          Es un pago de prueba: no se cobra dinero de verdad.
        </p>
      )}
      <Button disabled={busy} onClick={pay}>
        <CreditCard size={17} /> {`Pagar ${money(amount, currency)}`}
      </Button>
    </div>
  );
}

function NextStep({ state, ready, act, ask, busy }) {
  if (state.billing.too_big)
    return (
      <p className="draft">
        {`Son ${state.billing.people} personas. `}
        <IkoodevLink place="grupo-grande">Escríbenos</IkoodevLink>
        {" para darte un precio."}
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
      <PageTitle eyebrow="EL GRAN MOMENTO" title="El sorteo">
        Revisa el borrador con calma y publícalo cuando estés conforme. Lo
        publicado ya no cambia.
      </PageTitle>
      <section className="card draw-planner">
        <div className="section-heading">
          <h2>
            <Shuffle size={20} /> Sortear
          </h2>
          <Badge>{`${ready} listos`}</Badge>
        </div>
        <NextStep state={state} ready={ready} act={act} ask={ask} busy={busy} />
      </section>
      <section className="card draw-planner">
        <div className="section-heading">
          <h2>Reglas (opcional)</h2>
        </div>
        <RuleList rules={state.rules} act={act} busy={busy} />
        <div className="rule-grid">
          {RULE_FORMS.map((form) => (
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
