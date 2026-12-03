import { useState } from "react";
import { Award, LockKeyhole, Trophy } from "lucide-react";
import SearchSelect from "./SearchSelect";
import { Badge, Button, Empty, Field, PageTitle } from "./shared";
import { plural, t } from "./i18n";

const voteCount = (votes) => plural(votes, "{n} voto", "{n} votos");

function CategoryForm({ submit, send, busy }) {
  async function submitted(e) {
    e.preventDefault();
    const form = e.currentTarget;
    if (await send(Object.fromEntries(new FormData(form)))) form.reset();
  }
  return (
    <form className="card category-form" onSubmit={submitted}>
      <Field
        label={t("Nueva categoría")}
        name="title"
        placeholder={t("Ej. El más dormilón")}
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
  if (!results.length)
    return <p className="small-note">{t("Nadie votó aquí.")}</p>;
  return (
    <ol className="results">
      {results.map(({ name, votes, winner }, index) => (
        <li key={index} className={winner ? "winner" : ""}>
          {winner && (
            <span title={t("Ganó")}>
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

/** In a team this small everyone is seen at once; in a bigger one, people search. */
const SMALL_TEAM = 8;

function Faces({ colleagues, value, onChange, label, disabled }) {
  return (
    <div className="faces" role="group" aria-label={label}>
      {colleagues.map(({ id, name }) => (
        <button
          key={id}
          className="face"
          aria-pressed={value === String(id)}
          disabled={disabled}
          onClick={() => onChange(String(id))}
        >
          <span className="avatar" aria-hidden="true">
            {name.slice(0, 1)}
          </span>
          {name}
        </button>
      ))}
    </div>
  );
}

function People({ colleagues, ...props }) {
  if (colleagues.length <= SMALL_TEAM)
    return <Faces colleagues={colleagues} {...props} />;
  const options = colleagues.map(({ id, name }) => ({
    value: String(id),
    label: name,
  }));
  return <SearchSelect options={options} {...props} />;
}

function Vote({ category, colleagues, act, ask, busy }) {
  const [chosen, setChosen] = useState("");
  if (category.my_vote)
    return (
      <p className="my-vote">
        {t("Votaste por {name}", { name: category.my_vote })}
      </p>
    );
  const nominee = colleagues.find(({ id }) => String(id) === chosen);
  const vote = () =>
    ask({
      title: t("¿Votar por {name}?", { name: nominee.name }),
      message: t("{title}. Tu voto es definitivo.", { title: category.title }),
      action: () =>
        act(
          "participant/vote",
          { category_id: category.id, nominee_id: nominee.id },
          t("Voto guardado."),
        ),
    });
  return (
    <div className="vote">
      <People
        label={t("Elige a una persona")}
        colleagues={colleagues}
        value={chosen}
        onChange={setChosen}
        disabled={busy}
      />
      <Button disabled={busy || !nominee} onClick={vote}>
        {t("Votar")}
      </Button>
    </div>
  );
}

function NoCategories() {
  return (
    <section className="card">
      <Empty icon={Award} title={t("Todavía no hay categorías")}>
        {t(
          "El más dormilón, el más empeñoso, el más alegre… ¡Empieza con una!",
        )}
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
      t("Propuesta enviada. Tu organizador la revisará."),
    );
  if (!state.me.approved)
    return (
      <section className="card">
        <Empty icon={LockKeyhole} title={t("Falta que te aprueben")}>
          {t("Después podrás proponer y votar.")}
        </Empty>
      </section>
    );
  return (
    <>
      <PageTitle title={t("Los más")}>
        {published
          ? t("¡Estos son los ganadores!")
          : t("Propón una categoría y vota. Tienes un solo voto en cada una.")}
      </PageTitle>
      <div className="awards">
        {!published && (
          <CategoryForm submit={t("Proponer")} send={propose} busy={busy} />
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
      t("Categoría aprobada. Tu equipo ya puede votar."),
    );
  const remove = () =>
    ask({
      title: t("¿Quitar «{title}»?", { title: category.title }),
      message: t("Se borrará la categoría y sus votos ({votes}).", {
        votes: voteCount(category.votes),
      }),
      action: () =>
        act(
          "organizer/remove-category",
          { id: category.id },
          t("Categoría quitada."),
        ),
    });
  return (
    <div className="button-row">
      {!category.approved && (
        <Button disabled={busy} onClick={approve}>
          {t("Aprobar")}
        </Button>
      )}
      <Button secondary disabled={busy} onClick={remove}>
        {t("Quitar")}
      </Button>
    </div>
  );
}

function Publish({ categories, act, ask, busy }) {
  const publish = () =>
    ask({
      title: t("¿Publicar los resultados?"),
      message: t(
        "Todos verán quién ganó. Ya no se podrá proponer ni votar. Se borran las propuestas sin aprobar.",
      ),
      action: () =>
        act("organizer/publish-awards", {}, t("¡Resultados publicados!")),
    });
  return (
    <Button
      disabled={busy || !categories.some(({ approved }) => approved)}
      onClick={publish}
    >
      <Trophy size={17} aria-hidden="true" /> {t("Publicar resultados")}
    </Button>
  );
}

/** What the organizer sees: review proposals and publish. Never who voted for whom. */
export function AwardsBoard({ awards, act, ask, busy }) {
  const { published, categories } = awards;
  const add = (values) =>
    act("organizer/add-category", values, t("Categoría agregada."));
  return (
    <>
      <PageTitle eyebrow={t("DIVIERTE A TU EQUIPO")} title={t("Los más")}>
        {published
          ? t("Los resultados ya se publicaron.")
          : t(
              "Tu equipo propone, tú apruebas y todos votan. Nadie ve quién votó por quién.",
            )}
      </PageTitle>
      <div className="awards">
        {!published && (
          <CategoryForm submit={t("Agregar")} send={add} busy={busy} />
        )}
        {categories.length === 0 && <NoCategories />}
        {categories.map((category) => (
          <CategoryCard
            key={category.id}
            category={category}
            badge={
              !category.approved && <Badge muted>{t("Por aprobar")}</Badge>
            }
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
