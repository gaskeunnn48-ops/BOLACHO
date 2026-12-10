import type {
  BriefingRecord,
  DashboardDataset,
  IssueRecord,
  OvertimeRecord,
  ShiftCode,
} from '../types/dashboard';
import {
  formatDateKey,
  formatFullDate,
  formatPeriodKey,
  parseFlexibleDate,
} from '../utils/dates';
import { calculateOtSchedule } from '../utils/shifts';

function ot(
  id: string,
  isoDate: string,
  nama: string,
  shiftCode: ShiftCode,
  durasi: number,
  reasonCategory: string,
  reasonDetail: string
): OvertimeRecord {
  const dateObj = parseFlexibleDate(isoDate) ?? new Date();
  return {
    id,
    isoDate,
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    nama,
    shiftCode,
    shiftTime: calculateOtSchedule(shiftCode, durasi),
    durasi,
    reasonCategory,
    reasonDetail,
  };
}

function br(
  id: string,
  isoDate: string,
  kategori: string,
  materi: string,
  pic: string,
  fotoUrl?: string
): BriefingRecord {
  const dateObj = parseFlexibleDate(isoDate) ?? new Date();
  return {
    id,
    isoDate,
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    kategori,
    materi,
    pic,
    fotoUrl,
  };
}

function is(
  id: string,
  isoDate: string,
  aplikasi: string,
  jamMulai: string,
  downtime: number,
  rootCause: string
): IssueRecord {
  const dateObj = parseFlexibleDate(isoDate) ?? new Date();
  return {
    id,
    isoDate,
    dateObj,
    dateKey: formatDateKey(dateObj),
    fullDate: formatFullDate(dateObj),
    periodKey: formatPeriodKey(dateObj),
    aplikasi,
    jamMulai,
    downtime,
    rootCause,
  };
}

// Clean SVG preview illustration for sample briefing documentation
const SAMPLE_BRIEFING_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="420" viewBox="0 0 800 420">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#0B1120"/>
          <stop offset="100%" stop-color="#1E3A8A"/>
        </linearGradient>
      </defs>
      <rect width="800" height="420" rx="18" fill="url(#bg)"/>
      <rect x="44" y="44" width="712" height="332" rx="14" fill="#0F172A" stroke="#334155" stroke-width="2"/>
      <text x="80" y="106" fill="#38BDF8" font-family="Arial, sans-serif" font-size="18" font-weight="bold">DOKUMENTASI BRIEFING CHO SEMARANG</text>
      <text x="80" y="146" fill="#F8FAFC" font-family="Arial, sans-serif" font-size="28" font-weight="bold">Sosialisasi SOP Eskalasi Tiket Fiber</text>
      <rect x="80" y="182" width="290" height="140" rx="10" fill="#1E293B"/>
      <rect x="396" y="182" width="324" height="140" rx="10" fill="#1E293B"/>
      <text x="104" y="224" fill="#94A3B8" font-family="Arial, sans-serif" font-size="15">Agenda Utama</text>
      <text x="104" y="256" fill="#E2E8F0" font-family="Arial, sans-serif" font-size="16">• Validasi SLA tiket prioritas</text>
      <text x="104" y="286" fill="#E2E8F0" font-family="Arial, sans-serif" font-size="16">• Koordinasi shift FAG &amp; FBE</text>
      <text x="420" y="224" fill="#94A3B8" font-family="Arial, sans-serif" font-size="15">Status Kehadiran</text>
      <text x="420" y="258" fill="#34D399" font-family="Arial, sans-serif" font-size="22" font-weight="bold">100% Tim Hadir</text>
      <text x="420" y="290" fill="#CBD5E1" font-family="Arial, sans-serif" font-size="15">Lampiran contoh fitur upload foto</text>
    </svg>`
  );

export function createInitialDemoDataset(): DashboardDataset {
  return {
    overtime: [
      // 2026-12 (Bulan berjalan — termasuk 2 hari melampaui SLA 8 jam)
      ot('demo-ot-1', '2026-12-01', 'HENDRA WIJAYA', 'FAG', 2.5, 'Perbantuan Online', 'Backlog antrean chat sore'),
      ot('demo-ot-2', '2026-12-01', 'SITI RAHMAWATI', 'FAK', 2.0, 'Eskalasi Tiket', 'Follow up tiket H+2'),
      ot('demo-ot-3', '2026-12-02', 'DIMAS ANGGARA', 'FBE', 3.0, 'Perbantuan Online', 'Lonjakan trafik gangguan regional'),
      ot('demo-ot-4', '2026-12-03', 'HENDRA WIJAYA', 'FAG', 3.5, 'Eskalasi Tiket', 'Tiket prioritas enterprise'),
      ot('demo-ot-5', '2026-12-03', 'RINA KUSUMA', 'FAK', 3.0, 'Perbantuan Online', 'Cover shift cuti mendadak'),
      ot('demo-ot-6', '2026-12-03', 'BAGUS PRASETYO', 'FAS', 3.0, 'Tugas SPV', 'Rekap SLA mingguan CHO'),
      ot('demo-ot-7', '2026-12-05', 'NADIA PUTRI', 'FAG', 2.0, 'Perbantuan Online', 'Antrean callback pelanggan'),
      ot('demo-ot-8', '2026-12-06', 'FAJAR NUGROHO', 'FBM', 2.5, 'Eskalasi Tiket', 'Monitoring tiket open malam'),
      ot('demo-ot-9', '2026-12-07', 'HENDRA WIJAYA', 'FAG', 3.0, 'Perbantuan Online', 'Lonjakan komplain gangguan masal'),
      ot('demo-ot-10', '2026-12-07', 'DIMAS ANGGARA', 'FBE', 3.5, 'Eskalasi Tiket', 'Eskalasi L2 node Semarang Timur'),
      ot('demo-ot-11', '2026-12-07', 'SITI RAHMAWATI', 'FAK', 2.5, 'Perbantuan Online', 'Support inbound puncak siang'),
      ot('demo-ot-12', '2026-12-07', 'ALDI FIRMANSYAH', 'FCK', 2.0, 'Lain Lain', 'Serah terima shift malam'),
      ot('demo-ot-13', '2026-12-08', 'RINA KUSUMA', 'FAK', 2.0, 'Tugas SPV', 'Audit log tiket pending'),
      ot('demo-ot-14', '2026-12-09', 'BAGUS PRASETYO', 'FAS', 2.5, 'Perbantuan Online', 'Perbantuan antrean sore'),

      // 2026-11 (Bulan sebelumnya — untuk kalkulasi MoM %)
      ot('demo-ot-15', '2026-11-12', 'HENDRA WIJAYA', 'FAG', 2.5, 'Perbantuan Online', 'Antrean promo akhir tahun'),
      ot('demo-ot-16', '2026-11-12', 'SITI RAHMAWATI', 'FAK', 2.0, 'Eskalasi Tiket', 'Clearing tiket pending'),
      ot('demo-ot-17', '2026-11-18', 'DIMAS ANGGARA', 'FBE', 3.0, 'Tugas SPV', 'Penarikan data KPI bulanan'),
      ot('demo-ot-18', '2026-11-22', 'NADIA PUTRI', 'FAG', 2.5, 'Perbantuan Online', 'Backlog chat weekend'),
      ot('demo-ot-19', '2026-11-25', 'FAJAR NUGROHO', 'FBM', 3.5, 'Eskalasi Tiket', 'Handling tiket massal'),
      ot('demo-ot-20', '2026-11-28', 'BAGUS PRASETYO', 'FAS', 3.0, 'Perbantuan Online', 'Support peak hour akhir bulan'),
    ],
    briefing: [
      br(
        'demo-br-1',
        '2026-12-09',
        'Proses Eskalasi',
        'Review alur eskalasi tiket fiber prioritas L2 dan validasi bukti foto ODP sebelum dispatch teknisi.',
        'BUDI SANTOSO',
        SAMPLE_BRIEFING_SVG
      ),
      br(
        'demo-br-2',
        '2026-12-07',
        'Sosialisasi Tools',
        'Penggunaan shortcut template baru di SIMBA & DSC untuk mempercepat closing tiket non-teknis.',
        'ANITA PERMATA'
      ),
      br(
        'demo-br-3',
        '2026-12-05',
        'Update Produk',
        'Sosialisasi paket bundling terbaru Desember dan skema migrasi kecepatan tanpa biaya instalasi.',
        'REZA MAHENDRA'
      ),
      br(
        'demo-br-4',
        '2026-12-03',
        'Proses Eskalasi',
        'Penekanan SLA respon maksimal 15 menit untuk tiket eskalasi berulang (repeat ticket).',
        'BUDI SANTOSO'
      ),
      br(
        'demo-br-5',
        '2026-12-01',
        'Lain Lain',
        'Briefing awal bulan: target CSAT >= 92% dan kedisiplinan input log gangguan aplikasi secara real-time.',
        'ANITA PERMATA'
      ),
      br(
        'demo-br-6',
        '2026-11-26',
        'Update Produk',
        'Pembaruan FAQ add-on OTT & aktivasi voucher pelanggan eksisting.',
        'REZA MAHENDRA'
      ),
      br(
        'demo-br-7',
        '2026-11-18',
        'Sosialisasi Tools',
        'Checklist pengecekan status ACS modem sebelum membuat tiket kunjungan teknisi.',
        'BUDI SANTOSO'
      ),
      br(
        'demo-br-8',
        '2026-11-10',
        'Proses Eskalasi',
        'Koordinasi handover shift sore ke malam (FBE ke FCK) untuk tiket status in-progress.',
        'ANITA PERMATA'
      ),
    ],
    issues: [
      is('demo-is-1', '2026-12-08', 'SIMBA', '14:15', 35, 'Timeout saat submit form eskalasi; antrean API backend padat.'),
      is('demo-is-2', '2026-12-06', 'DSC', '10:40', 25, 'Pencarian ID pelanggan lambat dan sempat error 504 gateway.'),
      is('demo-is-3', '2026-12-04', 'TLP', '09:10', 18, 'Softphone putus-nyambung pada 4 workstation blok B.'),
      is('demo-is-4', '2026-12-02', 'ACS', '16:05', 42, 'Gagal remote reboot ONT massal akibat sinkronisasi sesi terputus.'),
      is('demo-is-5', '2026-11-24', 'INTERNET', '13:20', 20, 'Packet loss jalur backup kantor selama proses failover.'),
      is('demo-is-6', '2026-11-15', 'SIMBA', '11:00', 30, 'Maintenance mendadak modul ticketing L2.'),
    ],
    pansol: [],
  };
}
