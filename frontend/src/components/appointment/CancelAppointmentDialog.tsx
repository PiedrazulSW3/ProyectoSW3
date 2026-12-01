import { Description, Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";

type Props = {
    doctorName: string;
    date: string;
    time: string;
    reason: string;
    canCancel: boolean;
    canConfirm: boolean;
    isPending: boolean;
    error: string | null;
    onReasonChange: (value: string) => void;
    onClose: () => void;
    onConfirm: () => void;
};

export default function CancelAppointmentDialog(props: Props) {
    return (
        <Dialog open onClose={props.onClose} className="relative z-50">
            <DialogBackdrop className="fixed inset-0 bg-slate-900/45" />
            <div className="fixed inset-0 overflow-y-auto">
                <div className="flex min-h-full items-center justify-center p-4">
                    <DialogPanel className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
                        <DialogTitle className="text-xl font-bold text-gray-900">¿Cancelar esta cita?</DialogTitle>
                        <Description className="mt-2 text-sm text-gray-600">
                            Al confirmar, el horario quedará disponible para otro paciente.
                        </Description>
                        <div className="my-5 rounded-xl bg-indigo-50 p-4 text-sm text-indigo-950">
                            <p className="font-semibold">{props.doctorName}</p>
                            <p>{props.date} · {props.time}</p>
                        </div>
                        <form onSubmit={event => { event.preventDefault(); props.onConfirm(); }}>
                            <label htmlFor="cancel-reason" className="text-sm font-medium text-gray-800">Justificación de la cancelación</label>
                            <textarea id="cancel-reason" required rows={3} value={props.reason} disabled={props.isPending}
                                onChange={event => props.onReasonChange(event.target.value)}
                                className="mt-2 block w-full rounded-lg border border-gray-300 p-3 text-sm focus:outline-indigo-600" />
                            {!props.canCancel && <p role="alert" className="mt-2 text-sm text-red-700">La cita ya no está disponible para cancelación.</p>}
                            {props.error && <p role="alert" className="mt-2 text-sm text-red-700">{props.error}</p>}
                            <div className="mt-6 flex flex-wrap justify-end gap-3">
                                <button type="button" onClick={props.onClose} disabled={props.isPending}
                                    className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700">Conservar cita</button>
                                <button type="submit" disabled={!props.canConfirm}
                                    className="rounded-lg bg-red-600 px-3 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50">
                                    {props.isPending ? "Cancelando…" : "Confirmar cancelación"}
                                </button>
                            </div>
                        </form>
                    </DialogPanel>
                </div>
            </div>
        </Dialog>
    );
}
