import React, { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import logoMRC from "./1692453031.png";

// ---------------------------------------------
// Compteur Boissons – avec Supabase (temps réel)
// ---------------------------------------------

// --- Supabase init ---
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_ANON = import.meta.env.VITE_SUPABASE_ANON;
const SUPA_ENABLED = !!(SUPABASE_URL && SUPABASE_ANON);
const supa = SUPA_ENABLED ? createClient(SUPABASE_URL, SUPABASE_ANON) : null;

// --- Helpers Supabase ---
const supaGet = async (code) => {
  if (!SUPA_ENABLED) return null;
  const { data, error } = await supa
    .from("sessions")
    .select("*")
    .eq("code", code)
    .maybeSingle();
  if (error) throw error;
  return data;
};

const supaUpsert = async (code, counts, history) => {
  if (!SUPA_ENABLED) return;
  const payload = {
    code,
    pitchers: counts.pitchers,
    beers: counts.beers,
    sodas: counts.sodas,
    history,
    updated_at: new Date().toISOString(),
  };
  const { error } = await supa
    .from("sessions")
    .upsert(payload, { onConflict: "code" });
  if (error) throw error;
};

const supaInc = async (code, item, delta, snapshot) => {
  if (!SUPA_ENABLED) return;
  const { data, error } = await supa.rpc("inc_counter", {
    p_code: code,
    p_item: item,
    p_delta: delta,
    p_snapshot: snapshot,
  });
  if (error) throw error;
  return data;
};

// --- Reset atomique via RPC ---
const supaReset = async (code) => {
  if (!SUPA_ENABLED) return;
  const { data, error } = await supa.rpc("reset_counters", { p_code: code });
  if (error) throw error;
  return data; // on se repose surtout sur Realtime pour l'update de l'UI
};

// --- Utilitaires ---
const randCode = (len = 6) => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sans I/O/1/0
  let out = "";
  for (let i = 0; i < len; i++)
    out += alphabet[Math.floor(Math.random() * alphabet.length)];
  return out;
};

const parseSessionFromURL = () => {
  try {
    const url = new URL(window.location.href);
    return url.searchParams.get("s") || "";
  } catch {
    return "";
  }
};

const setSessionInURL = (code) => {
  try {
    const url = new URL(window.location.href);
    if (code) url.searchParams.set("s", code);
    else url.searchParams.delete("s");
    if (window.location.protocol !== "about:") {
      window.history.replaceState({}, "", url.toString());
    }
  } catch {
    // ignore en sandbox
  }
};

// --- Types & stockage local ---
const defaultCounts = { pitchers: 0, beers: 0, sodas: 0 };

const lsKey = (code) => `session-${code}`;
const loadLocal = (code) => {
  try {
    const raw = localStorage.getItem(lsKey(code));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};
const saveLocal = (code, data) => {
  localStorage.setItem(lsKey(code), JSON.stringify(data));
};

const adjustCounts = (counts, item, delta) => {
  const next = { ...counts };
  next[item] = Math.max(0, (next[item] || 0) + delta);
  return next;
};

// --- UI ---
const Label = ({ children, className = "" }) => (
  <div
    className={`text-xs uppercase tracking-wider text-gray-500 ${className}`}
  >
    {children}
  </div>
);

const Card = ({ children, className = "" }) => (
  <div
    className={`rounded-2xl shadow-sm border border-gray-200 bg-white ${className}`}
  >
    {children}
  </div>
);

const IconBtn = ({ onClick, children, title, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    title={title}
    className={`px-4 py-2 rounded-xl border text-sm hover:shadow transition active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed`}
  >
    {children}
  </button>
);

const BigBtn = ({ onClick, children, title, variant = "", disabled }) => {
  const base =
    "w-full py-4 rounded-2xl text-base font-medium transition active:scale-[0.99]";
  const styles = {
    primary: "bg-black text-white hover:opacity-90",
    outline: "border border-gray-300 hover:bg-gray-50",
  };
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={`${base} ${
        styles[variant] || styles.outline
      } disabled:opacity-50`}
    >
      {children}
    </button>
  );
};

const CounterCard = ({ icon, label, value, onInc, onDec }) => (
  <Card className="p-4">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="text-2xl" aria-hidden>
          {icon}
        </div>
        <div className="text-sm font-medium">{label}</div>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onDec}
          className="h-8 w-8 rounded-xl border border-gray-300 text-xl grid place-items-center hover:bg-gray-50"
          aria-label={`Diminuer ${label}`}
        >
          −
        </button>
        <div
          className="min-w-[2ch] text-center text-2xl tabular-nums"
          aria-live="polite"
        >
          {value}
        </div>
        <button
          onClick={onInc}
          className="h-8 w-8 rounded-xl border border-gray-300 text-xl grid place-items-center hover:bg-gray-50"
          aria-label={`Augmenter ${label}`}
        >
          +
        </button>
      </div>
    </div>
  </Card>
);

// --- Composant principal ---
export default function App() {
  const [step, setStep] = useState("start");
  const [code, setCode] = useState("");
  const [counts, setCounts] = useState(defaultCounts);
  const [history, setHistory] = useState([]);

  // Charger session depuis URL
  useEffect(() => {
    (async () => {
      const s = parseSessionFromURL();
      if (s) {
        const up = s.toUpperCase();
        setCode(up);
        if (SUPA_ENABLED) {
          const remote = await supaGet(up);
          if (remote) {
            setCounts({
              pitchers: remote.pitchers || 0,
              beers: remote.beers || 0,
              sodas: remote.sodas || 0,
            });
            setHistory(Array.isArray(remote.history) ? remote.history : []);
          }
        } else {
          const local = loadLocal(up);
          if (local) {
            setCounts(local.counts || defaultCounts);
            setHistory(local.history || []);
          }
        }
        setStep("session");
      }
    })();
  }, []);

  // Abonnement Realtime
  useEffect(() => {
    if (!SUPA_ENABLED || !code) return;
    const channel = supa
      .channel(`sess-${code}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "sessions", filter: `code=eq.${code}` },
        (payload) => {
          const r = payload.new;
          if (!r) return;
          setCounts({
            pitchers: r.pitchers ?? 0,
            beers: r.beers ?? 0,
            sodas: r.sodas ?? 0,
          });
          setHistory(Array.isArray(r.history) ? r.history : []);
        }
      )
      .subscribe();
    return () => {
      supa.removeChannel(channel);
    };
  }, [code]);

  // Actions
  const pushHistory = (action, item, delta) => {
    const snapshot = { ...counts };
    const entry = { t: Date.now(), action, item, delta, snapshot };
    setHistory((h) => [entry, ...h].slice(0, 2000));
  };

  const adjust = (item, delta) => {
    setCounts((c) => adjustCounts(c, item, delta));
    pushHistory(delta > 0 ? "inc" : "dec", item, delta);
    if (SUPA_ENABLED) {
      const snapshot = { ...counts };
      supaInc(code, item, delta, snapshot).catch((e) =>
        console.warn("inc_counter failed", e)
      );
    } else {
      saveLocal(code, {
        counts: adjustCounts(counts, item, delta),
        history: [
          {
            t: Date.now(),
            action: delta > 0 ? "inc" : "dec",
            item,
            delta,
            snapshot: counts,
          },
          ...history,
        ],
      });
    }
  };

  const undo = () => {
    const last = history[0];
    if (!last) return;
    setCounts(last.snapshot);
    setHistory((h) => [
      {
        t: Date.now(),
        action: "undo",
        item: last.item,
        delta: 0,
        snapshot: last.snapshot,
      },
      ...h,
    ]);
  };

  const reset = () => {
    // UI optimiste
    setCounts(defaultCounts);
    setHistory((h) => [
      { t: Date.now(), action: "reset", item: "all", delta: 0, snapshot: defaultCounts },
      ...h,
    ]);

    // Persistance
    if (SUPA_ENABLED) {
      supaReset(code).catch((e) => console.warn("reset_counters failed", e));
    } else {
      // fallback local
      saveLocal(code, { counts: defaultCounts, history });
    }
  };
  
  const createSession = async () => {
    const newCode = randCode(6);
    setCode(newCode);
    setCounts(defaultCounts);
    setHistory([]);
    setStep("session");
    setSessionInURL(newCode);
    if (SUPA_ENABLED) await supaUpsert(newCode, defaultCounts, []);
    else saveLocal(newCode, { counts: defaultCounts, history: [] });
  };

  const joinSession = async () => {
    if (!code) return;
    const up = code.toUpperCase();
    if (SUPA_ENABLED) {
      const remote = await supaGet(up);
      if (remote) {
        setCounts({
          pitchers: remote.pitchers || 0,
          beers: remote.beers || 0,
          sodas: remote.sodas || 0,
        });
        setHistory(Array.isArray(remote.history) ? remote.history : []);
      } else {
        await supaUpsert(up, defaultCounts, []);
        setCounts(defaultCounts);
        setHistory([]);
      }
    } else {
      const local = loadLocal(up);
      if (local) {
        setCounts(local.counts || defaultCounts);
        setHistory(local.history || []);
      } else {
        setCounts(defaultCounts);
        setHistory([]);
        saveLocal(up, { counts: defaultCounts, history: [] });
      }
    }
    setCode(up);
    setStep("session");
    setSessionInURL(up);
  };

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      alert("Lien copié ✨");
    } catch {}
  };

  const total = counts.pitchers + counts.beers + counts.sodas;

  // --- UI Start ---
  if (step === "start") {
    return (
      <div className="min-h-screen bg-gray-50 text-gray-900">
        <div className="max-w-xl mx-auto p-6">
          <header className="py-10 text-center">
            <img src={logoMRC} alt="Logo MRC" className="mx-auto h-24 mb-4" />
            <h1 className="text-3xl font-bold">Compteur Boissons</h1>
            <p className="text-gray-600 mt-2">
              Créez une session et laissez tout le monde ajouter pichets, bières
              et sodas.
            </p>
          </header>

          <Card className="p-5">
            <div className="space-y-4">
              <div>
                <Label>Créer une nouvelle session</Label>
                <BigBtn
                  variant="primary"
                  onClick={createSession}
                  title="Créer une session"
                >
                  Créer une session aléatoire
                </BigBtn>
              </div>
              <div className="h-px bg-gray-200" />
              <div className="space-y-2">
                <Label>Rejoindre une session existante</Label>
                <input
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Code (ex: 7K2GQF)"
                  className="w-full px-4 py-3 rounded-xl border border-gray-300 focus:outline-none focus:ring-2 focus:ring-black/20 tracking-widest text-center uppercase"
                />
                <BigBtn
                  variant="outline"
                  onClick={joinSession}
                  disabled={!code}
                >
                  Rejoindre
                </BigBtn>
              </div>
            </div>
          </Card>

          <p className="text-xs text-gray-500 mt-4">
            {SUPA_ENABLED
              ? "Persistance Supabase activée ✅"
              : "Mode localStorage (pas de synchro entre appareils)"}
          </p>
        </div>
      </div>
    );
  }

  // --- UI Session ---
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <div className="max-w-3xl mx-auto p-6">
        <img src={logoMRC} alt="Logo MRC" className="mx-auto h-48 mb-8" />
        <header className="flex items-center justify-between gap-4 py-6">
          <div>
            <div className="text-sm text-gray-600">Session</div>
            <div className="font-mono text-2xl tracking-widest">{code}</div>
          </div>
          <div className="flex items-center gap-2">
            <IconBtn
              onClick={() => {
                setStep("start");
                setSessionInURL("");
              }}
              title="Quitter"
            >
              Quitter
            </IconBtn>
            <IconBtn onClick={copyShare} title="Copier le lien">
              Partager
            </IconBtn>
          </div>
        </header>

        <div className="grid md:grid-cols-3 gap-4">
          <CounterCard
            icon="🍻"
            label="Pichets"
            value={counts.pitchers}
            onInc={() => adjust("pitchers", +1)}
            onDec={() => adjust("pitchers", -1)}
          />
          <CounterCard
            icon="🥤"
            label="Sodas"
            value={counts.sodas}
            onInc={() => adjust("sodas", +1)}
            onDec={() => adjust("sodas", -1)}
          />
          <CounterCard
            icon="🍺"
            label="Bières"
            value={counts.beers}
            onInc={() => adjust("beers", +1)}
            onDec={() => adjust("beers", -1)}
          />
        </div>

        <Card className="p-5 mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-gray-700">
              Total servi:{" "}
              <span className="font-semibold tabular-nums">{total}</span>
            </div>
            <div className="flex gap-2">
              <IconBtn
                onClick={undo}
                title="Annuler la dernière action"
                disabled={!history.length}
              >
                Annuler
              </IconBtn>
              <IconBtn onClick={reset} title="Remettre à zéro">
                Réinitialiser
              </IconBtn>
            </div>
          </div>
        </Card>

        <div className="mt-6">
          <Label>Historique (récent → ancien)</Label>
          <Card className="mt-2">
            <ul className="divide-y divide-gray-100 max-h-72 overflow-auto">
              {history.length === 0 && (
                <li className="p-4 text-sm text-gray-500">
                  Aucune action pour l'instant.
                </li>
              )}
              {history.map((h, idx) => (
                <li
                  key={idx}
                  className="p-4 text-sm flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-gray-500">
                      {new Date(h.t).toLocaleTimeString()}
                    </span>
                    <span className="text-gray-800">
                      {h.action === "inc" && "+1"}
                      {h.action === "dec" && "−1"}
                      {h.action === "reset" && "Remise à zéro"}
                      {h.action === "undo" && "Annulation"}
                    </span>
                    {h.item && h.item !== "all" && (
                      <span className="text-gray-600">
                        sur{" "}
                        <span className="font-medium">
                          {h.item === "beers"
                            ? "bières"
                            : h.item === "sodas"
                            ? "sodas"
                            : "pichets"}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-gray-500">
                    ({h.snapshot.pitchers}/{h.snapshot.beers}/{h.snapshot.sodas})
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
