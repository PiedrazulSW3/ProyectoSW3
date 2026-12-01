import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { isAxiosError } from "axios";
import { getPatientByCedula } from "../models/patient.model";
import { getAppointmentsByPatient, cancelPatientAppointment } from "../models/appointment.model";
import { StatusAppointment } from "../types";
import type { Appointment } from "../types";
import { formatDate, formatTime } from "../utils/dateFormatters";
import { useUser } from "../hooks/useUser";



const statusConfig: Record<
    StatusAppointment,
    { label: string; textColor: string; bgColor: string }
> = {
    SCHEDULED: {
        label: "Agendada",
        textColor: "text-orange-500",
        bgColor: "bg-orange-50",
    },
    COMPLETED: {
        label: "Completada",
        textColor: "text-green-600",
        bgColor: "bg-green-50",
    },
    CANCELLED: {
        label: "Cancelada",
        textColor: "text-red-500",
        bgColor: "bg-red-50",
    },
    RESCHEDULED: {
        label: "Reagendada",
        textColor: "text-blue-500",
        bgColor: "bg-blue-50",
    },
};

const specialityColors: Record<string, string> = {
    Neural_Therapy: "bg-cyan-50 text-cyan-600 ring-cyan-200",
    Chiropractor: "bg-emerald-50 text-emerald-600 ring-emerald-200",
    Physiotherapy: "bg-amber-50 text-amber-600 ring-amber-200",
    General: "bg-indigo-50 text-indigo-600 ring-indigo-200",
};

const specialityLabels: Record<string, string> = {
    Neural_Therapy: "Terapia Neural",
    Chiropractor: "Quiropráctica",
    Physiotherapy: "Fisioterapia",
    General: "General",
};

export type AppointmentCardData = {
    codApp: number;
    doctorName: string;
    specialityLabel: string;
    specialityStyle: string;
    formattedDate: string;
    formattedTime: string;
    statusLabel: string;
    statusTextColor: string;
    statusBgColor: string;
    isActive: boolean;
    cancelUntil: number;
    canCancel: boolean;
};


export function useMyAppointmentsViewModel() {
    const queryClient = useQueryClient();
    const { user: authUser } = useUser();
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const [reason, setReason] = useState("");
    const [now, setNow] = useState(() => Date.now());

    // 1. Obtener el paciente
    const { data: patient } = useQuery({
        queryKey: ["patient", authUser?.cedUser],
        queryFn: () => getPatientByCedula(authUser!.cedUser),
        enabled: !!authUser?.cedUser,
    });

    // 2. Obtener las citas del paciente
    const {
        data: appointments = [],
        dataUpdatedAt,
        isLoading,
        isError,
    } = useQuery<Appointment[]>({
        queryKey: ["appointments", "patient", patient?.codPatient],
        queryFn: () => getAppointmentsByPatient(patient!.codPatient),
        enabled: !!patient?.codPatient,
    });

    // 3. Mutación para cancelar cita
    const cancellation = useMutation({
        mutationFn: cancelPatientAppointment,
        onSuccess: () => {
            toast.success("Cita cancelada. El horario quedó disponible.");
            setSelectedId(null);
            return queryClient.invalidateQueries({ queryKey: ["appointments"] });
        },
        onError: (error) => {
            if (isAxiosError(error) && error.response?.status === 409) {
                void queryClient.invalidateQueries({ queryKey: ["appointments"] });
            }
        },
    });

    // 4. Transformar a datos de presentación
    const referenceTime = Math.max(now, dataUpdatedAt);
    const cards: AppointmentCardData[] = appointments
        .map((app): AppointmentCardData => {
            const speciality = app.professional?.specialityProf ?? "";
            const status =
                statusConfig[app.statusApp] ?? statusConfig.SCHEDULED;
            const isActive = app.statusApp === StatusAppointment.SCHEDULED || app.statusApp === StatusAppointment.RESCHEDULED;
            // dateApp y timeApp son la fecha y hora de la clínica en Colombia (UTC−05).
            const cancelUntil = Date.parse(`${app.dateApp}T${app.timeApp}-05:00`) - 48 * 60 * 60 * 1000;

            return {
                codApp: app.codApp,
                doctorName: app.professional?.user
                    ? `${app.professional.user.nameUser} ${app.professional.user.lastNameUser}`
                    : "—",
                specialityLabel:
                    specialityLabels[speciality] ?? speciality,
                specialityStyle:
                    specialityColors[speciality] ??
                    "bg-slate-50 text-slate-600 ring-slate-200",
                formattedDate: formatDate(app.dateApp),
                formattedTime: formatTime(app.timeApp),
                statusLabel: status.label,
                statusTextColor: status.textColor,
                statusBgColor: status.bgColor,
                isActive,
                cancelUntil,
                canCancel: isActive && referenceTime <= cancelUntil,
            };
        })
        .sort((a, b) => {
            if (a.isActive && !b.isActive) return -1;
            if (!a.isActive && b.isActive) return 1;
            return 0;
        });

    const nextDeadline = cards.reduce((next, card) => card.canCancel ? Math.min(next, card.cancelUntil) : next, Infinity);
    useEffect(() => {
        if (!Number.isFinite(nextDeadline)) return;
        const delay = nextDeadline - referenceTime + 1;
        const timer = window.setTimeout(() => setNow(Date.now()), Math.min(delay, 2_147_483_647));
        return () => window.clearTimeout(timer);
    }, [nextDeadline, referenceTime]);

    const selected = cards.find(card => card.codApp === selectedId);
    const serverMessage = isAxiosError(cancellation.error) ? cancellation.error.response?.data?.message : null;
    const error = cancellation.isError
        ? (typeof serverMessage === "string" ? serverMessage : "No se pudo cancelar la cita. Inténtalo de nuevo.")
        : null;

    function openCancellation(card: AppointmentCardData) {
        const currentTime = Date.now();
        setNow(currentTime);
        if (!card.isActive || currentTime > card.cancelUntil || cancellation.isPending) return;
        cancellation.reset();
        setReason("");
        setSelectedId(card.codApp);
    }

    function confirmCancellation() {
        const currentTime = Date.now();
        setNow(currentTime);
        if (!selected?.isActive || currentTime > selected.cancelUntil || !reason.trim() || cancellation.isPending) return;
        cancellation.mutate({ id: selected.codApp, reason: reason.trim() });
    }

    return {
        cards,
        isLoading,
        isError,
        openCancellation,
        selected,
        reason,
        setReason,
        confirmCancellation,
        closeCancellation: () => { if (!cancellation.isPending) setSelectedId(null); },
        isCancelling: cancellation.isPending,
        canConfirm: !!selected?.canCancel && !!reason.trim() && !cancellation.isPending,
        cancellationError: error,
    };
}
