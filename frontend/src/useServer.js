import { useEffect, useState } from "react";
import { openSession, request } from "./api";
import { t } from "./i18n";

/** Loads a screen's data and sends its actions, one at a time. `load` gives the data from the session. */
export default function useServer(load) {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dialog, setDialog] = useState(null);

  async function reload() {
    const session = await openSession();
    setData(await load(session));
  }
  /** Runs a task. Returns its result, or null after showing what went wrong. */
  async function attempt(task) {
    setBusy(true);
    setNotice(null);
    try {
      return await task();
    } catch (error) {
      setNotice({
        error: true,
        text: error.status
          ? error.message
          : t("No pudimos conectar. Revisa tu internet e intenta de nuevo."),
      });
      return null;
    } finally {
      setBusy(false);
    }
  }
  /** `message` is a text, or a function of the result. */
  function act(path, body, message) {
    return attempt(async () => {
      const result = await request(path, body);
      await reload();
      const text = typeof message === "function" ? message(result) : message;
      if (text) setNotice({ error: false, text });
      return result;
    });
  }
  const refresh = () =>
    attempt(async () => {
      await reload();
      return true;
    });
  useEffect(() => {
    refresh();
  }, []);

  return {
    data,
    busy,
    notice,
    dialog,
    act,
    refresh,
    tell: (text) => setNotice({ error: false, text }),
    ask: setDialog,
    closeNotice: () => setNotice(null),
    closeDialog: () => setDialog(null),
    confirm: async () => {
      await dialog.action();
      setDialog(null);
    },
  };
}
