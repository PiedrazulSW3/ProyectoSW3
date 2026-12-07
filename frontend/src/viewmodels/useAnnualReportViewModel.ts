import { useState } from "react"
import { skipToken, useQuery } from "@tanstack/react-query"
import { getAnnualAppointmentReport, type ReportScope } from "../models/appointment.model"
import { getSessionSubject } from "../utils/session"

export function useAnnualReportViewModel(scope: ReportScope) {
    const currentYear = new Date().getFullYear()
    const [selection, setSelection] = useState(String(currentYear))
    const [customYear, setCustomYear] = useState("")
    const value = selection === "custom" ? customYear : selection
    const year = /^[1-9]\d{3}$/.test(value) ? Number(value) : null
    const { data: report, isFetching, isError } = useQuery({
        queryKey: ["annualAppointmentReport", scope, getSessionSubject(), year],
        queryFn: year === null ? skipToken : ({ signal }) => getAnnualAppointmentReport(year, scope, signal),
        refetchInterval: 60_000,
        retry: false,
    })

    return { currentYear, selection, setSelection, customYear, setCustomYear, year, report, isFetching, isError }
}
