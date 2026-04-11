import { supabase } from "./supabaseClient";

const RANGE_DAYS = {
  semanal: 7,
  mensual: 30,
  semestral: 182,
  anual: 365,
};

const toDateStr = (d) => d.toISOString().slice(0, 10);

function getRangeDates(rangeKey) {
  const days = RANGE_DAYS[rangeKey] ?? RANGE_DAYS.mensual;
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  return { startDate: toDateStr(start), endDate: toDateStr(end) };
}

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Fetches all appointments in the range, groups them client-side by barber.
 * Returns an array sorted by revenue desc.
 */
export async function getBarberStatsRange(rangeKey = "mensual") {
  if (!supabase) return [];

  const { startDate, endDate } = getRangeDates(rangeKey);

  const { data, error } = await supabase
    .from("appointments")
    .select(
      "barber_id, status, total_price, appointment_date, appointment_time, barbers(name), services(name)"
    )
    .gte("appointment_date", startDate)
    .lte("appointment_date", endDate);

  if (error) throw error;

  const barberMap = new Map();

  for (const row of data ?? []) {
    const bid = row.barber_id;
    if (!bid) continue;

    if (!barberMap.has(bid)) {
      barberMap.set(bid, {
        barberId: bid,
        barberName: row.barbers?.name ?? "Unknown",
        completed: 0,
        cancelled: 0,
        noShow: 0,
        other: 0,
        total: 0,
        revenue: 0,
        serviceCount: {},
        dayOfWeekCount: Array(7).fill(0), // index 0=Sun..6=Sat
        hourCount: {},
      });
    }

    const b = barberMap.get(bid);
    b.total++;

    switch (row.status) {
      case "completed":
        b.completed++;
        b.revenue += Number(row.total_price ?? 0);
        break;
      case "cancelled":
        b.cancelled++;
        break;
      case "no_show":
        b.noShow++;
        break;
      default:
        b.other++;
    }

    const svcName = row.services?.name;
    if (svcName) {
      b.serviceCount[svcName] = (b.serviceCount[svcName] ?? 0) + 1;
    }

    if (row.appointment_date) {
      const dow = new Date(row.appointment_date + "T12:00:00").getDay();
      b.dayOfWeekCount[dow]++;
    }

    if (row.appointment_time) {
      const hour = row.appointment_time.slice(0, 2);
      b.hourCount[hour] = (b.hourCount[hour] ?? 0) + 1;
    }
  }

  return Array.from(barberMap.values())
    .map((b) => {
      const avgTicket = b.completed > 0 ? b.revenue / b.completed : 0;
      const cancellationRate = b.total > 0 ? (b.cancelled / b.total) * 100 : 0;

      const topServices = Object.entries(b.serviceCount)
        .sort((a, z) => z[1] - a[1])
        .slice(0, 5)
        .map(([name, count]) => ({ name, count }));

      const peakDowIndex = b.dayOfWeekCount.indexOf(Math.max(...b.dayOfWeekCount));
      const peakDow = b.dayOfWeekCount[peakDowIndex] > 0 ? DAY_LABELS[peakDowIndex] : "—";

      const peakHourEntry = Object.entries(b.hourCount).sort((a, z) => z[1] - a[1])[0];
      const peakHourLabel = peakHourEntry
        ? `${peakHourEntry[0]}:00 – ${String(Number(peakHourEntry[0]) + 1).padStart(2, "0")}:00`
        : "—";

      return {
        barberId: b.barberId,
        barberName: b.barberName,
        completed: b.completed,
        cancelled: b.cancelled,
        noShow: b.noShow,
        other: b.other,
        total: b.total,
        revenue: b.revenue,
        avgTicket,
        cancellationRate,
        topServices,
        peakDow,
        peakHourLabel,
      };
    })
    .sort((a, z) => z.revenue - a.revenue);
}
