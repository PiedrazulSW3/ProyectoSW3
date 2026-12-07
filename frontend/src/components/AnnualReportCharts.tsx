import { useEffect, useRef } from "react"
import { Chart, BarController, BarElement, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from "chart.js"
import type { ChartOptions } from "chart.js"
import { ChartBarIcon, PresentationChartLineIcon } from "@heroicons/react/24/outline"
import type { AnnualAppointmentReport } from "../types"

Chart.register(BarController, BarElement, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip)

const months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
const barColors = ["#4f46e5", "#6366f1", "#818cf8", "#a5b4fc", "#c7d2fe"]
const chartOptions = (): ChartOptions<"bar" | "line"> => ({
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    locale: "es-CO",
    interaction: { mode: "index", intersect: false },
    plugins: { tooltip: { displayColors: false } },
    scales: {
        x: { grid: { color: "#eef2ff" }, ticks: { color: "#475569", maxRotation: 0, autoSkip: false } },
        y: { beginAtZero: true, suggestedMax: 1, ticks: { precision: 0, maxTicksLimit: 9, color: "#475569" }, grid: { color: "#eef2ff" } },
    },
})

const cardClass = "min-w-0 rounded-xl border border-indigo-100 bg-white p-5 shadow-sm sm:p-6"
const titleClass = "mb-8 flex items-center justify-between gap-2 text-lg font-semibold text-gray-900"
const chartHeight = "relative h-72 sm:h-96"

export default function AnnualReportCharts({ report }: { report: AnnualAppointmentReport }) {
    const { byProfessional } = report
    const monthlyCanvas = useRef<HTMLCanvasElement>(null)
    const professionalCanvas = useRef<HTMLCanvasElement>(null)

    useEffect(() => {
        if (!monthlyCanvas.current) return
        const line = new Chart(monthlyCanvas.current, {
            type: "line", options: chartOptions(),
            data: {
                labels: report.byMonth.map(row => months[row.month - 1]),
                datasets: [{
                    label: "Citas", data: report.byMonth.map(row => row.count),
                    borderColor: "#4f46e5", backgroundColor: "rgba(79,70,229,0.10)",
                    pointBackgroundColor: "#4f46e5", pointRadius: 3, borderWidth: 3,
                    fill: true, cubicInterpolationMode: "monotone",
                }],
            },
        })
        return () => line.destroy()
    }, [report.byMonth])

    useEffect(() => {
        if (!professionalCanvas.current || !byProfessional) return
        const options = chartOptions()
        const bars = new Chart(professionalCanvas.current, {
            type: "bar",
            options: {
                ...options,
                scales: { ...options.scales, x: {
                    ...options.scales?.x,
                    offset: true,
                    ticks: { ...options.scales?.x?.ticks, callback(value) {
                        const name = this.getLabelForValue(Number(value))
                        return name.length > 14 ? name.slice(0, 13) + "…" : name
                    } },
                } },
            },
            data: {
                labels: byProfessional.map(row => row.professionalName),
                datasets: [{
                    label: "Citas", data: byProfessional.map(row => row.count),
                    backgroundColor: byProfessional.map((_, index) => barColors[index % barColors.length]),
                    categoryPercentage: 0.88, barPercentage: 0.9,
                }],
            },
        })
        return () => bars.destroy()
    }, [byProfessional])

    return (
        <div className={`grid gap-6 lg:gap-8 ${byProfessional ? "lg:grid-cols-2" : ""}`}>
            <section className={cardClass} aria-labelledby="monthly-chart-title">
                <h2 id="monthly-chart-title" className={titleClass}>Citas por Mes <PresentationChartLineIcon aria-hidden className="size-5 text-indigo-400" /></h2>
                <div className={chartHeight}><canvas ref={monthlyCanvas} aria-hidden="true" /></div>
                <ul className="sr-only">{report.byMonth.map(row => <li key={row.month}>{months[row.month - 1]}: {row.count} citas</li>)}</ul>
            </section>
            {byProfessional && <section className={cardClass} aria-labelledby="professional-chart-title">
                <h2 id="professional-chart-title" className={titleClass}>Citas por Médico <ChartBarIcon aria-hidden className="size-5 text-indigo-400" /></h2>
                {byProfessional.length ? <>
                    <div className="overflow-x-auto">
                        <div className={chartHeight} style={{ minWidth: byProfessional.length * 94 + 36 }}>
                            <canvas ref={professionalCanvas} aria-hidden="true" />
                        </div>
                    </div>
                    <ul className="sr-only">{byProfessional.map(row => <li key={row.codProf}>{row.professionalName}: {row.count} citas</li>)}</ul>
                </> : <p className={`${chartHeight} grid place-items-center text-center text-sm text-gray-500`}>Sin citas registradas en {report.year}.</p>}
            </section>}
        </div>
    )
}
