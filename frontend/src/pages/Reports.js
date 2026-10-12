import { useEffect, useState } from "react";
import api from "@/lib/api";
import { LetterBadge, GRADE_COLORS, MiniLetter } from "@/lib/grades";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { BarChart, Bar, XAxis, YAxis, Cell, ResponsiveContainer, Tooltip } from "recharts";
import { BarChart3 } from "lucide-react";

export default function Reports() {
  const [subjects, setSubjects] = useState([]);
  const [selected, setSelected] = useState("");
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/subjects").then((res) => setSubjects(res.data));
  }, []);

  useEffect(() => {
    if (!selected) return;
    api.get(`/subjects/${selected}/grades`).then((res) => setData(res.data));
  }, [selected]);

  const rows = data?.rows || [];
  // UH 1, UH 2, ... ditampilkan terpisah; kolom "UH (gabungan)" tetap jadi nilai yang masuk ke nilai akhir.
  const uhExams = (data?.exams || []).filter((e) => e.type === "UH");
  const dist = { M: 0, A: 0, B: 0, L: 0, Z: 0 };
  rows.forEach((r) => (dist[r.letter] += 1));
  const chartData = ["M", "A", "B", "L", "Z"].map((l) => ({ letter: l, jumlah: dist[l] }));
  const avg = rows.length ? (rows.reduce((s, r) => s + r.final, 0) / rows.length).toFixed(2) : 0;

  return (
    <div className="animate-fade-up">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-600">Laporan</p>
      <h1 className="mt-1 font-head text-3xl font-bold tracking-tight text-slate-900">Rekap Nilai</h1>

      <div className="mt-6 max-w-md">
        <Select value={selected} onValueChange={setSelected}>
          <SelectTrigger data-testid="report-subject-select">
            <SelectValue placeholder="Pilih mata pelajaran..." />
          </SelectTrigger>
          <SelectContent>
            {subjects.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.class_name} — {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {!selected ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-slate-500">
          <BarChart3 className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3">Pilih mata pelajaran untuk melihat rekap nilai dan distribusi predikat.</p>
        </div>
      ) : (
        <>
          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="text-sm text-slate-500">Rata-rata Kelas</span>
              <div className="mt-2 font-head text-4xl font-bold text-slate-900" data-testid="report-avg">{avg}</div>
              <span className="text-sm text-slate-400">{rows.length} siswa dinilai</span>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h3 className="font-head text-base font-semibold text-slate-900">Distribusi Predikat</h3>
              <div className="mt-2 h-40">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <XAxis dataKey="letter" axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} axisLine={false} tickLine={false} width={24} />
                    <Tooltip cursor={{ fill: "#f1f5f9" }} />
                    <Bar dataKey="jumlah" radius={[6, 6, 0, 0]}>
                      {chartData.map((d) => (
                        <Cell key={d.letter} fill={GRADE_COLORS[d.letter].hex} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="mt-6 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50">
                  <TableHead className="w-12">#</TableHead>
                  <TableHead className="min-w-[160px]">Nama Siswa</TableHead>
                  {(data?.assignments || []).map((a) => (
                    <TableHead key={a.id} className="text-center text-emerald-700">{a.name}</TableHead>
                  ))}
                  <TableHead className="text-center">Tugas</TableHead>
                  {uhExams.map((e) => (
                    <TableHead key={e.id} className="text-center text-blue-700" title={`${e.name} (terpisah)`}>
                      <span className="block text-[10px] font-medium uppercase text-slate-400">UH</span>
                      {e.name}
                    </TableHead>
                  ))}
                  <TableHead className="text-center" title="Rata-rata semua UH — digabung ke nilai akhir">UH (gabungan)</TableHead>
                  <TableHead className="text-center">UAS</TableHead>
                  <TableHead className="text-center">Nilai Akhir</TableHead>
                  <TableHead className="text-center">Predikat</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={r.student_id} data-testid={`report-row-${r.student_id}`}>
                    <TableCell className="text-slate-400">{i + 1}</TableCell>
                    <TableCell className="font-medium text-slate-800">{r.name}</TableCell>
                    {(data?.assignments || []).map((a) => (
                      <TableCell key={a.id} className="text-center">
                        <div className="flex flex-col items-center">
                          <span className="text-slate-600">{r.tugas?.[a.id] ?? "-"}</span>
                          <MiniLetter score={r.tugas?.[a.id]} testid={`report-tugas-letter-${r.student_id}-${a.id}`} />
                        </div>
                      </TableCell>
                    ))}
                    <TableCell className="text-center text-slate-500">
                      <div className="flex flex-col items-center">{r.tugas_avg}<MiniLetter score={r.tugas_avg} /></div>
                    </TableCell>
                    {uhExams.map((e) => {
                      const score = r.exam_scores?.[e.id] ?? 0;
                      return (
                        <TableCell key={e.id} className="text-center text-slate-500" data-testid={`report-uh-${r.student_id}-${e.id}`}>
                          <div className="flex flex-col items-center">
                            <span className="text-slate-600">{score}</span>
                            <MiniLetter score={score} />
                          </div>
                        </TableCell>
                      );
                    })}
                    <TableCell className="text-center text-slate-500">
                      <div className="flex flex-col items-center">{r.uh_avg}<MiniLetter score={r.uh_avg} /></div>
                    </TableCell>
                    <TableCell className="text-center text-slate-500">
                      <div className="flex flex-col items-center">{r.uas_avg}<MiniLetter score={r.uas_avg} /></div>
                    </TableCell>
                    <TableCell className="text-center font-head font-bold text-slate-900">{r.final}</TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center">
                        <LetterBadge letter={r.letter} />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}
