import { useState, type FormEvent } from "react"
import { ArrowPathIcon } from "@heroicons/react/24/outline"
import AnnualReportCharts from "../components/AnnualReportCharts"
import type { ReportScope } from "../models/appointment.model"
import { useAnnualReportViewModel } from "../viewmodels/useAnnualReportViewModel"
import { SPECIALTIES } from "../viewmodels/useAppointmentViewModel"

const numberFormat = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 })
const cardClass = "min-w-0 rounded-xl border border-indigo-50 bg-white p-6 shadow-sm"
const labelClass = "text-sm font-medium text-gray-500"
const valueClass = "mt-1 text-3xl font-bold tracking-tight text-custom-dark"
const fieldClass = "h-10 rounded-lg border border-gray-300 bg-white px-3 text-gray-800 shadow-sm focus:outline-indigo-600"

export default function AnnualReportView({ scope }: { scope: ReportScope }) {
    const { currentYear, year, report, isFetching, isError, updateReport } = useAnnualReportViewModel(scope)
    const personal = scope === "personal"
    const [selection, setSelection] = useState(String(currentYear))
    const [customYear, setCustomYear] = useState("")
    const leader = report?.byProfessional?.[0]
    const change = report?.changeFromPreviousYearPercent
    const specialty = SPECIALTIES.find(item => item.value === leader?.specialityProf)?.label

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()
        const selectedYear = Number(selection === "custom" ? customYear : selection)
        updateReport(selectedYear)
    }

    return (
        <div className="pb-10">
            <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">{personal ? "Mis reportes de citas" : "Reportes de Gestión"}</h1>
                    <p className="mt-0.5 text-gray-500">{personal ? "Consulta cuántas citas tienes asignadas por mes y por año." : "Análisis detallado de la cantidad de citas y rendimiento médico."}</p>
                </div>
                <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-3">
                    <label className={labelClass} htmlFor="report-year">Año:</label>
                    <select id="report-year" value={selection} onChange={event => setSelection(event.target.value)} className={fieldClass}>
                        {Array.from({ length: 12 }, (_, i) => currentYear + 1 - i).map(option => <option key={option}>{option}</option>)}
                        <option value="custom">Otro año…</option>
                    </select>
                    {selection === "custom" && <input aria-label="Otro año" type="number" min={1000} max={9999} required
                        placeholder="AAAA" value={customYear} onChange={event => setCustomYear(event.target.value)}
                        className={`${fieldClass} w-24`} />}
                    <button type="submit" className="flex h-10 items-center gap-2 rounded-lg bg-custom-blue px-4 font-medium text-white hover:bg-custom-indigo">
                        <ArrowPathIcon aria-hidden className={`size-4 ${isFetching ? "animate-spin motion-reduce:animate-none" : ""}`} />
                        Actualizar
                    </button>
                </form>
            </header>
            {isError && <p role="alert" className="mb-6 rounded-lg border border-red-200 bg-white px-5 py-4 text-red-700">
                No se pudo cargar el reporte de {year}. Pulsa Actualizar para reintentar.
            </p>}
            {isFetching && !report && <p role="status" className="rounded-xl bg-white p-6 text-gray-600">Cargando reporte de {year}…</p>}
            {report && <>
                <dl className={`mb-8 grid gap-5 lg:gap-6 ${personal ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
                    <div className={cardClass}>
                        <dt className={labelClass}>Total de citas en {report.year}</dt>
                        <dd className={valueClass}>{numberFormat.format(report.totalAppointments)}</dd>
                        <dd className={`mt-2 text-xs font-medium ${change == null || change === 0 ? "text-gray-500" : change > 0 ? "text-emerald-700" : "text-red-700"}`}>
                            {change == null ? "Sin citas el año anterior" : `${change > 0 ? "↑ " : change < 0 ? "↓ " : ""}${numberFormat.format(Math.abs(change))}% vs. año anterior`}
                        </dd>
                    </div>
                    {!personal && <div className={cardClass}>
                        <dt className={labelClass}>Médico con más citas</dt>
                        <dd className={`${valueClass} break-words`}>{leader?.professionalName ?? "Sin citas"}</dd>
                        {leader && <dd className="mt-2 text-xs text-gray-500">{specialty ?? leader.specialityProf} ({numberFormat.format(leader.count)} {leader.count === 1 ? "cita" : "citas"})</dd>}
                    </div>}
                    <div className={cardClass}>
                        <dt className={labelClass}>Promedio mensual</dt>
                        <dd className={valueClass}>{numberFormat.format(report.monthlyAverage)}</dd>
                        <dd className="mt-2 text-xs font-medium text-indigo-600">Citas por mes en {report.year}</dd>
                    </div>
                </dl>
                <AnnualReportCharts report={report} />
            </>}
        </div>
    )
}
