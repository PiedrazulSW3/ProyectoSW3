import { NavLink } from "react-router-dom";
import LogoutButton from "./LogoutButton";
import { useUser } from "../hooks/useUser";

const navigationClass = ({ isActive }: { isActive: boolean }) =>
    `px-4 py-2 rounded-md text-sm font-medium transition-colors ${isActive ? 'bg-[#4f46e5] text-white' : 'text-gray-600 hover:text-gray-900'}`;

export default function SchedulerNavigation({ isProfessional }: { isProfessional: boolean }) {
    const { user } = useUser();
    const name = user?.nameUser ?? (isProfessional ? "Médico" : "Agendador");

    return (
        <div className="flex flex-wrap justify-center items-center gap-2 sm:gap-6">
            <NavLink to="/scheduler" className={navigationClass}>Agenda</NavLink>
            {isProfessional && <NavLink to="/my-reports" className={navigationClass}>Mis reportes</NavLink>}
            <div className="min-w-0 max-w-full break-words text-center sm:text-right">
                <p className="text-xs text-gray-500 leading-none">Bienvenido,</p>
                <p className="text-sm font-semibold text-gray-900 leading-tight">{name}</p>
            </div>
            <LogoutButton className="px-4 py-2 rounded-md text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-300 transition-colors" />
        </div>
    );
}
