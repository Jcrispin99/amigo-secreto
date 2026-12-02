import { useState } from "react";
import { Award, LockKeyhole, Trophy } from "lucide-react";
import SearchSelect from "./SearchSelect";
import { Badge, Button, Empty, Field, PageTitle } from "./shared";

const voteCount = (votes) => `${votes} ${votes === 1 ? "voto" : "votos"}`;

function CategoryForm({ submit, send, busy }) {
  async function submitted(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await send(Object.fromEntries(new FormData(form)))) form.reset();
  }
  return (
    <form className="card category-form" onSubmit={submitted}>
      <Field
        label="Nueva categoría"
        name="title"
        placeholder="Ej. El más dormilón"
        maxLength={80}
        required
      />
      <Button type="submit" disabled={busy}>
        {submit}
      </Button>
    </form>
  );
}

function Results({ results }) {
  if (!results.length) return <p className="small-note">Nadie votó aquí.</p>;
  return (
    <ol className="results">
      {results.map(({ name, votes, winner }, index) => (
        <li key={index} className={winner ? "winner" : ""}>
          {winner && (
            <span title="Ganó">
              <Trophy size={17} aria-hidden="true" />
            </span>
          )}
          <strong>{name}</strong>
          <span>{voteCount(votes)}</span>
        </li>
      ))}
    </ol>
  );
}

function CategoryCard({ category, badge, children }) {
  return (
    <article className="card category">
      <div className="category-heading">
        <h2>{category.title}</h2>
        <Badge>{voteCount(category.votes)}</Badge>
        {badge}
      </div>
      {category.results ? <Results results={category.results} /> : children}
    </article>
  );
}

function Vote({ category, colleagues, act, ask, busy }) {
  const [chosen, setChosen] = useState("");
  if (category.my_vote)
    return <p className="my-vote">{`Votaste por ${category.my_vote}`}</p>;
  const options = colleagues.map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  const nominee = colleagues.find(({ id }) => String(id) === chosen);
  const vote = () =>
    ask({
      title: `¿Votar por ${nominee.name}?`,
      message: `${category.title}. Tu voto es definitivo.`,
      action: () =>
        act(
          "participant/vote",
          { category_id: category.id, nominee_id: nominee.id },
          "Voto guardado.",
        ),
    });
  return (
    <div className="vote">
      <SearchSelect
        label="Elige a una persona"
        options={options}
        value={chosen}
        onChange={setChosen}
        disabled={busy}
      />
      <Button disabled={busy || !nominee} onClick={vote}>
        Votar
      </Button>
    </div>
  );
}

function NoCategories() {
  return (
    <section className="card">
      <Empty icon={Award} title="Todavía no hay categorías">
        El más dormilón, el más empeñoso, el más alegre… ¡Empieza con una!
      </Empty>
    </section>
  );
}

/** What someone taking part sees: propose and vote, or the results. */
export function Ballot({ state, server }) {
  const { act, ask, busy } = server;
  const { published, categories } = state.awards;
  const propose = (values) =>
    act(
      "participant/propose",
      values,
      "Propuesta enviada. Tu organizador la revisará.",
    );
  if (!state.me.approved)
    return (
      <section className="card">
        <Empty icon={LockKeyhole} title="Falta que te aprueben">
          Después podrás proponer y votar.
        </Empty>
      </section>
    );
  return (
    <>
      <PageTitle eyebrow="DIVIÉRTETE CON TU EQUIPO" title="Los más">
        {published
          ? "¡Estos son los ganadores!"
          : "Propón una categoría y vota. Tienes un solo voto en cada una."}
      </PageTitle>
      <div className="awards">
        {!published && (
          <CategoryForm submit="Proponer" send={propose} busy={busy} />
        )}
        {categories.length === 0 && <NoCategories />}
        {categories.map((category) => (
          <CategoryCard key={category.id} category={category}>
            <Vote
              category={category}
              colleagues={state.colleagues}
              act={act}
              ask={ask}
              busy={busy}
            />
          </CategoryCard>
        ))}
      </div>
    </>
  );
}

function Review({ category, act, ask, busy }) {
  const approve = () =>
    act(
      "organizer/approve-category",
      { id: category.id },
      "Categoría aprobada. Tu equipo ya puede votar.",
    );
  const remove = () =>
    ask({
      title: `¿Quitar «${category.title}»?`,
      message: `Se borrará la categoría y sus votos (${voteCount(category.votes)}).`,
      action: () =>
        act(
          "organizer/remove-category",
          { id: category.id },
          "Categoría quitada.",
        ),
    });
  return (
    <div className="button-row">
      {!category.approved && (
        <Button disabled={busy} onClick={approve}>
          Aprobar
        </Button>
      )}
      <Button secondary disabled={busy} onClick={remove}>
        Quitar
      </Button>
    </div>
  );
}

function Publish({ categories, act, ask, busy }) {
  const publish = () =>
    ask({
      title: "¿Publicar los resultados?",
      message:
        "Todos verán quién ganó. Ya no se podrá proponer ni votar. Se borran las propuestas sin aprobar.",
      action: () =>
        act("organizer/publish-awards", {}, "¡Resultados publicados!"),
    });
  return (
    <Button
      disabled={busy || !categories.some(({ approved }) => approved)}
      onClick={publish}
    >
      <Trophy size={17} aria-hidden="true" /> Publicar resultados
    </Button>
  );
}

/** What the organizer sees: review proposals and publish. Never who voted for whom. */
export function AwardsBoard({ awards, act, ask, busy }) {
  const { published, categories } = awards;
  const add = (values) =>
    act("organizer/add-category", values, "Categoría agregada.");
  return (
    <>
      <PageTitle eyebrow="DIVIERTE A TU EQUIPO" title="Los más">
        {published
          ? "Los resultados ya se publicaron."
          : "Tu equipo propone, tú apruebas y todos votan. Nadie ve quién votó por quién."}
      </PageTitle>
      <div className="awards">
        {!published && <CategoryForm submit="Agregar" send={add} busy={busy} />}
        {categories.length === 0 && <NoCategories />}
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            badge={!category.approved && <Badge muted>Por aprobar</Badge>}
          >
            <Review category={category} act={act} ask={ask} busy={busy} />
          </CategoryCard>
        ))}
        {!published && (
          <Publish categories={categories} act={act} ask={ask} busy={busy} />
        )}
      </div>
    </>
  );
}
