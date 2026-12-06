import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { getAnnualAppointmentReport, type ReportScope } from "../models/appointment.model"
import { getSessionSubject } from "../utils/session"

export function useAnnualReportViewModel(scope: ReportScope) {
    const currentYear = new Date().getFullYear()
    const [year, setYear] = useState(currentYear)
    const { data: report, isFetching, isError, refetch } = useQuery({
        queryKey: ["annualAppointmentReport", scope, getSessionSubject(), year],
        queryFn: ({ signal }) => getAnnualAppointmentReport(year, scope, signal),
        retry: false,
    })

    function updateReport(selectedYear: number) {
        if (selectedYear === year) void refetch()
        else setYear(selectedYear)
    }

    return { currentYear, year, report, isFetching, isError, updateReport }
}
