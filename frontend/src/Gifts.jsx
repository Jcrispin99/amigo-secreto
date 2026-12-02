import { useState } from "react";
import { Check, Gift } from "lucide-react";
import { Button, Field, dateLabel, money } from "./shared";
import { t } from "./i18n";

function editableGift(gift = {}) {
  return {
    title: gift.title || "",
    description: gift.description || "",
    url: gift.url || "",
    price: gift.price ?? "",
    image: gift.image || null,
    file: null,
    remove_image: false,
  };
}

function giftUpload(gifts) {
  const body = new FormData();
  const fields = gifts.map(
    ({ title, description, url, price, remove_image }) => ({
      title,
      description,
      url,
      price,
      remove_image,
    }),
  );
  body.append("payload", JSON.stringify({ gifts: fields }));
  gifts.forEach(
    (gift, index) => gift.file && body.append(`image_${index + 1}`, gift.file),
  );
  return body;
}

function ImagePicker({ gift, index, update }) {
  const number = index + 1;
  return (
    <div className="gift-image-field">
      {gift.image && !gift.remove_image && !gift.file && (
        <img
          className="gift-thumb large"
          src={gift.image}
          alt={t("Imagen de {title}", { title: gift.title })}
        />
      )}
      <label className="field">
        <span>{t("Imagen del regalo {number} (opcional)", { number })}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => update(index, "file", e.target.files[0] || null)}
        />
      </label>
      <p className="small-note">
        {gift.file
          ? t("Nueva imagen: {name}", { name: gift.file.name })
          : t("JPG, PNG o WebP · máximo 5 MB")}
      </p>
      {gift.image && (
        <label className="check-field">
          <input
            type="checkbox"
            checked={gift.remove_image}
            onChange={(e) => update(index, "remove_image", e.target.checked)}
          />
          <span>{t("Quitar imagen del regalo {number}", { number })}</span>
        </label>
      )}
    </div>
  );
}

function GiftEditor({ gift, index, update, currency }) {
  return (
    <section className="card gift-editor">
      <div className="gift-editor-heading">
        <span className="number">0{index + 1}</span>
        <span>{t("UN DESEO")}</span>
        <Gift size={22} />
      </div>
      <Field
        label={t("Regalo {number}", { number: index + 1 })}
        placeholder={t("Ese libro que tanto quieres…")}
        value={gift.title}
        onChange={(e) => update(index, "title", e.target.value)}
        maxLength={100}
      />
      <label className="field">
        <span>
          {t("Unos detalles")} <small>{t("opcional")}</small>
        </span>
        <textarea
          placeholder={t("Color, talla, modelo o lo que quieras contar")}
          value={gift.description}
          onChange={(e) => update(index, "description", e.target.value)}
          maxLength={300}
          rows={3}
        />
      </label>
      <Field
        label={t("Enlace del regalo {number} (opcional)", {
          number: index + 1,
        })}
        type="url"
        placeholder="https://tienda.com/tu-regalo"
        value={gift.url}
        onChange={(e) => update(index, "url", e.target.value)}
        maxLength={1000}
      />
      <Field
        label={t("Monto del regalo {number} en {currency} (opcional)", {
          number: index + 1,
          currency,
        })}
        type="number"
        min="0"
        max="999999.99"
        step="0.01"
        inputMode="decimal"
        placeholder={t("Ej. 45.90")}
        value={gift.price}
        onChange={(e) => update(index, "price", e.target.value)}
      />
      <ImagePicker gift={gift} index={index} update={update} />
    </section>
  );
}

export default function Gifts({ state, act, busy }) {
  const [gifts, setGifts] = useState(() =>
    Array.from({ length: 3 }, (_, index) =>
      editableGift(state.gifts.find(({ slot }) => slot === index + 1)),
    ),
  );
  const { currency } = state.event;
  function update(index, field, value) {
    setGifts((previous) =>
      previous.map((gift, position) =>
        position === index ? { ...gift, [field]: value } : gift,
      ),
    );
  }
  async function save(e) {
    e.preventDefault();
    await act(
      "participant/gifts",
      giftUpload(gifts),
      t("Tus regalos quedaron guardados."),
    );
  }
  return (
    <form onSubmit={save}>
      <p className="small-note budget-note">
        {t("Presupuesto sugerido: {amount} · Entrega: {date}", {
          amount: money(state.event.budget, currency),
          date: dateLabel(state.event.date),
        })}
      </p>
      <div className="gift-grid">
        {gifts.map((gift, index) => (
          <GiftEditor
            key={index}
            gift={gift}
            index={index}
            update={update}
            currency={currency}
          />
        ))}
      </div>
      <div className="save-bar">
        <p>
          {t(
            "Llevas {n} de 3 regalos guardados. Podrás editar tu lista hasta que entres al sorteo.",
            { n: state.gifts.length },
          )}
        </p>
        <Button disabled={busy} type="submit">
          <Check size={18} />
          {busy ? t("Guardando…") : t("Guardar mis regalos")}
        </Button>
      </div>
    </form>
  );
}
