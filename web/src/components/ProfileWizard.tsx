import { useMemo, useState } from "react";
import { buildProdiCatalog } from "../engine/match";
import type {
  Jenjang,
  KekuatanSkb,
  PreferenceWeights,
  ProdiMapConfig,
  UserProfile,
} from "../engine/types";

interface ProfileWizardProps {
  profile: UserProfile;
  weights: PreferenceWeights;
  prodiMap: ProdiMapConfig;
  provinces: string[];
  institutions: string[];
  rememberLocal: boolean;
  onChangeProfile: (next: UserProfile) => void;
  onChangeWeights: (next: PreferenceWeights) => void;
  onToggleRememberLocal: (checked: boolean) => void;
  onClearLocal: () => void;
  onLoadDemoProfile: () => void;
  onSubmit: () => void;
}

const JENJANG_OPTIONS: Jenjang[] = ["SMA/SMK", "D1", "D2", "D3", "D4", "S1", "Profesi", "S2"];
const AKREDITASI_OPTIONS = ["Unggul", "A", "Baik Sekali", "B", "Baik", "C", "Tidak Terakreditasi"];

export function ProfileWizard({
  profile,
  weights,
  prodiMap,
  provinces,
  institutions,
  rememberLocal,
  onChangeProfile,
  onChangeWeights,
  onToggleRememberLocal,
  onClearLocal,
  onLoadDemoProfile,
  onSubmit,
}: ProfileWizardProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [sertInput, setSertInput] = useState("");
  const [stepError, setStepError] = useState<string | null>(null);

  const prodiCatalog = useMemo(() => buildProdiCatalog(prodiMap), [prodiMap]);

  const update = <K extends keyof UserProfile>(key: K, value: UserProfile[K]) => {
    onChangeProfile({ ...profile, [key]: value });
  };

  const toggleInArray = (arr: string[], item: string): string[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const validateStep1 = (): boolean => {
    if (!profile.prodi.trim()) {
      setStepError("Isi jurusan atau program studi terlebih dahulu.");
      return false;
    }
    if (!profile.tanggalLahir) {
      setStepError("Isi tanggal lahir untuk menghitung syarat batas usia.");
      return false;
    }
    if (!Number.isFinite(profile.ipk) || profile.ipk < 0 || profile.ipk > profile.ipkSkala) {
      setStepError(`IPK harus berada antara 0 dan ${profile.ipkSkala}.`);
      return false;
    }
    setStepError(null);
    return true;
  };

  const handleNext = () => {
    if (step === 1 && !validateStep1()) return;
    setStep((s) => (s < 3 ? ((s + 1) as 1 | 2 | 3) : s));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    onSubmit();
  };

  const addSertifikasi = () => {
    const clean = sertInput.trim();
    if (!clean) return;
    if (!profile.sertifikasi.includes(clean)) {
      update("sertifikasi", [...profile.sertifikasi, clean]);
    }
    setSertInput("");
  };

  return (
    <section aria-labelledby="wizard-heading" className="dossier-card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border)] pb-4">
        <div>
          <h1 id="wizard-heading" className="text-xl font-bold tracking-tight sm:text-2xl">
            Data Diri Pelamar CPNS 2026
          </h1>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            Semua data diproses lokal di browser. Kami tidak meminta NIK, nomor KK, password SSCASN,
            atau kode OTP.
          </p>
        </div>
        <button type="button" onClick={onLoadDemoProfile} className="btn-secondary text-sm">
          Isi contoh profil S1
        </button>
      </div>

      {/* Stepper */}
      <nav aria-label="Tahap pengisian data diri" className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-3">
        {[
          { num: 1 as const, label: "1. Pendidikan & Profil" },
          { num: 2 as const, label: "2. Preferensi & Bobot" },
          { num: 3 as const, label: "3. Skor SKD & SKB" },
        ].map((item) => {
          const active = step === item.num;
          return (
            <button
              key={item.num}
              type="button"
              onClick={() => {
                if (item.num > 1 && !validateStep1()) return;
                setStep(item.num);
              }}
              aria-current={active ? "step" : undefined}
              className="min-h-[44px] rounded-[var(--radius-control)] border px-3 py-2 text-left text-sm font-semibold transition-colors"
              style={{
                borderColor: active ? "var(--accent)" : "var(--border)",
                background: active ? "var(--ok-bg)" : "var(--surface)",
                color: active ? "var(--ok-ink)" : "var(--ink)",
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {stepError && (
        <div
          role="alert"
          className="mt-4 rounded-[var(--radius-control)] border px-3.5 py-2.5 text-sm font-medium"
          style={{
            background: "var(--danger-bg)",
            borderColor: "var(--danger-border)",
            color: "var(--danger-ink)",
          }}
        >
          Periksa kembali: {stepError}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-6" noValidate>
        {step === 1 && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="f-jenjang" className="block text-sm font-semibold">
                Jenjang pendidikan *
              </label>
              <select
                id="f-jenjang"
                className="field-input mt-1"
                value={profile.jenjang}
                onChange={(e) => {
                  const nextJenjang = e.target.value as Jenjang;
                  onChangeProfile({
                    ...profile,
                    jenjang: nextJenjang,
                    prodi: nextJenjang === "SMA/SMK" ? "SMA/SMK Sederajat" : profile.prodi,
                  });
                }}
              >
                {JENJANG_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-prodi" className="block text-sm font-semibold">
                Jurusan / Program studi *
              </label>
              <span id="f-prodi-hint" className="block text-xs text-[var(--ink-muted)]">
                Ketik nama prodi (contoh: Akuntansi, Ilmu Komputer, Hukum)
              </span>
              <input
                id="f-prodi"
                list="prodi-suggestions"
                required
                aria-describedby="f-prodi-hint"
                className="field-input mt-1"
                placeholder="Nama program studi di ijazah"
                value={profile.prodi}
                onChange={(e) => update("prodi", e.target.value)}
              />
              <span className="field-error">Program studi wajib diisi.</span>
              <datalist id="prodi-suggestions">
                {prodiCatalog.map((item) => (
                  <option key={item} value={item} />
                ))}
              </datalist>
            </div>

            <div>
              <label htmlFor="f-akreditasi" className="block text-sm font-semibold">
                Akreditasi prodi *
              </label>
              <select
                id="f-akreditasi"
                className="field-input mt-1"
                value={profile.akreditasi}
                onChange={(e) => update("akreditasi", e.target.value)}
              >
                {AKREDITASI_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="f-tahun" className="block text-sm font-semibold">
                Tahun lulus *
              </label>
              <input
                id="f-tahun"
                type="number"
                min={1985}
                max={2026}
                required
                className="field-input mono-num mt-1"
                value={profile.tahunLulus}
                onChange={(e) => update("tahunLulus", Number(e.target.value) || 2024)}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="f-ipk" className="block text-sm font-semibold">
                  IPK / Nilai *
                </label>
                <input
                  id="f-ipk"
                  type="number"
                  step="0.01"
                  min={0}
                  max={profile.ipkSkala}
                  required
                  className="field-input mono-num mt-1"
                  value={profile.ipk}
                  onChange={(e) => update("ipk", Number(e.target.value))}
                />
              </div>
              <div>
                <label htmlFor="f-skala" className="block text-sm font-semibold">
                  Skala
                </label>
                <select
                  id="f-skala"
                  className="field-input mono-num mt-1"
                  value={profile.ipkSkala}
                  onChange={(e) => update("ipkSkala", Number(e.target.value))}
                >
                  <option value={4}>4,00</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="f-lahir" className="block text-sm font-semibold">
                Tanggal lahir *
              </label>
              <span id="f-lahir-hint" className="block text-xs text-[var(--ink-muted)]">
                Hanya dipakai menghitung usia saat penutupan; tidak dikirim ke server.
              </span>
              <input
                id="f-lahir"
                type="date"
                required
                aria-describedby="f-lahir-hint"
                className="field-input mono-num mt-1"
                value={profile.tanggalLahir}
                onChange={(e) => update("tanggalLahir", e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="f-gender" className="block text-sm font-semibold">
                Jenis kelamin (opsional)
              </label>
              <select
                id="f-gender"
                className="field-input mt-1"
                value={profile.jenisKelamin}
                onChange={(e) => update("jenisKelamin", e.target.value as "L" | "P" | "")}
              >
                <option value="">Tidak disebutkan</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>

            <div>
              <label htmlFor="f-domisili" className="block text-sm font-semibold">
                Domisili / Asal daerah (opsional)
              </label>
              <select
                id="f-domisili"
                className="field-input mt-1"
                value={profile.domisiliProvinsi}
                onChange={(e) => update("domisiliProvinsi", e.target.value)}
              >
                <option value="">Pilih provinsi domisili</option>
                {provinces.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-wrap gap-5 pt-1">
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={profile.disabilitas}
                  onChange={(e) => update("disabilitas", e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Memenuhi syarat jalur disabilitas
              </label>
              <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={profile.cumlaude}
                  onChange={(e) => update("cumlaude", e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Lulusan terbaik (Cumlaude, PT & Prodi A/Unggul)
              </label>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="f-sert" className="block text-sm font-semibold">
                Sertifikasi / STR / Kompetensi (opsional)
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="f-sert"
                  className="field-input"
                  placeholder="Contoh: STR Aktif, TOEFL 500"
                  value={sertInput}
                  onChange={(e) => setSertInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addSertifikasi();
                    }
                  }}
                />
                <button type="button" onClick={addSertifikasi} className="btn-secondary shrink-0">
                  Tambah
                </button>
              </div>
              {profile.sertifikasi.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {profile.sertifikasi.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() =>
                        update(
                          "sertifikasi",
                          profile.sertifikasi.filter((item) => item !== s)
                        )
                      }
                      className="min-h-[36px] rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] px-2.5 text-xs font-medium"
                      aria-label={`Hapus sertifikasi ${s}`}
                    >
                      {s} ×
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">Preferensi lokasi penempatan</span>
                <label className="inline-flex min-h-[44px] items-center gap-2 text-sm font-medium">
                  <input
                    type="checkbox"
                    checked={profile.bersediaDiManaSaja}
                    onChange={(e) => update("bersediaDiManaSaja", e.target.checked)}
                    className="h-4 w-4 accent-[var(--accent)]"
                  />
                  Bersedia ditempatkan di mana saja
                </label>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {provinces.map((prov) => {
                  const selected = profile.preferensiLokasi.includes(prov);
                  return (
                    <button
                      key={prov}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        update("preferensiLokasi", toggleInArray(profile.preferensiLokasi, prov))
                      }
                      className="min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm font-medium"
                      style={{
                        borderColor: selected ? "var(--accent)" : "var(--border)",
                        background: selected ? "var(--ok-bg)" : "var(--surface)",
                        color: selected ? "var(--ok-ink)" : "var(--ink)",
                      }}
                    >
                      {prov}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-sm font-semibold">
                Preferensi instansi (kosongkan jika terbuka semua instansi)
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {institutions.map((inst) => {
                  const selected = profile.preferensiInstansi.includes(inst);
                  return (
                    <button
                      key={inst}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        update("preferensiInstansi", toggleInArray(profile.preferensiInstansi, inst))
                      }
                      className="min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm font-medium"
                      style={{
                        borderColor: selected ? "var(--accent)" : "var(--border)",
                        background: selected ? "var(--ok-bg)" : "var(--surface)",
                        color: selected ? "var(--ok-ink)" : "var(--ink)",
                      }}
                    >
                      {inst}
                    </button>
                  );
                })}
              </div>
            </div>

            <fieldset className="rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] p-4">
              <legend className="px-1 text-sm font-semibold">Bobot Skor Preferensi</legend>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {(
                  [
                    ["lokasi", "Lokasi penempatan"],
                    ["prodi", "Ketepatan prodi"],
                    ["instansi", "Instansi pilihan"],
                    ["gaji", "Rentang penghasilan"],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key}>
                    <div className="flex justify-between text-xs font-medium">
                      <label htmlFor={`w-${key}`}>{label}</label>
                      <span className="mono-num">{Math.round(weights[key] * 100)}%</span>
                    </div>
                    <input
                      id={`w-${key}`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={Math.round(weights[key] * 100)}
                      onChange={(e) =>
                        onChangeWeights({ ...weights, [key]: Number(e.target.value) / 100 })
                      }
                      className="mt-1 w-full accent-[var(--accent)]"
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <fieldset>
              <legend className="text-sm font-semibold">
                Estimasi skor SKD dari hasil tryout (opsional)
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {(
                  [
                    ["komponen", "Isi per komponen (TWK, TIU, TKP)"],
                    ["total", "Isi skor total saja"],
                    ["kosong", "Belum punya (pakai asumsi rata-rata 365)"],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    aria-pressed={profile.skdMode === mode}
                    onClick={() => update("skdMode", mode)}
                    className="min-h-[44px] rounded-[var(--radius-control)] border px-3 text-sm font-medium"
                    style={{
                      borderColor: profile.skdMode === mode ? "var(--accent)" : "var(--border)",
                      background: profile.skdMode === mode ? "var(--ok-bg)" : "var(--surface)",
                      color: profile.skdMode === mode ? "var(--ok-ink)" : "var(--ink)",
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            {profile.skdMode === "komponen" && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="f-twk" className="block text-sm font-semibold">
                    TWK (maks. 150)
                  </label>
                  <input
                    id="f-twk"
                    type="number"
                    min={0}
                    max={150}
                    className="field-input mono-num mt-1"
                    value={profile.skdTwk ?? ""}
                    onChange={(e) => update("skdTwk", e.target.value ? Number(e.target.value) : null)}
                  />
                </div>
                <div>
                  <label htmlFor="f-tiu" className="block text-sm font-semibold">
                    TIU (maks. 175)
                  </label>
                  <input
                    id="f-tiu"
                    type="number"
                    min={0}
                    max={175}
                    className="field-input mono-num mt-1"
                    value={profile.skdTiu ?? ""}
                    onChange={(e) => update("skdTiu", e.target.value ? Number(e.target.value) : null)}
                  />
                </div>
                <div>
                  <label htmlFor="f-tkp" className="block text-sm font-semibold">
                    TKP (maks. 225)
                  </label>
                  <input
                    id="f-tkp"
                    type="number"
                    min={0}
                    max={225}
                    className="field-input mono-num mt-1"
                    value={profile.skdTkp ?? ""}
                    onChange={(e) => update("skdTkp", e.target.value ? Number(e.target.value) : null)}
                  />
                </div>
              </div>
            )}

            {profile.skdMode === "total" && (
              <div className="max-w-xs">
                <label htmlFor="f-skd-total" className="block text-sm font-semibold">
                  Total skor SKD (maks. 550)
                </label>
                <span className="block text-xs text-[var(--ink-muted)]">
                  Menggunakan pendekatan total dengan label keyakinan lebih rendah.
                </span>
                <input
                  id="f-skd-total"
                  type="number"
                  min={0}
                  max={550}
                  className="field-input mono-num mt-1"
                  value={profile.skdTotal ?? ""}
                  onChange={(e) =>
                    update("skdTotal", e.target.value ? Number(e.target.value) : null)
                  }
                />
              </div>
            )}

            <div>
              <label htmlFor="f-skb" className="block text-sm font-semibold">
                Keyakinan persiapan SKB
              </label>
              <select
                id="f-skb"
                className="field-input mt-1 max-w-md"
                value={profile.kekuatanSkb}
                onChange={(e) => update("kekuatanSkb", e.target.value as KekuatanSkb)}
              >
                <option value="lemah">Lemah (pengali 0,6x dari baseline 1/3)</option>
                <option value="rata_rata">Rata-rata (baseline 1,0x)</option>
                <option value="kuat">Kuat / berpengalaman relevan (pengali 1,5x)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface-alt)] p-3.5 text-sm">
              <label className="inline-flex min-h-[44px] items-center gap-2 font-medium">
                <input
                  type="checkbox"
                  checked={rememberLocal}
                  onChange={(e) => onToggleRememberLocal(e.target.checked)}
                  className="h-4 w-4 accent-[var(--accent)]"
                />
                Simpan isian ini di browser ini (localStorage)
              </label>
              <button type="button" onClick={onClearLocal} className="btn-secondary text-xs">
                Hapus data lokal
              </button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3) : s))}
              className="btn-secondary"
            >
              Kembali
            </button>
          ) : (
            <span className="text-xs text-[var(--ink-muted)]">Kolom bertanda * wajib diisi.</span>
          )}

          {step < 3 ? (
            <button type="button" onClick={handleNext} className="btn-primary">
              Lanjut ke langkah {step + 1}
            </button>
          ) : (
            <button type="submit" className="btn-primary">
              Hitung kecocokan & peluang
            </button>
          )}
        </div>
      </form>
    </section>
  );
}
