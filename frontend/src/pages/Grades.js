import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import api, { apiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { LetterBadge, MiniLetter } from "@/lib/grades";
import { ArrowLeft, Save, Settings2, Users } from "lucide-react";
import { toast } from "sonner";

function letterOf(score) {
  if (score >= 93) return "M";
  if (score >= 85) return "A";
  if (score >= 78) return "B";
  if (score >= 70) return "L";
  return "Z";
}

export default function Grades() {
  const { subjectId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [rows, setRows] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => {
    api.get(`/subjects/${subjectId}/grades`).then((res) => {
      setData(res.data);
      setRows(res.data.rows.map((r) => ({ ...r, tugas: { ...r.tugas }, exams: { ...r.exams } })));
    });
  }, [subjectId]);
  useEffect(load, [load]);

  const setTugas = (sid, aid, val) =>
    setRows((rs) => rs.map((r) => (r.student_id === sid ? { ...r, tugas: { ...r.tugas, [aid]: val } } : r)));

  const setExam = (sid, eid, secId, val) =>
    setRows((rs) =>
      rs.map((r) =>
        r.student_id === sid
          ? { ...r, exams: { ...r.exams, [eid]: { ...(r.exams[eid] || {}), [secId]: val } } }
          : r
      )
    );

  const compute = useCallback(
    (row) => {
      if (!data) return { tugas_avg: 0, uh_avg: 0, uas_avg: 0, examScores: {}, final: 0, letter: "Z" };
      const { assignments, exams, subject } = data;
      const tVals = assignments.map((a) => Number(row.tugas[a.id]) || 0);
      const tugas_avg = assignments.length ? tVals.reduce((a, b) => a + b, 0) / assignments.length : 0;

      const scaled = (e) => {
        // Mode input: jumlah jawaban benar per Romawi.
        // Poin = benar x bobot_per_soal, lalu diskalakan ke 0-100.
        const max = e.sections.reduce((s, sec) => s + sec.jumlah_soal * sec.bobot_per_soal, 0);
        if (max <= 0) return 0;
        const got = e.sections.reduce(
          (s, sec) =>
            s + Math.min(Math.max(Number((row.exams[e.id] || {})[sec.id]) || 0, 0), sec.jumlah_soal) * sec.bobot_per_soal,
          0
        );
        return (Math.min(got, max) / max) * 100;
      };
      const uh = exams.filter((e) => e.type === "UH");
      const uas = exams.filter((e) => e.type === "UAS");
      const avg = (arr) => (arr.length ? arr.map(scaled).reduce((a, b) => a + b, 0) / arr.length : 0);
      const uh_avg = avg(uh);
      const uas_avg = avg(uas);
      // Skor per ujian (UH 1, UH 2, ...) tampil terpisah, lalu digabung via uh_avg.
      const examScores = Object.fromEntries(exams.map((e) => [e.id, Math.round(scaled(e) * 100) / 100]));
      const w = subject.weights;
      const final =
        (tugas_avg * w.tugas + uh_avg * w.uh + uas_avg * w.uas) / 100;
      return {
        tugas_avg: Math.round(tugas_avg * 100) / 100,
        uh_avg: Math.round(uh_avg * 100) / 100,
        uas_avg: Math.round(uas_avg * 100) / 100,
        examScores,
        final: Math.round(final * 100) / 100,
        letter: letterOf(final),
      };
    },
    [data]
  );

  const save = async () => {
    setSaving(true);
    try {
      await api.post("/grades/save", {
        subject_id: subjectId,
        grades: rows.map((r) => ({
          student_id: r.student_id,
          tugas: Object.fromEntries(Object.entries(r.tugas).map(([k, v]) => [k, Number(v) || 0])),
          exams: Object.fromEntries(
            Object.entries(r.exams).map(([eid, secs]) => [
              eid,
              Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, Number(v) || 0])),
            ])
          ),
        })),
      });
      toast.success("Nilai berhasil disimpan");
      load();
    } catch (err) {
      toast.error(apiError(err.response?.data?.detail));
    } finally {
      setSaving(false);
    }
  };

  const distribution = useMemo(() => {
    const d = { M: 0, A: 0, B: 0, L: 0, Z: 0 };
    rows.forEach((r) => (d[compute(r).letter] += 1));
    return d;
  }, [rows, compute]);

  if (!data) return <p className="text-slate-400">Memuat...</p>;

  const { assignments, exams, subject } = data;
  const hasRubric = assignments.length > 0 || exams.length > 0;
  const cellInput =
    "w-16 rounded-md border border-slate-300 px-2 py-1 text-center text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30";

  return (
    <div className="animate-fade-up">
      <button
        data-testid="back-from-grades"
        onClick={() => navigate(`/kelas/${subject.class_id}`)}
        className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali
      </button>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Input Nilai</p>
          <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">{subject.name}</h1>
          <div className="mt-1 flex gap-2 text-xs">
            <span className="rounded bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">Tugas {subject.weights.tugas}%</span>
            <span className="rounded bg-blue-50 px-2 py-0.5 font-medium text-blue-700">UH {subject.weights.uh}%</span>
            <span className="rounded bg-violet-50 px-2 py-0.5 font-medium text-violet-700">UAS {subject.weights.uas}%</span>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            to={`/mapel/${subjectId}/konfigurasi`}
            data-testid="edit-rubric-link"
            className="flex items-center gap-1.5 rounded-full border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="h-4 w-4" /> Rubrik
          </Link>
          <Button
            data-testid="save-grades-button"
            onClick={save}
            disabled={saving || rows.length === 0}
            className="rounded-full bg-emerald-500 hover:bg-emerald-600"
          >
            <Save className="h-4 w-4" /> {saving ? "Menyimpan..." : "Simpan Nilai"}
          </Button>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Users className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-slate-500">Belum ada siswa di kelas ini. Tambahkan siswa terlebih dahulu.</p>
        </div>
      ) : !hasRubric ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-slate-500">Belum ada Tugas atau Ujian. Atur rubrik terlebih dahulu.</p>
          <Link to={`/mapel/${subjectId}/konfigurasi`} className="mt-2 inline-block font-medium text-emerald-600 hover:underline">
            Buka Konfigurasi Rubrik →
          </Link>
        </div>
      ) : (
        <>
          <p className="text-xs text-slate-500 mt-2">Mode input ujian: jumlah jawaban benar per Romawi (maks = jumlah soal). Poin dihitung otomatis: benar × bobot per soal.</p>
          <div className="mt-6 grid grid-cols-5 gap-3">
            {["M", "A", "B", "L", "Z"].map((l) => (
              <div key={l} className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2">
                <LetterBadge letter={l} />
                <span className="font-head text-lg font-bold text-slate-800" data-testid={`dist-${l}`}>{distribution[l]}</span>
              </div>
            ))}
          </div>

          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 text-left">
                  <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3 font-semibold text-slate-600">Nama Siswa</th>
                  {assignments.map((a) => (
                    <th key={a.id} className="px-2 py-3 text-center font-medium text-emerald-700" title={a.name}>
                      {a.name}
                    </th>
                  ))}
                  {exams.map((e) =>
                    e.sections.map((s) => (
                      <th key={s.id} className={`px-2 py-3 text-center font-medium ${e.type === "UAS" ? "text-violet-700" : "text-blue-700"}`}>
                        <div className="text-[10px] uppercase text-slate-400">{e.type} · {e.name}</div>
                        {s.name}
                        <div className="text-[10px] text-slate-400">jwb benar / {s.jumlah_soal}</div>
                      </th>
                    ))
                  )}
                  <th className="px-3 py-3 text-center font-semibold text-slate-500">Tugas</th>
                  {exams.filter((e) => e.type === "UH").map((e) => (
                    <th key={e.id} className="px-2 py-3 text-center font-medium text-blue-700" title={`${e.name} (terpisah)`}>
                      <div className="text-[10px] uppercase text-slate-400">UH</div>
                      {e.name}
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center font-semibold text-slate-500" title="Rata-rata semua UH — digabung ke nilai akhir">
                    UH (gabungan)
                  </th>
                  <th className="px-3 py-3 text-center font-semibold text-slate-500">UAS</th>
                  <th className="px-3 py-3 text-center font-semibold text-slate-700">Akhir</th>
                  <th className="px-3 py-3 text-center font-semibold text-slate-700">Predikat</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const c = compute(r);
                  return (
                    <tr key={r.student_id} data-testid={`grade-row-${r.student_id}`} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="sticky left-0 z-10 bg-white px-4 py-2 font-medium text-slate-800">{r.name}</td>
                      {assignments.map((a) => (
                        <td key={a.id} className="px-2 py-2 text-center">
                          <div className="flex flex-col items-center">
                            <input
                              type="number"
                              data-testid={`input-tugas-${r.student_id}-${a.id}`}
                              className={cellInput}
                              value={r.tugas[a.id] ?? ""}
                              onChange={(e) => setTugas(r.student_id, a.id, e.target.value)}
                            />
                            <MiniLetter score={r.tugas[a.id]} testid={`tugas-letter-${r.student_id}-${a.id}`} />
                          </div>
                        </td>
                      ))}
                      {exams.map((e) =>
                        e.sections.map((s) => (
                          <td key={s.id} className="px-2 py-2 text-center">
                            <input
                              type="number"
                              min={0}
                              max={s.jumlah_soal}
                              data-testid={`input-exam-${r.student_id}-${e.id}-${s.id}`}
                              className={cellInput}
                              placeholder={`0-${s.jumlah_soal}`}
                              value={(r.exams[e.id] || {})[s.id] ?? ""}
                              onChange={(ev) => setExam(r.student_id, e.id, s.id, ev.target.value)}
                            />
                          </td>
                        ))
                      )}
                      <td className="px-3 py-2 text-center text-slate-500">
                        <div className="flex flex-col items-center">{c.tugas_avg}<MiniLetter score={c.tugas_avg} /></div>
                      </td>
                      {exams.filter((e) => e.type === "UH").map((e) => {
                        const score = c.examScores?.[e.id] ?? 0;
                        return (
                          <td key={e.id} className="px-2 py-2 text-center text-slate-500" data-testid={`uh-score-${r.student_id}-${e.id}`}>
                            <div className="flex flex-col items-center">
                              {score}
                              <MiniLetter score={score} />
                            </div>
                          </td>
                        );
                      })}
                      <td className="px-3 py-2 text-center text-slate-500" data-testid={`uh-avg-${r.student_id}`}>
                        <div className="flex flex-col items-center">{c.uh_avg}<MiniLetter score={c.uh_avg} /></div>
                      </td>
                      <td className="px-3 py-2 text-center text-slate-500">
                        <div className="flex flex-col items-center">{c.uas_avg}<MiniLetter score={c.uas_avg} /></div>
                      </td>
                      <td className="px-3 py-2 text-center font-head text-base font-bold text-slate-900" data-testid={`final-${r.student_id}`}>
                        {c.final}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <LetterBadge letter={c.letter} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
